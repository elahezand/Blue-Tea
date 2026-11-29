import type { Types } from "mongoose"
import Ticket, { TICKET_STATUSES, type ITicket } from "../../models/Ticket.js"
import type { ListQuery } from "../../schemas/common.schema.js"
import type { MyTicketListQuery, TicketBody } from "../../schemas/ticket.schema.js"
import { buildListQuery } from "../../utils/buildListQuery.js"
import { paginate } from "../../utils/paginate.js"
import { getThread } from "./shared.js"

export const create = (userId: Types.ObjectId, body: TicketBody) =>
    Ticket.create({ ...body, user: userId, author: userId, from: "user", parent: null, status: "open" })

export const listMine = (userId: Types.ObjectId, { status, limit, cursor }: MyTicketListQuery) =>
    paginate(Ticket, {
        limit,
        cursor,
        filters: buildListQuery<ITicket>({ status }, {
            base: { user: userId, parent: null },
            statuses: TICKET_STATUSES,
        }),
        sort: { lastReplyAt: -1 },
    })

export const getMine = (userId: Types.ObjectId, id: string, query: ListQuery) => getThread(id, query, userId)
