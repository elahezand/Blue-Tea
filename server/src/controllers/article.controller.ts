import type { NextFunction, Request, Response } from "express"
import type { ArticleBody, UpdateArticleBody } from "../schemas/article.schema.js"
import type { AdminListQuery, ListQuery } from "../schemas/common.schema.js"
import * as articleServicePublic from "../services/article/public.js"
import * as articleServiceAdmin from "../services/article/admin.js"
import { send, sendList, sendMessage } from "../utils/response.js"

type IdParams = { id: string }

/* ---------- Public ---------- */

export const getArticles = async (req: Request<{}, any, any, ListQuery>, res: Response, next: NextFunction) => {
    try {
        const { data, pagination } = await articleServicePublic.list(req.query)
        sendList(res, data, pagination)
    } catch (error) {
        next(error)
    }
}

export const getArticle = async (req: Request<IdParams>, res: Response, next: NextFunction) => {
    try {
        send(res, await articleServicePublic.getById(req.params.id))
    } catch (error) {
        next(error)
    }
}

export const addView = async (req: Request<IdParams>, res: Response, next: NextFunction) => {
    try {
        await articleServicePublic.addView(req.params.id, req.ip ?? "unknown")
        sendMessage(res, "Counted")
    } catch (error) {
        next(error)
    }
}
export const getRelatedArticles = async (req: Request<IdParams, any, any, ListQuery>, res: Response, next: NextFunction) => {
    try {
        send(res, await articleServicePublic.listRelated(req.params.id, req.query.limit))
    } catch (error) {
        next(error)
    }
}
/* ---------- Admin ---------- */

export const getAdminArticles = async (req: Request<{}, any, any, AdminListQuery>, res: Response, next: NextFunction) => {
    try {
        const { data, pagination } = await articleServiceAdmin.listAdmin(req.query)
        sendList(res, data, pagination)
    } catch (error) {
        next(error)
    }
}

export const getAdminArticle = async (req: Request<IdParams>, res: Response, next: NextFunction) => {
    try {
        send(res, await articleServiceAdmin.getAdminById(req.params.id))
    } catch (error) {
        next(error)
    }
}

export const createArticle = async (req: Request<{}, any, ArticleBody>, res: Response, next: NextFunction) => {
    try {
        send(res, await articleServiceAdmin.create(req.body, req.file), 201)
    } catch (error) {
        next(error)
    }
}

export const updateArticle = async (req: Request<IdParams, any, UpdateArticleBody>, res: Response, next: NextFunction) => {
    try {
        send(res, await articleServiceAdmin.update(req.params.id, req.body, req.file))
    } catch (error) {
        next(error)
    }
}

export const removeArticle = async (req: Request<IdParams>, res: Response, next: NextFunction) => {
    try {
        await articleServiceAdmin.remove(req.params.id)
        sendMessage(res, "Article deleted")
    } catch (error) {
        next(error)
    }
}