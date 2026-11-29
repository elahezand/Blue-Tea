import type { FilterQuery, HydratedDocument, Types } from "mongoose"
import Comment, { type IComment } from "../../models/Comment.js"
import type { IUser } from "../../models/User.js"

export type UserDoc = HydratedDocument<IUser>

export const PRODUCT_FIELDS = "name img"

export const withAnswers = async <T extends { _id: Types.ObjectId }>(comments: T[], onlyAccepted = true) => {
    if (!comments.length) return []
    const replies = await Comment.find({ parent: { $in: comments.map((c) => c._id) }, ...(onlyAccepted ? { status: "accepted" } : {}) })
        .sort({ createdAt: 1 })
        .select("parent username body createdAt")
        .lean()

    return comments.map((comment) => ({
        ...comment,
        answer: replies
            .filter((reply) => String(reply.parent) === String(comment._id))
            .map((reply) => ({ _id: reply._id, username: reply.username, text: reply.body, createdAt: reply.createdAt })),
    }))
}

/* ---------- Admin ---------- */
export const answeredFilter = async (answered?: boolean, onlyAccepted = false): Promise<FilterQuery<IComment> | undefined> => {
    if (answered === undefined) return undefined
    const ids = await Comment.distinct("parent", { parent: { $ne: null }, ...(onlyAccepted ? { status: "accepted" } : {}) })
    return { _id: answered ? { $in: ids } : { $nin: ids } }
}
