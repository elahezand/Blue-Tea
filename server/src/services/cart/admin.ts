import { type FilterQuery } from "mongoose"
import Cart, { CART_STATUSES, type ICart } from "../../models/Cart.js"
import type { AdminListQuery } from "../../schemas/common.schema.js"
import { AppError } from "../../utils/AppError.js"
import { buildListQuery } from "../../utils/buildListQuery.js"
import { paginate } from "../../utils/paginate.js"
import { quote } from "./shared.js"

export const listAdmin = async ({ cursor, limit, status, from, to, preset }: AdminListQuery) => {
    const page = await paginate(Cart, {
        cursor,
        limit,
        filters: buildListQuery<ICart>({ status, from, to, preset }, { statuses: CART_STATUSES, dateField: "createdAt" }),
        sort: { updatedAt: -1 },
        populate: { path: "user", select: "name phone" },
    })
    const data = await Promise.all(page.data.map(async cart => ({
        ...await quote(cart), _id: cart._id, user: cart.user, status: cart.status, updatedAt: cart.updatedAt,
    })))
    return { data, pagination: page.pagination }
}

export const remove = async (id: string) => {
    const filters: FilterQuery<ICart> = { _id: id, $or: [{ lockedUntil: null }, { lockedUntil: { $lte: new Date() } }] }
    const result = await Cart.deleteOne(filters)
    if (result.deletedCount) return
    if (await Cart.exists({ _id: id })) throw new AppError("This cart has a checkout in progress", 409)
    throw new AppError("Cart not found", 404)
}
