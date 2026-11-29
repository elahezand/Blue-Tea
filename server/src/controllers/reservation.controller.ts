import type { NextFunction, Request, Response } from "express"
import type { AdminReservationListQuery, AdminUpdateReservationBody, CancelReservationBody, MyReservationListQuery, ReservationBody, UpdateReservationBody } from "../schemas/reservation.schema.js"
import * as reservationServiceUser from "../services/reservation/user.js"
import * as reservationServiceAdmin from "../services/reservation/admin.js"
import { getUser } from "../utils/request.js"
import { send, sendList } from "../utils/response.js"

type IdParams = { id: string }

export const createReservation = async (req: Request<{}, any, ReservationBody>, res: Response, next: NextFunction) => {
    try {
        send(res, await reservationServiceUser.create(getUser(req)._id, req.body), 201)
    } catch (error) {
        next(error)
    }
}

export const getMyReservations = async (req: Request<{}, any, any, MyReservationListQuery>, res: Response, next: NextFunction) => {
    try {
        const { data, pagination } = await reservationServiceUser.listMine(getUser(req)._id, req.query)
        sendList(res, data, pagination)
    } catch (error) {
        next(error)
    }
}

export const updateMyReservation = async (req: Request<IdParams, any, UpdateReservationBody>, res: Response, next: NextFunction) => {
    try {
        send(res, await reservationServiceUser.updateMine(getUser(req)._id, req.params.id, req.body))
    } catch (error) {
        next(error)
    }
}

export const cancelMyReservation = async (req: Request<IdParams>, res: Response, next: NextFunction) => {
    try {
        send(res, await reservationServiceUser.cancelByUser(getUser(req)._id, req.params.id))
    } catch (error) {
        next(error)
    }
}

export const getAdminReservations = async (req: Request<{}, any, any, AdminReservationListQuery>, res: Response, next: NextFunction) => {
    try {
        const { data, pagination } = await reservationServiceAdmin.listAdmin(req.query)
        sendList(res, data, pagination)
    } catch (error) {
        next(error)
    }
}

export const updateAdminReservation = async (req: Request<IdParams, any, AdminUpdateReservationBody>, res: Response, next: NextFunction) => {
    try {
        send(res, await reservationServiceAdmin.updateByAdmin(req.params.id, req.body))
    } catch (error) {
        next(error)
    }
}

export const cancelAdminReservation = async (req: Request<IdParams, any, CancelReservationBody>, res: Response, next: NextFunction) => {
    try {
        send(res, await reservationServiceAdmin.cancelByAdmin(req.params.id, req.body.reason))
    } catch (error) {
        next(error)
    }
}
