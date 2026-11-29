import Comment from "../../models/Comment.js"
import Product from "../../models/Product.js"
import type { CommentBody } from "../../schemas/comment.schema.js"
import type { ListQuery } from "../../schemas/common.schema.js"
import { AppError } from "../../utils/AppError.js"
import { paginate } from "../../utils/paginate.js"
import { withAnswers, PRODUCT_FIELDS, UserDoc } from "./shared.js"

const PUBLIC_FIELDS = "username score body parent productId createdAt editedAt"

/* ---------- Public ---------- */

export const listForProduct = async (productId: string, { limit, cursor }: ListQuery) => {
    if (!(await Product.exists({ _id: productId }))) throw new AppError("Product not found", 404)

    const { data, pagination } = await paginate(Comment, {
        limit,
        cursor,
        filters: { productId, status: "accepted", parent: null },
        sort: { createdAt: -1 },
        select: PUBLIC_FIELDS,
    })

    return { data: await withAnswers(data), pagination }
}

export const listLatest = async ({ limit }: ListQuery) => {
    const comments = await Comment.find({ status: "accepted", parent: null })
        .sort({ createdAt: -1 })
        .limit(Math.min(limit ?? 6, 20))
        .select(PUBLIC_FIELDS)
        .populate("productId", PRODUCT_FIELDS)
        .lean()

    return withAnswers(comments)
}

/* ---------- User ---------- */

export const create = async (productId: string, body: CommentBody, user?: UserDoc) => {
    if (!(await Product.exists({ _id: productId }))) throw new AppError("Product not found", 404)
    return Comment.create({ ...body, productId, user: user?._id ?? null })
}
