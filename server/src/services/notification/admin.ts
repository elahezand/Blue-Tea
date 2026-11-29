import type { HydratedDocument } from "mongoose"
import Notification from "../../models/Notification.js"
import User, { type IUser } from "../../models/User.js"
import type { CreateNotificationBody } from "../../schemas/notification.schema.js"
import { AppError } from "../../utils/AppError.js"

type UserDoc = HydratedDocument<IUser>

/* ---------- Admin ---------- */

export const listRecipients = async (sender: UserDoc) => {
    const admins = await User.find({ role: "ADMIN", isBanned: { $ne: true } }).select("name").sort({ name: 1, _id: 1 }).lean()
    return admins.map(({ _id, name }) => ({ id: String(_id), name, isSelf: String(_id) === String(sender._id) }))
}

export const create = async (sender: UserDoc, data: CreateNotificationBody) => {
    if (sender.role !== "ADMIN") throw new AppError("Only admins can send notifications", 403)

    const receiver = await User.findById(data.user).select("role isBanned").lean()
    if (!receiver) throw new AppError("Recipient not found", 404)
    if (receiver.role !== "ADMIN") throw new AppError("Notifications can only be sent to admins", 403)
    if (receiver.isBanned) throw new AppError("This recipient is inactive", 403)

    return Notification.create(data)
}
