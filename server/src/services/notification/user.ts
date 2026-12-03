import type { FilterQuery, Types } from "mongoose"
import Notification, { type INotification, type NotificationStatus } from "../../models/Notification.js"
import type { Role } from "../../models/User.js"
import { AppError } from "../../utils/AppError.js"
import { paginate } from "../../utils/paginate.js"

const PUBLIC_FIELDS = "type title text href readBy createdAt"

const SORTS = {
    latest: { createdAt: -1 },
    oldest: { createdAt: 1 },
} as const

const statusFilter = (status: NotificationStatus | undefined, userId: Types.ObjectId): FilterQuery<INotification> => {
    if (status === "unread") return { readBy: { $ne: userId } }
    if (status === "read") return { readBy: userId }
    return {}
}

const visibleTo = (userId: Types.ObjectId, role: Role): FilterQuery<INotification> =>
    role === "ADMIN"
        ? { $or: [{ user: userId }, { scope: "admin", user: null, hiddenBy: { $ne: userId } }] }
        : { user: userId }

const toView = (doc: any, userId: Types.ObjectId) => {
    const n = typeof doc.toObject === "function" ? doc.toObject() : doc
    return {
        id: String(n._id),
        type: n.type,
        title: n.title,
        text: n.text,
        href: n.href,
        time: n.createdAt,
        read: (n.readBy ?? []).some((id: Types.ObjectId) => String(id) === String(userId)),
    }
}

/* ---------- User & Admin (own notifications) ---------- */

export const list = async (
    userId: Types.ObjectId,
    role: Role,
    { limit, cursor, sort, status }: { limit?: number; cursor?: string; sort?: "latest" | "oldest"; status?: NotificationStatus }
) => {
    const { data, pagination } = await paginate(Notification, {
        limit,
        cursor,
        filters: { ...visibleTo(userId, role), ...statusFilter(status, userId) },
        sort: SORTS[sort ?? "latest"],
        select: PUBLIC_FIELDS,
    })

    return { data: data.map((n) => toView(n, userId)), pagination }
}

export const markRead = async (userId: Types.ObjectId, role: Role, id: string) => {
    const notification = await Notification.findOneAndUpdate(
        { _id: id, ...visibleTo(userId, role) },
        { $addToSet: { readBy: userId } },
        { new: true }
    )
    if (!notification) throw new AppError("Notification not found", 404)
    return notification
}

export const remove = async (userId: Types.ObjectId, role: Role, id: string) => {
    const { deletedCount } = await Notification.deleteOne({ _id: id, user: userId })
    if (deletedCount) return
    if (role === "ADMIN") {
        const result = await Notification.updateOne({ _id: id, scope: "admin", user: null }, { $addToSet: { hiddenBy: userId } })
        if (result.matchedCount) return
    }
    throw new AppError("Notification not found", 404)
}
