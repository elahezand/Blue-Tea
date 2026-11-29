import type { FilterQuery, HydratedDocument, Types } from "mongoose"
import Ticket, { type ITicket } from "../../models/Ticket.js"
import type { IUser } from "../../models/User.js"
import type { ListQuery } from "../../schemas/common.schema.js"
import type { ReplyTicketBody, UpdateTicketBody } from "../../schemas/ticket.schema.js"
import { AppError } from "../../utils/AppError.js"
import { notifyAdmins, notifyUser } from "../../utils/notify.js"
import { paginate } from "../../utils/paginate.js"

type UserDoc = HydratedDocument<IUser>

export const customer = { path: "user", select: "name email" }

export const threadFilter = (id: string, userId?: Types.ObjectId): FilterQuery<ITicket> => ({
    _id: id,
    parent: null,
    ...(userId ? { user: userId } : {}),
})

const findThread = async (id: string, userId?: Types.ObjectId) => {
    const ticket = await Ticket.findOne(threadFilter(id, userId))
    if (!ticket) throw new AppError("Ticket not found", 404)
    return ticket
}

const accessibleThread = (user: UserDoc, id: string) =>
    findThread(id, user.role === "ADMIN" ? undefined : user._id)

export const getThread = async (id: string, { limit, cursor }: ListQuery, userId?: Types.ObjectId) => {
    const ticket = await findThread(id, userId)
    const [{ data: replies, pagination }] = await Promise.all([
        paginate(Ticket, { limit, cursor, filters: { parent: ticket._id }, sort: { createdAt: 1 } }),
        userId ? Promise.resolve() : ticket.populate(customer),
    ])
    return { ticket, replies, pagination }
}

export const reply = async (user: UserDoc, { parent, body }: ReplyTicketBody) => {
    const ticket = await accessibleThread(user, parent)
    if (ticket.status === "closed") throw new AppError("This ticket is closed", 409)

    const from = user.role === "ADMIN" ? "admin" : "user"
    const message = await Ticket.create({ parent: ticket._id, user: ticket.user, author: user._id, from, body })
    try {
        const result = await Ticket.updateOne(
            { _id: ticket._id, parent: null, status: { $ne: "closed" } },
            {
                $inc: { replyCount: 1 },
                $max: { lastReplyAt: message.createdAt },
                $set: { status: from === "admin" ? "answered" : "open" },
            },
        )
        if (result.matchedCount === 0) throw new AppError("This ticket is no longer open for replies", 409)
    } catch (error) {
        await Ticket.deleteOne({ _id: message._id })
        throw error
    }

    if (from === "admin") {
        await notifyUser(ticket.user, { type: "ticket", title: "Your ticket was answered", href: `/account/tickets/${ticket._id}`, entityId: ticket._id })
    } else {
        await notifyAdmins({ type: "ticket", title: "New reply on a ticket", href: `/p-admin/tickets/${ticket._id}`, entityId: ticket._id })
    }
    return message
}

export const update = async (user: UserDoc, id: string, { status }: UpdateTicketBody) => {
    const ticket = await accessibleThread(user, id)
    if (ticket.status === status) return ticket
    ticket.status = status
    ticket.closedBy = user.role === "ADMIN" ? "admin" : "user"
    return ticket.save()
}
