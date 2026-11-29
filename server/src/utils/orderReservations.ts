import type { ClientSession, Types } from "mongoose"
import Discount from "../models/Discount.js"
import Product from "../models/Product.js"
import { AppError } from "./AppError.js"

type StockItem = { productId: Types.ObjectId; quantity: number; isCanceled?: boolean }

export async function changeReservedStock(items: StockItem[], direction: -1 | 1, session: ClientSession) {
    const packs = new Map<string, number>()
    for (const item of items) {
        if (item.isCanceled) continue
        const id = String(item.productId)
        packs.set(id, (packs.get(id) ?? 0) + item.quantity)
    }
    for (const [id, quantity] of packs) {
        const result = await Product.updateOne(
            direction === -1 ? { _id: id, isAvailable: true, stock: { $gte: quantity } } : { _id: id },
            { $inc: { stock: direction * quantity } },
            { session },
        )
        if (direction === -1 && !result.matchedCount) throw new AppError("Product stock changed", 409)
    }
}

export async function changeReservedCoupon(couponId: Types.ObjectId, direction: -1 | 1, session: ClientSession) {
    const result = await Discount.updateOne(
        direction === 1
            ? { _id: couponId, active: true, $and: [
                { $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }] },
                { $or: [{ usageLimit: null }, { $expr: { $lt: [{ $ifNull: ["$usedCount", 0] }, "$usageLimit"] } }] },
            ] }
            : { _id: couponId, usedCount: { $gt: 0 } },
        { $inc: { usedCount: direction } },
        { session },
    )
    if (direction === 1 && !result.matchedCount) throw new AppError("The discount code no longer has available uses", 409)
}
