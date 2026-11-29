import type { FilterQuery } from "mongoose"
import { clearCache } from "../../middlewares/cache.js"
import Comment, { COMMENT_STATUSES, type IComment } from "../../models/Comment.js"
import type { ReplyCommentBody } from "../../schemas/comment.schema.js"
import type { AdminListQuery } from "../../schemas/common.schema.js"
import { AppError } from "../../utils/AppError.js"
import { buildListQuery } from "../../utils/buildListQuery.js"
import { paginate } from "../../utils/paginate.js"
import { answeredFilter, PRODUCT_FIELDS, withAnswers, UserDoc } from "./shared.js"

const findOr404 = async (filter: FilterQuery<IComment>) => {
    const comment = await Comment.findOne(filter)
    if (!comment) throw new AppError("Review not found", 404)
    return comment
}

export const listAdmin = async ({ limit, cursor, answered, ...query }: AdminListQuery) => {
    const { data, pagination } = await paginate(Comment, {
        limit,
        cursor,
        filters: buildListQuery<IComment>(query, {
            base: { parent: null },
            search: ["username", "email", "body"],
            statuses: COMMENT_STATUSES,
            ids: { product: "productId" },
            extra: await answeredFilter(answered),
        }),
        sort: { createdAt: -1 },
        populate: { path: "productId", select: PRODUCT_FIELDS },
    })

    return { data: await withAnswers(data, false), pagination }
}

export const accept = async (id: string) => {
    const comment = await findOr404({ _id: id, parent: null })
    comment.status = "accepted"
    await comment.save()
    await clearCache("comments", "products")
    return comment
}

export const reject = async (id: string, reason: string) => {
    const comment = await findOr404({ _id: id, parent: null })
    comment.status = "rejected"
    comment.rejectReason = reason
    await comment.save()
    await clearCache("comments", "products")
    return comment
}

export const reply = async (admin: UserDoc, { parent, body }: ReplyCommentBody) => {
    const comment = await findOr404({ _id: parent, parent: null })
    const answer = await Comment.create({
        productId: comment.productId,
        user: admin._id,
        parent: comment._id,
        username: admin.name || "Blue Tea",
        body,
        status: "accepted",
    })
    if (comment.status !== "accepted") {
        comment.status = "accepted"
        await comment.save()
    }
    await clearCache("comments", "products")
    return answer
}

export const remove = async (id: string) => {
    const comment = await findOr404({ _id: id })
    await Comment.deleteMany({ $or: [{ parent: comment._id }, { _id: comment._id }] })
    if (!comment.parent) await Comment.syncProductRating(comment.productId)
    await clearCache("comments", "products")
}
