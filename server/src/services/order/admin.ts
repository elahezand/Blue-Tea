import Order, { ORDER_STATUSES, type IOrder } from "../../models/Order.js"
import type { AdminListQuery } from "../../schemas/common.schema.js"
import type { CancelItemBody, ShipOrderBody } from "../../schemas/order.schema.js"
import { AppError } from "../../utils/AppError.js"
import { buildListQuery } from "../../utils/buildListQuery.js"
import { paginate } from "../../utils/paginate.js"
import * as gateway from "../zarinpal/gateway.js"
import { cancel, completionDate, findOrder, notifyOrderCustomer, orderEvent, updateOrder, viewOrder } from "./shared.js"

export const getAdminById = (id: string) => findOrder({ _id: id }, true)

export async function listAdmin(query: AdminListQuery) {
    const total = { ...(query.minTotal === undefined ? {} : { $gte: query.minTotal }), ...(query.maxTotal === undefined ? {} : { $lte: query.maxTotal }) }
    const page = await paginate(Order, {
        cursor: query.cursor, limit: query.limit, filters: buildListQuery<IOrder>(query, {
            statuses: ORDER_STATUSES, dateField: "createdAt", search: ["orderNumber", "shippingAddress.fullName", "shippingAddress.phone"],
            extra: {
                ...(query.type === "online" || query.type === "cash" ? { paymentMethod: query.type } : {}),
                ...(Object.keys(total).length ? { "pricing.total": total } : {}),
            },
        }), populate: { path: "user", select: "name email phone" }
    })
    return { ...page, data: page.data.map(viewOrder) }
}
export const cancelByAdmin = async (id: string, reason?: string) => viewOrder(await cancel(id, "admin", reason))

export const ship = async (id: string, body: ShipOrderBody) => {
    if (!body.trackingCode) throw new AppError("Tracking code is required", 422)
    const now = new Date()
    const expectedDeliveryAt = body.expectedDeliveryAt ? new Date(body.expectedDeliveryAt) : null
    const current = await Order.findById(id).select("expectedDeliveryAt").lean()
    const order = await updateOrder({ _id: id, status: { $in: ["processing", "paid"] }, paymentStatus: "paid", expectedDeliveryAt: current?.expectedDeliveryAt ?? null }, {
        $set: {
            status: "shipped", shippedAt: now, trackingCode: body.trackingCode,
            autoCompleteAt: completionDate(now, expectedDeliveryAt ?? current?.expectedDeliveryAt),
            ...(expectedDeliveryAt ? { expectedDeliveryAt } : {})
        },
        $push: { statusHistory: orderEvent("shipped", "admin", now) },
    }, "Only paid orders awaiting shipment can be shipped")
    await notifyOrderCustomer(order, "Order shipped")
    return order
}

export async function updateDeliveryEstimate(id: string, expectedDeliveryAt: string) {
    const current = await Order.findById(id).select("shippedAt status").lean()
    if (!current) throw new AppError("Order not found", 404)
    const estimate = new Date(expectedDeliveryAt)
    return updateOrder(
        { _id: id, status: current.status, $and: [{ status: { $in: ["processing", "shipped", "paid"] } }], paymentStatus: "paid" },
        { $set: { expectedDeliveryAt: estimate, ...(current.shippedAt ? { autoCompleteAt: completionDate(current.shippedAt, estimate) } : {}) } },
        "The delivery estimate cannot be changed for this order",
    )
}

export async function checkRefund(id: string) {
    const order = await Order.findById(id).lean()
    if (!order) throw new AppError("Order not found", 404)
    if (order.paymentStatus === "refunded") return viewOrder(order)
    if (order.refundStatus !== "required" || !order.payment.authority) throw new AppError("No online refund is expected for this order", 409)

    const result = await gateway.inquirePayment(order.payment.authority)
    if (result.code !== 100 || result.status?.toUpperCase() !== "REVERSED") {
        throw new AppError("The gateway has not confirmed a refund", 409)
    }
    const refunded = await updateOrder({ _id: id, status: "canceled", paymentStatus: "paid", refundStatus: "required", "payment.authority": order.payment.authority },
        { $set: { paymentStatus: "refunded", refundStatus: "refunded", refundedAt: new Date() } },
        "Refund status changed. Refresh the order.")
    await notifyOrderCustomer(refunded, "Order refund confirmed")
    return refunded
}

export async function cancelItem(id: string, body: CancelItemBody) {
    const order = await Order.findById(id).lean()
    if (!order) throw new AppError("Order not found", 404)
    const active = order.items.filter(item => !item.isCanceled)
    if (!active.some(item => String(item._id) === body.item)) throw new AppError("Order item not found", 404)
    if (active.length !== 1) throw new AppError("Partial cancellation is unavailable for online orders", 409)
    return cancelByAdmin(id, body.reason)
}
