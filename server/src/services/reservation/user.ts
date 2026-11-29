import { type Types } from "mongoose"
import Reservation from "../../models/Reservation.js"
import type { MyReservationListQuery, ReservationBody, UpdateReservationBody } from "../../schemas/reservation.schema.js"
import { AppError } from "../../utils/AppError.js"
import { paginate } from "../../utils/paginate.js"
import { reservationInstant } from "../../utils/reservationTime.js"
import { findOr404, save, cancel } from "./shared.js"

export const create = (userId: Types.ObjectId, body: ReservationBody) =>
    Reservation.create({ ...body, user: userId })

export const listMine = (userId: Types.ObjectId, { limit, cursor, status }: MyReservationListQuery) =>
    paginate(Reservation, {
        limit,
        cursor,
        filters: { user: userId, ...(status ? { status } : {}) },
        sort: { createdAt: -1 },
    })

export const updateMine = async (userId: Types.ObjectId, id: string, body: UpdateReservationBody) => {
    const reservation = await findOr404({ _id: id, user: userId })
    if (reservation.status !== "pending" && reservation.status !== "confirmed") {
        throw new AppError("This reservation can no longer be edited", 409)
    }
    const startsAt = reservation.startsAt ?? reservationInstant(reservation.date, reservation.time)
    if (!startsAt || startsAt.getTime() <= Date.now()) {
        throw new AppError("This reservation can no longer be edited", 409)
    }
    reservation.set(body)
    return save(reservation)
}

export const cancelByUser = async (userId: Types.ObjectId, id: string) =>
    cancel(await findOr404({ _id: id, user: userId }), "user", null)
