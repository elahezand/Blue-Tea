import type { Types } from "mongoose"
import Comment from "../../models/Comment.js"
import type { CommentListQuery } from "../../schemas/common.schema.js"
import { paginate } from "../../utils/paginate.js"
import { answeredFilter, PRODUCT_FIELDS, withAnswers } from "./shared.js"

export const listMine = async (userId: Types.ObjectId, { limit, cursor, answered }: CommentListQuery) => {
    const { data, pagination } = await paginate(Comment, {
        limit,
        cursor,
        filters: { user: userId, parent: null, ...await answeredFilter(answered, true) },
        sort: { createdAt: -1 },
        populate: { path: "productId", select: PRODUCT_FIELDS },
    })

    return { data: await withAnswers(data), pagination }
}
