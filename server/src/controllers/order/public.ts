import type { NextFunction, Request, Response } from "express"
import { CLIENT_URL } from "../../config/env.js"
import type { PaymentCallbackQuery } from "../../schemas/order.schema.js"
import { verify } from "../../services/order/public.js"

export const paymentCallback = async (req: Request<{}, any, any, PaymentCallbackQuery>, res: Response, next: NextFunction) => {
    try {
        const { authority, orderId, status } = req.query
        const order = await verify(authority, orderId)
        const redirect = new URL("/checkout/result", CLIENT_URL)
        const id = order?._id.toString() ?? orderId
        if (id) redirect.searchParams.set("orderId", id)
        if (order && status === "NOK") redirect.searchParams.set("returned", "canceled")
        res.redirect(redirect.toString())
    } catch (error) {
        next(error)
    }
}
