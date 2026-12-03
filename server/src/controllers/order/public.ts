import type { NextFunction, Request, Response } from "express"
import { CLIENT_URL } from "../../config/env.js"
import type { PaymentCallbackQuery } from "../../schemas/order.schema.js"
import { verify } from "../../services/order/public.js"

export const paymentCallback = async (req: Request<{}, any, any, PaymentCallbackQuery>, res: Response, next: NextFunction) => {
    const { authority, orderId, status } = req.query
    let redirect: URL
    try {
        redirect = new URL("/checkout/result", CLIENT_URL.trim())
    } catch (error) {
        console.error("Payment callback: invalid CLIENT_URL")
        return next(error)
    }
    if (orderId) redirect.searchParams.set("orderId", orderId)

    try {
        const order = await verify(authority, orderId)
        if (order) redirect.searchParams.set("orderId", String(order._id))
        if (order && status === "NOK") redirect.searchParams.set("returned", "canceled")
    } catch (error) {
        console.error("Payment callback: verification failed", orderId, error instanceof Error ? error.name : "Unknown error")
        if (!orderId) return next(error)
    }

    res.redirect(redirect.toString())
}
