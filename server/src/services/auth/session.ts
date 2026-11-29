import Session from "../../models/Session.js"
import User from "../../models/User.js"
import { AppError } from "../../utils/AppError.js"
import { REFRESH_TTL_MS } from "../../utils/cookies.js"
import { createRefreshToken, hashToken, signAccess } from "../../utils/tokens.js"
import { Meta } from "./shared.js"

export const refresh = async (token: string, meta: Meta) => {
    const tokenHash = hashToken(token)
    const session = await Session.findOne({ tokenHash, revokedAt: null, expiresAt: { $gt: new Date() } })
    if (!session) throw new AppError("Your session has expired", 401)

    const user = await User.findById(session.user).select("isBanned")
    if (!user || user.isBanned) {
        session.revokedAt = new Date()
        await session.save()
        throw new AppError("Your session has expired", 401)
    }

    const refreshToken = createRefreshToken()
    session.tokenHash = hashToken(refreshToken)
    session.lastUsedAt = new Date()
    session.expiresAt = new Date(Date.now() + REFRESH_TTL_MS)
    session.ip = meta.ip
    session.userAgent = meta.userAgent.slice(0, 300)
    await session.save()

    return { accessToken: signAccess(String(user._id)), refreshToken }
}

export const signout = async (token?: string) => {
    if (!token) return
    await Session.updateOne({ tokenHash: hashToken(token), revokedAt: null }, { $set: { revokedAt: new Date() } })
}
