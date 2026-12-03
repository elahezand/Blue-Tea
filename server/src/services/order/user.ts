import type { Types } from "mongoose"
import { PORT, ZARINPAL_MERCHANT_ID, ZARINPAL_SANDBOX } from "../../config/env.js"
import Cart from "../../models/Cart.js"
import Order, { ORDER_STATUSES, type IOrder } from "../../models/Order.js"
import type { ListQuery } from "../../schemas/common.schema.js"
import type { CreateOrderBody } from "../../schemas/order.schema.js"
import { AppError } from "../../utils/AppError.js"
import { buildListQuery } from "../../utils/buildListQuery.js"
import { calculateCartTotals, cents } from "../../utils/calculateCartTotals.js"
import { changeReservedCoupon, changeReservedStock } from "../../utils/orderReservations.js"
import { paginate } from "../../utils/paginate.js"
import { notifyAdmins } from "../../utils/notify.js"
import * as gateway from "../zarinpal/gateway.js"
import { cancel, completeOrder, findOrder, notifyOrderCustomer, orderEvent, viewOrder } from "./shared.js"
import { changeWallet, getWalletBalance } from "./wallet.js"

const CHECKOUT_LOCK_MS = 30_000
const minutes = (value: string | undefined, fallback: number) => {
    const parsed = Number(value)
    return Number.isSafeInteger(parsed) && parsed > 0 ? parsed * 60_000 : fallback * 60_000
}

const PAYMENT_WINDOW = minutes(process.env.ORDER_PAYMENT_WINDOW_MINUTES, 30)
const shippingCents = Math.round(Number(process.env.ORDER_SHIPPING_USD ?? 0) * 100)

function paymentAmount(totalCents: number) {
    if (!totalCents) return null
    const rate = Number(process.env.ZARINPAL_RIALS_PER_USD)
    if (!ZARINPAL_MERCHANT_ID || !Number.isSafeInteger(rate) || rate <= 0) {
        throw new AppError("Online payment is not configured", 503)
    }
    paymentCallbackUrl()
    const amount = Math.round(totalCents * rate / 100)
    if (!Number.isSafeInteger(amount) || amount < 1000) throw new AppError("The total is below the payment minimum or exceeds the supported amount", 422)
    return amount
}

function paymentCallbackUrl() {
    const configured = process.env.ZARINPAL_CALLBACK_URL || (ZARINPAL_SANDBOX ? "http://localhost:" + PORT + "/api/orders/verify" : "")
    try {
        const callback = new URL(configured)
        if (callback.protocol === "https:" || (ZARINPAL_SANDBOX && callback.protocol === "http:")) return callback
    } catch { /* malformed configuration */ }
    throw new AppError("The payment callback URL is not configured", 503)
}

async function findCheckoutResult(user: Types.ObjectId, key: string) {
    const order = await Order.findOne({ user, idempotencyKey: key }).lean()
    if (!order) return null

    const result = viewOrder(order)
    return { order: result, paymentUrl: result.paymentUrl }
}

async function startPayment(id: Types.ObjectId) {
    const startedAt = new Date()

    const order = await Order.findOneAndUpdate({
        _id: id, status: "created", paymentStatus: "pending", gatewayState: "not-started",
        paymentDeadline: { $gt: startedAt },
    }, { $set: { gatewayState: "starting", gatewayStartedAt: startedAt } }, { new: true }).lean()

    if (!order) return
    const ownsAttempt = { _id: id, gatewayState: { $in: ["starting", "unknown"] }, gatewayStartedAt: startedAt }

    try {
        const callback = paymentCallbackUrl()

        callback.searchParams.set("orderId", String(id))

        const payment = await gateway.requestPayment({
            amountRials: order.amountRials!, callbackUrl: callback.toString(), description: "Blue Tea order " + order.orderNumber,
        })

        await Order.updateOne(ownsAttempt, { $set: { gatewayState: "ready", "payment.authority": payment.authority } })
    } catch (error) {
        const state = error instanceof gateway.GatewayRequestRejected ? "failed" : "unknown"
        await Order.updateOne(ownsAttempt, { $set: { gatewayState: state } })
        if (state === "failed") await cancel(id, "system", "Payment gateway rejected the request")
    }
}

export async function checkout(user: Types.ObjectId, body: CreateOrderBody) {
    const { idempotencyKey, expectedTotal, shippingAddress, cartId, cartRevision } = body

    const existing = await findCheckoutResult(user, idempotencyKey)
    if (existing) return existing

    const now = new Date()
    const lockedUntil = new Date(now.getTime() + CHECKOUT_LOCK_MS)

    const active = { user, status: "active" as const, "items.0": { $exists: true } }
    const cart = await Cart.findOneAndUpdate(
        { ...active, _id: cartId, revision: cartRevision === 0 ? { $in: [0, null] } : cartRevision, $or: [{ lockedUntil: null }, { lockedUntil: { $lte: now } }] },
        { $set: { lockedUntil } }, { new: true },
    ).lean()

    if (!cart) {
        const previous = await findCheckoutResult(user, idempotencyKey)
        if (previous) return previous

        const current = await Cart.findOne(active).select("lockedUntil").lean()

        if (current?.lockedUntil && current.lockedUntil > now) throw new AppError("This cart has a checkout in progress", 409)
        if (current) throw new AppError("Your cart changed. Review it and confirm again.", 409)
        throw new AppError("Your cart is empty", 422)
    }

    const owner = { _id: cart._id, status: "active", revision: cart.revision ?? null, lockedUntil }
    let createdId: Types.ObjectId | undefined

    try {
        const previous = await findCheckoutResult(user, idempotencyKey)
        if (previous) return previous

        createdId = await Order.db.transaction(async session => {
            const totals = await calculateCartTotals(
                { items: cart.items, discountCode: cart.discountCode, shippingCents },
                { session },
            )

            if (totals.issues.length) throw new AppError(totals.issues[0].message, 409)

            if (cents(totals.total) !== cents(expectedTotal)) {
                throw new AppError("Your total changed. Review your cart and confirm again.", 409)
            }

            const { items, subtotal, discount, couponId, total } = totals
            const totalCents = cents(total)
            const walletCents = body.useWallet ? Math.min(totalCents, await getWalletBalance(user, session)) : 0

            if (body.useWallet && body.expectedWalletCents !== walletCents) {
                throw new AppError("Wallet balance changed. Review your payment and confirm again.", 409)
            }
            const amountRials = paymentAmount(totalCents - walletCents)

            const created = new Date()

            const converted = await Cart.updateOne({ ...owner, lockedUntil: { $eq: lockedUntil, $gt: created } },
                { $set: { status: "converted", lockedUntil: null } }, { session })
            if (!converted.matchedCount) throw new AppError("Checkout lock expired. Please try again.", 409)

            await changeReservedStock(items, -1, session)
            if (couponId) await changeReservedCoupon(couponId, 1, session)

            const free = totalCents === walletCents

            const [order] = await Order.insertMany([{
                user, items: items.map(({ cartItemId, ...item }) => item), discountCode: cart.discountCode, shippingAddress, idempotencyKey,
                stockReserved: true, couponId, couponCounted: !!couponId,
                pricing: { subtotal, discount, shippingCost: shippingCents / 100, total, walletUsed: walletCents / 100 },
                paymentMethod: "online", paymentStatus: free ? "paid" : "pending", status: free ? "processing" : "created",
                payment: { paidAt: free ? created : null }, finalizedAt: free ? created : null,
                amountRials, paymentDeadline: new Date(created.getTime() + PAYMENT_WINDOW),
                statusHistory: free ? [orderEvent("created", "user", created), orderEvent("processing", "system", created)]
                    : [orderEvent("created", "user", created)],
            }], { session })

            await changeWallet(user, order._id, walletCents, "spend", session)
            return order._id
        })
    }
    catch (error) {
        if (typeof error === "object" && error && "code" in error && error.code === 11000) {
            const previous = await findCheckoutResult(user, idempotencyKey)
            if (previous) return previous
        }
        throw error
    } finally {
        await Cart.updateOne(owner, { $set: { lockedUntil: null } }).catch(error => console.error("Could not release checkout lock", error))
    }

    if (!createdId) throw new AppError("Order could not be saved", 500)
    await notifyAdmins({ type: "order", title: "New order", text: "A new order was placed", href: "/p-admin/orders/" + createdId, entityId: createdId })

    await startPayment(createdId)
    const result = await findCheckoutResult(user, idempotencyKey)
    if (result?.order.isPaid && !result.order.amountRials) {
        await notifyOrderCustomer(result.order, "Order confirmed")
    }
    return result
}

export async function listMine(user: Types.ObjectId, query: ListQuery) {
    const page = await paginate(Order, { ...query, filters: buildListQuery<IOrder>(query, { base: { user }, statuses: ORDER_STATUSES }) })
    return { ...page, data: page.data.map(viewOrder) }
}

export const getMine = (user: Types.ObjectId, id: string) => findOrder({ _id: id, user })
export const cancelByUser = async (user: Types.ObjectId, id: string, reason?: string) => viewOrder(await cancel(id, "user", reason, user))
export const confirmDelivered = (user: Types.ObjectId, id: string) => completeOrder(id, user)
