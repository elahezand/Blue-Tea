import type { FilterQuery, Types } from "mongoose"
import Order, { type Actor, type IOrder } from "../../models/Order.js"
import { AppError } from "../../utils/AppError.js"
import { changeReservedCoupon, changeReservedStock } from "../../utils/orderReservations.js"
import { getPaymentUrl } from "../zarinpal/gateway.js"
import { cents } from "../../utils/calculateCartTotals.js"
import { changeWallet } from "./wallet.js"
import { notifyAdmins, notifyUser } from "../../utils/notify.js"

export const OPEN_ORDER_STATUSES = ["created", "pending"] as const
const AUTO_COMPLETE_DAYS = Number(process.env.ORDER_AUTO_COMPLETE_DAYS ?? 7)
const DAY_MS = 86_400_000

export function completionDate(shippedAt: Date, expectedDeliveryAt?: Date | null) {
    const days = Number.isSafeInteger(AUTO_COMPLETE_DAYS) && AUTO_COMPLETE_DAYS > 0 ? AUTO_COMPLETE_DAYS : 7
    return new Date(Math.max(shippedAt.getTime(), expectedDeliveryAt?.getTime() ?? 0) + days * DAY_MS)
}

export const orderEvent = (status: IOrder["status"], by: Actor, at = new Date(), note?: string) => ({ status, by, at, note })

export function notifyOrderCustomer(order: Pick<IOrder, "user" | "orderNumber"> & { _id: Types.ObjectId }, title: string) {
    return notifyUser(order.user, { type: "order", title, text: order.orderNumber, href: `/account/orders/${order._id}`, entityId: order._id })
}

const paymentLink = (order: IOrder) =>
    OPEN_ORDER_STATUSES.some(status => status === order.status) && order.paymentStatus === "pending" && order.gatewayState === "ready"
        && order.payment.authority && order.paymentDeadline && order.paymentDeadline > new Date()
        ? getPaymentUrl(order.payment.authority) : null

export function viewOrder<T extends IOrder>(order: T) {
    const { idempotencyKey: _key, verifyLockedUntil: _lease, ...visible } = order
    return {
        ...visible,
        totalPrice: order.pricing.total,
        isPaid: order.paymentStatus === "paid",
        paidAt: order.payment.paidAt,
        paymentUrl: paymentLink(order),
        items: order.items.map(item => ({ ...item, product: item.productId, title: item.productSnapshot.name })),
    }
}

export async function cancel(id: string | Types.ObjectId, by: Actor, reason?: string, user?: Types.ObjectId, verifyLease?: Date) {
    const result = await Order.db.transaction(async session => {
        const order = await Order.findOne({ _id: id, ...(user ? { user } : {}) }).session(session)
        if (!order) throw new AppError("Order not found", 404)
        if (order.status === "canceled") return { order: order.toObject(), changed: false }

        const now = new Date()
        if (["shipped", "delivered", "completed"].includes(order.status)) throw new AppError("This order cannot be canceled after shipping", 409)
        // Checkout only exposes the payment URL after storing its authority.
        const expiredUnpublishedPayment = by === "system" && order.gatewayState === "unknown" &&
            !order.payment.authority && order.paymentDeadline && order.paymentDeadline <= now
        if (order.gatewayState === "starting" || (order.gatewayState === "unknown" && !expiredUnpublishedPayment)) {
            throw new AppError("Payment requires reconciliation before cancellation", 409)
        }
        if (by === "system" && !verifyLease && order.payment.authority) {
            throw new AppError("The gateway payment must be verified before cancellation", 409)
        }

        if (verifyLease ? order.verifyLockedUntil?.getTime() !== verifyLease.getTime() || verifyLease <= now
            : order.verifyLockedUntil && order.verifyLockedUntil > now) {
            throw new AppError("Payment is being checked", 409)
        }
        if (by === "system" && (order.paymentStatus !== "pending" || !OPEN_ORDER_STATUSES.some(status => status === order.status))) throw new AppError("Order is no longer pending", 409)

        if (order.stockReserved) await changeReservedStock(order.items, 1, session)
        if (order.couponCounted && order.couponId) await changeReservedCoupon(order.couponId, -1, session)

        const paid = order.paymentStatus === "paid"
        const walletRefundCents = paid && order.paymentMethod === "online"
            ? cents(order.pricing.total)
            : cents(order.pricing.walletUsed ?? 0)
        await changeWallet(order.user, order._id, walletRefundCents, "refund", session)
       
        const update = await Order.findOneAndUpdate({ _id: order._id }, {
            $set: {
                status: "canceled", canceledAt: now, canceledBy: by, cancelReason: reason ?? null,
                stockReserved: false, couponCounted: false, verifyLockedUntil: null,
                paymentStatus: paid ? walletRefundCents ? "refunded" : "paid" : "failed",
                refundStatus: walletRefundCents ? "refunded" : "none",
                refundAmount: walletRefundCents / 100,
                walletRefunded: walletRefundCents / 100,
                ...(expiredUnpublishedPayment ? { gatewayState: "failed" } : {}),
                ...(walletRefundCents ? { refundedAt: now } : {}),
            },
            $push: { statusHistory: orderEvent("canceled", by, now, reason) },
        }, { new: true, session }).lean()
        return { order: update!, changed: true }
    })
    if (result.changed) {
        const order = result.order
        await notifyOrderCustomer(order, "Order canceled")
        if (by === "user") {
            await notifyAdmins({ type: "order", title: "Order canceled by customer", text: order.orderNumber, href: `/p-admin/orders/${order._id}`, entityId: order._id })
        }
    }
    return result.order
}

export async function findOrder(filters: FilterQuery<IOrder>, admin = false) {
    const query = Order.findOne(filters)
    if (admin) query.populate("user", "name email phone")
    const order = await query.lean()
    if (!order) throw new AppError("Order not found", 404)
    return viewOrder(order)
}

export async function updateOrder(filters: FilterQuery<IOrder>, change: object, message: string) {
    const order = await Order.findOneAndUpdate(filters, change, { new: true, runValidators: true }).lean()
    if (!order) {
        if (!await Order.exists({ _id: filters._id, ...(filters.user ? { user: filters.user } : {}) })) throw new AppError("Order not found", 404)
        throw new AppError(message, 409)
    }
    return viewOrder(order)
}

export async function finalizeOrder(order: Pick<IOrder, "status" | "pricing" | "user" | "orderNumber"> & { _id: Types.ObjectId }, lease: Date, refId: string | null) {
    const at = new Date()
    const late = order.status === "canceled"
    const result = await Order.updateOne({
        _id: order._id, status: order.status, paymentStatus: { $in: ["pending", "failed"] },
        verifyLockedUntil: { $eq: lease, $gt: at },
    }, {
        $set: {
            status: late ? "canceled" : "processing", paymentStatus: "paid",
            "payment.refId": refId, "payment.paidAt": at, finalizedAt: at,
            refundStatus: late ? "required" : "none",
            refundAmount: late ? (cents(order.pricing.total) - cents(order.pricing.walletUsed ?? 0)) / 100 : 0,
        },
        ...(late ? {} : { $push: { statusHistory: orderEvent("processing", "system", at) } }),
    })
    if (result.modifiedCount) await notifyOrderCustomer(order, late ? "Payment received after cancellation" : "Order payment confirmed")
}

export async function completeOrder(id: string | Types.ObjectId, user?: Types.ObjectId) {
    const now = new Date()
    const order = await updateOrder({
        _id: id, status: "shipped",
        ...(user ? { user } : { paymentStatus: "paid", autoCompleteAt: { $ne: null, $lte: now } }),
    }, {
        $set: { status: "completed", deliveredAt: now, autoCompleteAt: null, ...(user ? { buyerConfirmedAt: now } : {}) },
        $push: { statusHistory: orderEvent("completed", user ? "user" : "system", now) },
    }, "Only eligible shipped orders can be marked delivered")
    await notifyOrderCustomer(order, "Order completed")
    return order
}
