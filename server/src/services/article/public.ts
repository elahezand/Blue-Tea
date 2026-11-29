import { Types } from "mongoose"
import Article, { type IArticle } from "../../models/Article.js"
import type { ListQuery } from "../../schemas/common.schema.js"
import { AppError } from "../../utils/AppError.js"
import { paginate } from "../../utils/paginate.js"
import { buildListQuery } from "../../utils/buildListQuery.js"
import { countView } from "../view/shared.js"
import { LIST_FIELDS } from "./shared.js"

/* ---------- Public ---------- */

export const list = ({ limit, cursor, ...query }: ListQuery) =>
    paginate(Article, {
        limit,
        cursor,
        filters: buildListQuery<IArticle>(query, { base: { status: "publish" }, search: ["title", "shortDescription"] }),
        sort: { date: -1 },
        select: LIST_FIELDS,
    })

export const getById = async (id: string) => {
    const article = await Article.findOne({ _id: id, status: "publish" }).lean()
    if (!article) throw new AppError("Article not found", 404)
    return article
}

export const addView = async (id: string, ip: string) => {
    if (!(await Article.exists({ _id: id, status: "publish" }))) throw new AppError("Article not found", 404)
    await countView(Article, "article", id, ip)
}

export const listRelated = async (id: string, limit = 4) => {
    const article = await Article.findOne({ _id: id, status: "publish" }).select("tags").lean()
    if (!article) throw new AppError("Article not found", 404)

    const tags = article.tags ?? []
    const related = tags.length
        ? await Article.aggregate<IArticle & { _id: Types.ObjectId }>([
            { $match: { status: "publish", _id: { $ne: article._id }, tags: { $in: tags } } },
            { $addFields: { shared: { $size: { $setIntersection: ["$tags", tags] } } } },
            { $sort: { shared: -1, date: -1 } },
            { $limit: limit },
            { $project: { content: 0, shared: 0 } },
        ])
        : []

    if (related.length >= limit) return related

    const latest = await Article.find({ status: "publish", _id: { $nin: [article._id, ...related.map((a) => a._id)] } })
        .sort({ date: -1 })
        .limit(limit - related.length)
        .select(LIST_FIELDS)
        .lean()

    return [...related, ...latest]
}
