import type { Types } from "mongoose"
import { fileUrl } from "../../middlewares/upload.js"
import User, { type IUser } from "../../models/User.js"
import type { ProfileBody } from "../../schemas/user.schema.js"
import { AppError } from "../../utils/AppError.js"
import { AVATAR_FOLDER, removeAvatar } from "./shared.js"

export const getProfile = ({ _id, name, email, phone, avatar, role }: IUser & { _id: Types.ObjectId }) =>
    ({ _id, name, email, phone, avatar, role })

export const updateProfile = async (userId: Types.ObjectId, body: ProfileBody, file?: Express.Multer.File) => {
    const avatar = fileUrl(AVATAR_FOLDER, file)
    let previousAvatar: string | undefined
    let updated
    try {
        const user = await User.findById(userId).select("avatar").lean()
        if (!user) throw new AppError("User not found", 404)
        previousAvatar = user.avatar
        const filter = avatar ? { _id: userId, avatar: previousAvatar ?? null } : { _id: userId }
        updated = await User.findOneAndUpdate(filter, {
            $set: { name: body.name, email: body.email, ...(avatar ? { avatar } : {}) },
        }, { new: true, runValidators: true }).lean()
        if (!updated) throw new AppError("Profile changed. Reload and try again.", 409)
    } catch (error) {
        await removeAvatar(avatar)
        throw error
    }
    if (avatar) await removeAvatar(previousAvatar)
    return getProfile(updated)
}
