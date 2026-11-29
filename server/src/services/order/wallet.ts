import { Schema, model, type ClientSession, type Types } from "mongoose"
import User from "../../models/User.js"
import { AppError } from "../../utils/AppError.js"

const transactionSchema = new Schema({
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    order: { type: Schema.Types.ObjectId, ref: "Order", required: true },
    type: { type: String, enum: ["spend", "refund"], required: true },
    amountCents: { type: Number, required: true, min: 1 },
}, { timestamps: true })
transactionSchema.index({ order: 1, type: 1 }, { unique: true })
const WalletTransaction = model("WalletTransaction", transactionSchema)

export async function getWalletBalance(user: Types.ObjectId, session?: ClientSession) {
    const account = await User.findById(user).select("+walletBalanceCents").session(session ?? null).lean()
    if (!account) throw new AppError("User not found", 404)
    return account.walletBalanceCents ?? 0
}

export async function changeWallet(user: Types.ObjectId, order: Types.ObjectId, amountCents: number, type: "spend" | "refund", session: ClientSession) {
    if (!amountCents) return
    const filter = type === "spend" ? { _id: user, walletBalanceCents: { $gte: amountCents } } : { _id: user }
    const result = await User.updateOne(filter, { $inc: { walletBalanceCents: type === "spend" ? -amountCents : amountCents } }, { session })
    if (!result.matchedCount) throw new AppError("Wallet balance changed. Review your payment and confirm again.", 409)
    await WalletTransaction.create([{ user, order, type, amountCents }], { session })
}
