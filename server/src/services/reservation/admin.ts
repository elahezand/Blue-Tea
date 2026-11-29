import Reservation, { type IReservation } from "../../models/Reservation.js"
import type { AdminReservationListQuery, AdminUpdateReservationBody } from "../../schemas/reservation.schema.js"
import { AppError } from "../../utils/AppError.js"
import { buildListQuery } from "../../utils/buildListQuery.js"
import { paginate } from "../../utils/paginate.js"
import { findOr404, assertTransition, transitions, save, cancel } from "./shared.js"

const guestRanges = {
    "1-2": { $gte: 1, $lte: 2 },
    "3-4": { $gte: 3, $lte: 4 },
    "5+": { $gte: 5 },
}

export const listAdmin = ({ limit, cursor, q, status, guests, from, to }: AdminReservationListQuery) =>
    paginate(Reservation, {
        limit,
        cursor,
        filters: buildListQuery<IReservation>({ q, status }, {
            search: ["name", "email", "phone"],
            extra: {
                ...(guests ? { guests: guestRanges[guests] } : {}),
                ...(from || to ? { date: { ...(from ? { $gte: from } : {}), ...(to ? { $lte: to } : {}) } } : {}),
            },
        }),
        sort: { createdAt: -1 },
    })

export const updateByAdmin = async (id: string, { status, ...changes }: AdminUpdateReservationBody) => {
    const reservation = await findOr404({ _id: id })
    if (status !== undefined) assertTransition(reservation.status, status)
    reservation.set(changes)
    const scheduleChanged = reservation.isModified("date") || reservation.isModified("time")
    if (transitions[reservation.status]?.length === 0 && (scheduleChanged || reservation.isModified("guests"))) {
        throw new AppError("Closed reservations cannot be rescheduled", 409)
    }
    if (status !== undefined) reservation.status = status
    if (status === "confirmed") reservation.confirmedAt = new Date()
    return save(reservation)
}

export const cancelByAdmin = async (id: string, reason: string) =>
    cancel(await findOr404({ _id: id }), "admin", reason)
