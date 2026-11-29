import { Error as MongooseError, type FilterQuery, type HydratedDocument } from "mongoose"
import Reservation, { type IReservation, type ReservationStatus } from "../../models/Reservation.js"
import { AppError } from "../../utils/AppError.js"
import { reservationInstant } from "../../utils/reservationTime.js"

export const transitions: Record<ReservationStatus, readonly ReservationStatus[]> = {
    pending: ["confirmed", "canceled"],
    confirmed: ["canceled"],
    canceled: [],
}

const CANCELLATION_NOTICE_MS = 3 * 60 * 60 * 1000

export const findOr404 = async (filter: FilterQuery<IReservation>) => {
    const reservation = await Reservation.findOne(filter)
    if (!reservation) throw new AppError("Reservation not found", 404)
    return reservation
}

export const assertTransition = (current: ReservationStatus, next: ReservationStatus) => {
    if (!transitions[current]?.includes(next)) {
        throw new AppError("This reservation status change is not allowed", 409, { status: "This reservation status change is not allowed" })
    }
}

export const save = async (reservation: HydratedDocument<IReservation>) => {
    try {
        return await reservation.save()
    } catch (error) {
        if (error instanceof MongooseError.VersionError) {
            throw new AppError("Reservation changed. Reload and try again.", 409)
        }
        if (typeof error === "object" && error && "code" in error && error.code === 11000
            && "keyPattern" in error && typeof error.keyPattern === "object" && error.keyPattern
            && "date" in error.keyPattern && "time" in error.keyPattern) {
            throw new AppError("This time slot is already booked", 409, { time: "This time slot is already booked" })
        }
        throw error
    }
}

export const cancel = async (reservation: HydratedDocument<IReservation>, canceledBy: "user" | "admin", reason: string | null) => {
    assertTransition(reservation.status, "canceled")
    const now = new Date()
    const startsAt = reservation.startsAt ?? reservationInstant(reservation.date, reservation.time)
    if (!startsAt || startsAt.getTime() - now.getTime() < CANCELLATION_NOTICE_MS) {
        throw new AppError("Reservations can only be canceled at least 3 hours before they start", 409)
    }
    reservation.set({ status: "canceled", canceledBy, cancelReason: reason, canceledAt: now })
    return save(reservation)
}
