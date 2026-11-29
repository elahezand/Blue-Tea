import type { NextFunction, Request, Response } from "express"
import type { ListQuery } from "../../schemas/common.schema.js"
import type { CancelOrderBody, CreateOrderBody } from "../../schemas/order.schema.js"
import * as orderService from "../../services/order/user.js"
import { getWalletBalance } from "../../services/order/wallet.js"
import { getUser } from "../../utils/request.js"
import { send, sendList } from "../../utils/response.js"

type IdParams = { id: string }

export const getMyWallet = async (req: Request, res: Response, next: NextFunction) => {
    try {
        send(res, { balanceCents: await getWalletBalance(getUser(req)._id) })
    } catch (error) {
        next(error)
    }
}

export const checkout = async (req: Request<{}, any, CreateOrderBody>, res: Response, next: NextFunction) => {
    try {
        send(res, await orderService.checkout(getUser(req)._id, req.body), 201)
    } catch (error) {
        next(error)
    }
}

export const getMyOrders = async (req: Request<{}, any, any, ListQuery>, res: Response, next: NextFunction) => {
    try {
        const { data, pagination } = await orderService.listMine(getUser(req)._id, req.query)
        sendList(res, data, pagination)
    } catch (error) {
        next(error)
    }
}

export const getMyOrder = async (req: Request<IdParams>, res: Response, next: NextFunction) => {
    try {
        send(res, await orderService.getMine(getUser(req)._id, req.params.id))
    } catch (error) {
        next(error)
    }
}

export const cancelMyOrder = async (req: Request<IdParams, any, CancelOrderBody>, res: Response, next: NextFunction) => {
    try {
        send(res, await orderService.cancelByUser(getUser(req)._id, req.params.id, req.body.reason))
    } catch (error) {
        next(error)
    }
}

export const confirmDelivered = async (req: Request<IdParams>, res: Response, next: NextFunction) => {
    try {
        send(res, await orderService.confirmDelivered(getUser(req)._id, req.params.id))
    } catch (error) {
        next(error)
    }
}
