import type { FilterQuery } from "mongoose"
import { clearCache } from "../../middlewares/cache.js"
import { fileUrl } from "../../middlewares/upload.js"
import Article, { ARTICLE_STATUSES, type IArticle } from "../../models/Article.js"
import type { ArticleBody, UpdateArticleBody } from "../../schemas/article.schema.js"
import type { AdminListQuery } from "../../schemas/common.schema.js"
import { AppError } from "../../utils/AppError.js"
import { removeUpload } from "../../utils/files.js"
import { paginate } from "../../utils/paginate.js"
import { buildListQuery } from "../../utils/buildListQuery.js"
import { LIST_FIELDS } from "./shared.js"

const FOLDER = "articles"

const makeSlug = async (title: string, excludeId?: string) => {
    const base = title
        .toLowerCase()
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9\u0600-\u06FF]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 80) || "article"

    let slug = base
    for (let i = 2; await Article.exists({ slug, ...(excludeId ? { _id: { $ne: excludeId } } : {}) }); i++) {
        slug = `${base}-${i}`
    }
    return slug
}

const findOr404 = async (filter: FilterQuery<IArticle>) => {
    const article = await Article.findOne(filter)
    if (!article) throw new AppError("Article not found", 404)
    return article
}

/* ---------- Admin ---------- */
const ADMIN_SORTS: Record<string, Record<string, 1 | -1>> = {
    latest: { date: -1 },
    oldest: { date: 1 },
    views: { views: -1 },
}

export const listAdmin = ({ limit, cursor, sort, ...query }: AdminListQuery) =>
    paginate(Article, {
        limit,
        cursor,
        filters: buildListQuery<IArticle>(query, {
            search: ["title", "author"],
            statuses: ARTICLE_STATUSES,
            dateField: "date",
        }),
        sort: ADMIN_SORTS[sort ?? "latest"] ?? ADMIN_SORTS.latest,
        select: LIST_FIELDS,
    })

export const getAdminById = async (id: string) => {
    const article = await Article.findById(id).lean()
    if (!article) throw new AppError("Article not found", 404)
    return article
}

export const create = async (body: ArticleBody, file?: Express.Multer.File) => {
    const cover = fileUrl(FOLDER, file)
    try {
        const article = await Article.create({ ...body, slug: await makeSlug(body.title), cover })
        await clearCache("articles")
        return article
    } catch (error) {
        await removeUpload(cover)
        throw error
    }
}

export const update = async (id: string, body: UpdateArticleBody, file?: Express.Multer.File) => {
    const newCover = fileUrl(FOLDER, file)
    try {
        const article = await findOr404({ _id: id })
        const oldCover = article.cover
        const titleChanged = body.title !== undefined && body.title !== article.title

        article.set(body)
        if (titleChanged) article.slug = await makeSlug(article.title, id)
        if (newCover) article.cover = newCover

        await article.save()
        if (newCover) await removeUpload(oldCover)
        await clearCache("articles")
        return article
    } catch (error) {
        await removeUpload(newCover)
        throw error
    }
}

export const remove = async (id: string) => {
    const article = await findOr404({ _id: id })
    await article.deleteOne()
    await removeUpload(article.cover)
    await clearCache("articles")
}
