import Category from "../../models/Category.js"
import Product, { type IProduct } from "../../models/Product.js"
import type { ProductQuery } from "../../schemas/product.schema.js"
import { AppError } from "../../utils/AppError.js"
import { buildListQuery, escapeRegex } from "../../utils/buildListQuery.js"
import { paginate } from "../../utils/paginate.js"
import { countView } from "../view/shared.js"
import { getDescendantIds, priceFilter, SORTS, toPublic } from "./shared.js"

const findCategoryIds = async (slug: string) => {
    const category = await Category.findOne({ type: "shop", slug }).select("_id").lean()
    return category ? getDescendantIds(String(category._id)) : []
}

export const list = async ({ limit, cursor, category, tag, min, max, sort, ...query }: ProductQuery) => {
    const categories = category ? await findCategoryIds(category) : undefined

    const { data, pagination } = await paginate(Product, {
        limit,
        cursor,
        filters: buildListQuery<IProduct>(query, {
            base: { isAvailable: true },
            search: ["name", "tags"],
            extra: {
                ...(categories ? { category: { $in: categories } } : {}),
                ...(tag ? { tags: new RegExp(`^${escapeRegex(tag)}$`, "i") } : {}),
                ...priceFilter(min, max),
            },
        }),
        sort: SORTS[sort ?? "latest"],
        select: "-longDescription",
    })

    return { data: data.map(toPublic), pagination }
}

export const getById = async (id: string) => {
    const product = await Product.findById(id).populate("category", "name slug").lean()
    if (!product) throw new AppError("Product not found", 404)
    return toPublic(product)
}

export const addView = async (id: string, ip: string) => {
    if (!(await Product.exists({ _id: id }))) throw new AppError("Product not found", 404)
    await countView(Product, "product", id, ip)
}
