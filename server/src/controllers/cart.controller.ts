import type { NextFunction, Request, Response } from "express"
import type { AddToCartBody, DiscountBody, SyncCartBody } from "../schemas/cart.schema.js"
import type { AdminListQuery } from "../schemas/common.schema.js"
import * as cartServiceUser from "../services/cart/user.js"
import * as cartServiceAdmin from "../services/cart/admin.js"
import { getUser } from "../utils/request.js"
import { send, sendList, sendMessage } from "../utils/response.js"

type IdParams = { id: string }

export const getCart = async (req: Request, res: Response, next: NextFunction) => {
    try {
        send(res, await cartServiceUser.getCart(getUser(req)._id))
    } catch (error) {
        next(error)
    }
}

export const addItem = async (req: Request<{}, unknown, AddToCartBody>, res: Response, next: NextFunction) => {
    try {
        send(res, await cartServiceUser.addItem(getUser(req)._id, req.body))
    } catch (error) {
        next(error)
    }
}

export const removeItem = async (req: Request<IdParams>, res: Response, next: NextFunction) => {
    try {
        send(res, await cartServiceUser.removeItem(getUser(req)._id, req.params.id))
    } catch (error) {
        next(error)
    }
}

export const clearCart = async (req: Request, res: Response, next: NextFunction) => {
    try {
        send(res, await cartServiceUser.clear(getUser(req)._id))
    } catch (error) {
        next(error)
    }
}

export const applyDiscount = async (req: Request<{}, unknown, DiscountBody>, res: Response, next: NextFunction) => {
    try {
        send(res, await cartServiceUser.applyDiscount(getUser(req)._id, req.body.code))
    } catch (error) {
        next(error)
    }
}

export const syncCart = async (req: Request<{}, unknown, SyncCartBody>, res: Response, next: NextFunction) => {
    try {
        const userId = getUser(req)._id
        const { items } = req.body
        const cart = await cartServiceUser.sync(userId, items)
        send(res, cart)
    } catch (error) {
        next(error)
    }
}

export const getAdminCarts = async (req: Request<{}, unknown, unknown, AdminListQuery>, res: Response, next: NextFunction) => {
    try {
        const { data, pagination } = await cartServiceAdmin.listAdmin(req.query)
        sendList(res, data, pagination)
    } catch (error) {
        next(error)
    }
}

export const removeCart = async (req: Request<IdParams>, res: Response, next: NextFunction) => {
    try {
        await cartServiceAdmin.remove(req.params.id)
        sendMessage(res, "Cart deleted")
    } catch (error) {
        next(error)
    }
}
