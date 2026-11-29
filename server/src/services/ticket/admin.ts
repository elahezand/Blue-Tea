import Ticket, { TICKET_STATUSES, type ITicket } from "../../models/Ticket.js"
import type { ListQuery } from "../../schemas/common.schema.js"
import type { AdminTicketListQuery } from "../../schemas/ticket.schema.js"
import { AppError } from "../../utils/AppError.js"
import { buildListQuery } from "../../utils/buildListQuery.js"
import { paginate } from "../../utils/paginate.js"
import { customer, getThread, threadFilter } from "./shared.js"

export const listAdmin = ({ department, status, q, preset, from, to, limit, cursor }: AdminTicketListQuery) =>
    paginate(Ticket, {
        limit,
        cursor,
        filters: buildListQuery<ITicket>({ q, status, preset, from, to }, {
            base: { parent: null },
            statuses: TICKET_STATUSES,
            search: ["subject", "body"],
            dateField: "createdAt",
            extra: department && department !== "all" ? { department } : undefined,
        }),
        sort: { lastReplyAt: -1 },
        populate: customer,
    })

export const getStats = async () => {
    const counts = await Promise.all(TICKET_STATUSES.map(status => Ticket.countDocuments({ parent: null, status })))
    const [open, answered, closed] = counts
    return { open, answered, closed }
}

export const getAdminById = (id: string, query: ListQuery) => getThread(id, query)

export const remove = async (id: string) => {
    const result = await Ticket.deleteOne(threadFilter(id))
    if (!result.deletedCount) throw new AppError("Ticket not found", 404)
    await Ticket.deleteMany({ parent: id })
}
