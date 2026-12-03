import type { FilterQuery } from "mongoose"
import Category from "../../models/Category.js"
import { type IProduct } from "../../models/Product.js"
import { productPackSizes } from "../../utils/productPackSizes.js"

export const SORTS: Record<string, Record<string, 1 | -1>> = {
    latest: { createdAt: -1 },
    "price-asc": { price: 1 },
    "price-desc": { price: -1 },
    rating: { score: -1 },
    popular: { sold: -1 },
}

type ProductDoc = IProduct & { _id: unknown }

export const toPublic = ({ metadata, ...product }: ProductDoc) => ({
    ...product,
    origin: metadata?.origin,
    notes: metadata?.notes ?? [],
    brewTemp: metadata?.brewTemp,
    brewTime: metadata?.brewTime,
    brewAmount: metadata?.brewAmount,
    variants: productPackSizes(product.variants).map((grams) => `${grams}g`),
})

export const priceFilter = (min?: number, max?: number): FilterQuery<IProduct> => {
    if (min === undefined && max === undefined) return {}
    return { price: { ...(min !== undefined ? { $gte: min } : {}), ...(max !== undefined ? { $lte: max } : {}) } }
}

export const getDescendantIds = async (id: string) => {
    const categories = await Category.find({ type: "shop" }).select("_id parentId").lean()
    const children = new Map<string, string[]>()
    for (const { _id, parentId } of categories) {
        if (!parentId) continue
        const key = String(parentId)
        children.set(key, [...(children.get(key) ?? []), String(_id)])
    }

    const ids = [id]
    for (let i = 0; i < ids.length; i++) ids.push(...(children.get(ids[i]) ?? []))
    return ids
}
