import type { NextFunction, Request, Response } from "express"
import type { ListQuery } from "../schemas/common.schema.js"
import type { MarkReadBody, CreateNotificationBody } from "../schemas/notification.schema.js"
import type { NotificationStatus } from "../models/Notification.js"
import * as notificationServiceUser from "../services/notification/user.js"
import * as notificationServiceAdmin from "../services/notification/admin.js"
import { getUser } from "../utils/request.js"
import { send, sendList, sendMessage } from "../utils/response.js"

type IdParams = { id: string }
type NotificationQuery = ListQuery & { status?: NotificationStatus; sort?: "latest" | "oldest" }

/* ---------- User & Admin (own notifications) ---------- */

export const getNotifications = async (req: Request<{}, any, any, NotificationQuery>, res: Response, next: NextFunction) => {
    try {
        const user = getUser(req)
        const { data, pagination } = await notificationServiceUser.list(user._id, user.role, req.query)
        sendList(res, data, pagination)
    } catch (error) {
        next(error)
    }
}

export const markRead = async (req: Request<{}, {}, MarkReadBody>, res: Response, next: NextFunction) => {
    try {
        const user = getUser(req)
        await notificationServiceUser.markRead(user._id, user.role, req.body.id)
        sendMessage(res, "Notifications marked as read")
    } catch (error) {
        next(error)
    }
}

export const remove = async (req: Request<IdParams>, res: Response, next: NextFunction) => {
    try {
        const user = getUser(req)
        await notificationServiceUser.remove(user._id, user.role, req.params.id)
        sendMessage(res, "Notification deleted successfully")
    } catch (error) {
        next(error)
    }
}

/* ---------- Admin ---------- */

export const getRecipients = async (req: Request, res: Response, next: NextFunction) => {
    try {
        send(res, await notificationServiceAdmin.listRecipients(getUser(req)))
    } catch (error) {
        next(error)
    }
}

export const post = async (req: Request<{}, any, CreateNotificationBody>, res: Response, next: NextFunction) => {
    try {
        const notification = await notificationServiceAdmin.create(getUser(req), req.body)
        send(res, notification, 201)
    } catch (error) {
        next(error)
    }
}
