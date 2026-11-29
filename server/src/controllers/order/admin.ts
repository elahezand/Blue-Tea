import type { NextFunction, Request, Response } from "express"
import type { AdminListQuery } from "../../schemas/common.schema.js"
import type { CancelItemBody, CancelOrderBody, ShipOrderBody } from "../../schemas/order.schema.js"
import * as orderService from "../../services/order/admin.js"
import { send, sendList } from "../../utils/response.js"

type IdParams = { id: string }

export const getAdminOrders = async (req: Request<{}, any, any, AdminListQuery>, res: Response, next: NextFunction) => {
    try {
        const { data, pagination } = await orderService.listAdmin(req.query)
        sendList(res, data, pagination)
    } catch (error) {
        next(error)
    }
}

export const getAdminOrder = async (req: Request<IdParams>, res: Response, next: NextFunction) => {
    try {
        send(res, await orderService.getAdminById(req.params.id))
    } catch (error) {
        next(error)
    }
}

export const shipOrder = async (req: Request<IdParams, any, ShipOrderBody>, res: Response, next: NextFunction) => {
    try {
        send(res, await orderService.ship(req.params.id, req.body))
    } catch (error) {
        next(error)
    }
}

export const updateDeliveryEstimate = async (req: Request<IdParams, any, { expectedDeliveryAt: string }>, res: Response, next: NextFunction) => {
    try {
        send(res, await orderService.updateDeliveryEstimate(req.params.id, req.body.expectedDeliveryAt))
    } catch (error) {
        next(error)
    }
}

export const checkRefund = async (req: Request<IdParams>, res: Response, next: NextFunction) => {
    try {
        send(res, await orderService.checkRefund(req.params.id))
    } catch (error) {
        next(error)
    }
}

export const cancelOrder = async (req: Request<IdParams, any, CancelOrderBody>, res: Response, next: NextFunction) => {
    try {
        send(res, await orderService.cancelByAdmin(req.params.id, req.body.reason))
    } catch (error) {
        next(error)
    }
}

export const cancelOrderItem = async (req: Request<IdParams, any, CancelItemBody>, res: Response, next: NextFunction) => {
    try {
        send(res, await orderService.cancelItem(req.params.id, req.body))
    } catch (error) {
        next(error)
    }
}
