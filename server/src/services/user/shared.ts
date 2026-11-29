import { UPLOAD_DIR } from "../../config/env.js"
import { removeUpload } from "../../utils/files.js"

export const AVATAR_FOLDER = "avatars"

export const removeAvatar = async (avatar?: string) => {
    if (avatar?.startsWith(`/${UPLOAD_DIR}/${AVATAR_FOLDER}/`)) await removeUpload(avatar)
}
