import { randomUUID } from "node:crypto"
import type { NextFunction, Request, RequestHandler, Response } from "express"
import { CLIENT_URL } from "../../config/env.js"
import type { PaymentCallbackQuery } from "../../schemas/order.schema.js"
import { verify } from "../../services/order/public.js"

export const tracePaymentCallback: RequestHandler = (_req, res, next) => {
    const requestId = randomUUID()
    res.set({ "Cache-Control": "no-store", "X-Payment-Callback-Id": requestId })
    console.info("Payment callback received", requestId)
    res.once("finish", () => console.info("Payment callback finished", requestId, res.statusCode))
    next()
}

export const paymentCallback = async (req: Request<{}, any, any, PaymentCallbackQuery>, res: Response, next: NextFunction) => {
    const { authority, orderId, status } = req.query
    let redirect: URL
    try {
        redirect = new URL("/checkout/result", CLIENT_URL.trim())
    } catch (error) {
        console.error("Payment callback: invalid CLIENT_URL", res.getHeader("X-Payment-Callback-Id"))
        return next(error)
    }
    if (orderId) redirect.searchParams.set("orderId", orderId)

    try {
        const order = await verify(authority, orderId)
        if (order) redirect.searchParams.set("orderId", String(order._id))
        if (order && status === "NOK") redirect.searchParams.set("returned", "canceled")
    } catch (error) {
        console.error("Payment callback: verification failed", res.getHeader("X-Payment-Callback-Id"), orderId, error instanceof Error ? error.name : "Unknown error")
        if (!orderId) return next(error)
    }

    res.redirect(redirect.toString())
}
