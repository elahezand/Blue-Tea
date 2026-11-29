import type { Types } from "mongoose"
import Session from "../../models/Session.js"
import User, { type IUser } from "../../models/User.js"
import type { AdminUserListQuery, CreateUserBody } from "../../schemas/user.schema.js"
import { AppError } from "../../utils/AppError.js"
import { buildListQuery } from "../../utils/buildListQuery.js"
import { paginate } from "../../utils/paginate.js"
import { removeAvatar } from "./shared.js"

const ADMIN_FIELDS = "name email phone avatar role isBanned bannedAt banReason lastLoginAt createdAt updatedAt"

export const listAdmin = ({ limit, cursor, q, role, status, from, to, preset }: AdminUserListQuery) =>
    paginate(User, {
        limit,
        cursor,
        filters: buildListQuery<IUser>({ q, from, to, preset }, {
            search: ["name", "email", "phone"],
            extra: {
                ...(role ? { role } : {}),
                ...(status === "banned" ? { isBanned: true } : {}),
                ...(status === "active" ? { isBanned: { $ne: true } } : {}),
            },
        }),
        select: ADMIN_FIELDS,
    })

export const create = (body: CreateUserBody) =>
    User.create({ name: body.name, email: body.email, phone: body.phone, role: body.role })

const findManageableUser = async (adminId: Types.ObjectId, id: string) => {
    if (adminId.equals(id)) throw new AppError("You cannot manage your own account here", 403)
    const user = await User.findById(id).select(ADMIN_FIELDS).lean()
    if (!user) throw new AppError("User not found", 404)
    if (user.role === "ADMIN") throw new AppError("Administrator accounts are protected", 403)
    return user
}

export const ban = async (adminId: Types.ObjectId, id: string, reason?: string) => {
    const user = await findManageableUser(adminId, id)
    const now = new Date()
    const banned = user.isBanned ? user : await User.findOneAndUpdate(
        { _id: id, role: { $ne: "ADMIN" }, isBanned: { $ne: true } },
        { $set: { isBanned: true, bannedAt: now, banReason: reason ?? null } },
        { new: true, runValidators: true },
    ).select(ADMIN_FIELDS).lean()
    if (!banned) throw new AppError("User changed. Reload and try again.", 409)
    await Session.updateMany({ user: banned._id, revokedAt: null }, { $set: { revokedAt: now } })
    return banned
}

export const unban = async (id: string) => {
    const user = await User.findByIdAndUpdate(id, {
        $set: { isBanned: false, bannedAt: null, banReason: null },
    }, { new: true, runValidators: true }).select(ADMIN_FIELDS).lean()
    if (!user) throw new AppError("User not found", 404)
    return user
}

export const remove = async (adminId: Types.ObjectId, id: string) => {
    await findManageableUser(adminId, id)
    const user = await User.findOneAndDelete({ _id: id, role: { $ne: "ADMIN" } }).select("avatar").lean()
    if (!user) throw new AppError("User changed. Reload and try again.", 409)
    await removeAvatar(user.avatar)
}
