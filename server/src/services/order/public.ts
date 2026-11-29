import type { Types } from "mongoose"
import Order from "../../models/Order.js"
import * as gateway from "../zarinpal/gateway.js"
import { cancel, finalizeOrder, OPEN_ORDER_STATUSES } from "./shared.js"

const VERIFY_LOCK_MS = 30_000
const definitiveFailure = (status?: string) => ["FAILED", "EXPIRED", "CANCELED", "CANCELLED"].includes(status?.toUpperCase() ?? "")

export async function verify(authority: string, orderId?: string | Types.ObjectId) {
    const filters = { "payment.authority": authority, ...(orderId ? { _id: orderId } : {}) }
    const now = new Date()
    const lease = new Date(now.getTime() + VERIFY_LOCK_MS)
   
    const order = await Order.findOneAndUpdate({
        ...filters, status: { $in: [...OPEN_ORDER_STATUSES, "canceled"] }, paymentStatus: { $in: ["pending", "failed"] },
        $or: [{ verifyLockedUntil: null }, { verifyLockedUntil: { $lte: now } }],
    }, { $set: { verifyLockedUntil: lease } }, { new: true }).lean()
    if (!order) return Order.findOne(filters).lean()

    const id = order._id

    try {
        if (!order.amountRials) return order
        const result = await gateway.verifyPayment({ authority, amountRials: order.amountRials })

        if (result.status !== "rejected") {
            await finalizeOrder(order, lease, result.refId)
            
        } else if (OPEN_ORDER_STATUSES.some(status => status === order.status) && order.paymentDeadline && order.paymentDeadline <= new Date()) {
            const inquiry = await gateway.inquirePayment(authority)
            if (inquiry.code === 100 && definitiveFailure(inquiry.status)) {
                await cancel(id, "system", "Payment expired", undefined, lease)
                await Order.updateOne({ _id: id, status: "canceled", paymentStatus: "failed" }, { $set: { gatewayState: "failed" } })
            }
        }
    } catch (error) {
        console.warn("Order payment remains unconfirmed", String(id), error instanceof Error ? error.message : "Unknown error")
    } finally {
        await Order.updateOne({ _id: id, verifyLockedUntil: lease }, { $set: { verifyLockedUntil: null } })
    }
    return Order.findById(id).lean()
}
