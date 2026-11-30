import type { Types } from "mongoose"
import Order from "../../models/Order.js"
import { verify } from "./public.js"
import { cancel, completeOrder, OPEN_ORDER_STATUSES } from "./shared.js"

const GATEWAY_START_WINDOW_MS = 30_000
const minutes = (value: string | undefined, fallback: number) => {
    const parsed = Number(value)
    return Number.isSafeInteger(parsed) && parsed > 0 ? parsed * 60_000 : fallback * 60_000
}

export const ORDER_SWEEP_INTERVAL = minutes(process.env.ORDER_SWEEP_INTERVAL_MINUTES, 10)

async function resolvePendingPayments() {
    const now = new Date()
    await Order.updateMany({
        paymentStatus: "pending", gatewayState: "starting",
        gatewayStartedAt: { $lte: new Date(now.getTime() - GATEWAY_START_WINDOW_MS) }
    }, { $set: { gatewayState: "unknown" } })
    let cursor: Types.ObjectId | undefined
    for (;;) {
        const orders = await Order.find({
            ...(cursor ? { _id: { $gt: cursor } } : {}),
            paymentDeadline: { $ne: null, $lte: now },
            $or: [
                { status: { $in: OPEN_ORDER_STATUSES }, paymentStatus: "pending", gatewayState: { $in: ["not-started", "failed", "ready"] } },
                { status: { $in: OPEN_ORDER_STATUSES }, paymentStatus: "pending", gatewayState: "unknown", "payment.authority": null },
                { status: "canceled", paymentStatus: "failed", gatewayState: "ready", "payment.authority": { $type: "string" } },
            ],
        }).sort({ _id: 1 }).limit(100).select("_id payment.authority").lean()
        if (!orders.length) break
        for (const order of orders) {
            try {
                if (order.payment.authority) await verify(order.payment.authority, order._id)
                else await cancel(order._id, "system", "Payment initiation expired")
            } catch (error) {
                console.error("Order sweep failed", String(order._id), error)
            }
        }
        cursor = orders[orders.length - 1]._id
        if (orders.length < 100) break
    }
}

async function autoCompleteShippedOrders() {
    const orders = await Order.find({ status: "shipped", paymentStatus: "paid", autoCompleteAt: { $ne: null, $lte: new Date() } })
        .sort({ autoCompleteAt: 1 }).limit(100).select("_id").lean()
    for (const { _id } of orders) {
        try {
            await completeOrder(_id)
        } catch (error) {
            console.error("Could not auto-complete order", String(_id), error)
        }
    }
}

export async function sweepOrders() {
    await resolvePendingPayments()
    await autoCompleteShippedOrders()
}
