import { Schema, model } from "mongoose"

export const ROLES = ["USER", "ADMIN"] as const
export type Role = (typeof ROLES)[number]

export interface IUser {
    phone: string
    name: string
    email: string
    avatar?: string
    role: Role
    walletBalanceCents: number
    isBanned: boolean
    bannedAt: Date | null
    banReason: string | null
    lastLoginAt?: Date
    createdAt: Date
    updatedAt: Date
}

const userSchema = new Schema<IUser>({
    phone: { type: String, required: true, unique: true, trim: true },
    name: { type: String, default: "", trim: true },
    email: { type: String, default: "", trim: true, lowercase: true },
    avatar: String,
    role: { type: String, enum: ROLES, default: "USER" },
    walletBalanceCents: { type: Number, default: 0, min: 0, select: false },
    isBanned: { type: Boolean, default: false },
    bannedAt: { type: Date, default: null },
    banReason: { type: String, trim: true, maxlength: 300, default: null },
    lastLoginAt: Date,
}, { timestamps: true })

userSchema.index({ role: 1, createdAt: -1 })
userSchema.index({ isBanned: 1, createdAt: -1 })

const User = model<IUser>("User", userSchema)

export default User
