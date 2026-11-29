import { z } from "zod"
import { ZARINPAL_MERCHANT_ID, ZARINPAL_SANDBOX } from "../../config/env.js"
import { AppError } from "../../utils/AppError.js"

const baseUrl = ZARINPAL_SANDBOX ? "https://sandbox.zarinpal.com" : "https://payment.zarinpal.com"

const authoritySchema = z.string().regex(/^[a-zA-Z0-9]{1,200}$/)

const responseSchema = z.object({
    data: z.object({
        code: z.number().int(),
        authority: authoritySchema.optional(),
        ref_id: z.union([z.number().int().safe().positive(), z.string().trim().min(1)]).nullish(),
        status: z.string().optional(),
    }),
})

export class GatewayRequestRejected extends AppError {}

async function postPayment(endpoint: "request" | "verify" | "inquiry", amountRials: number | null, fields: Record<string, string>) {
    if (!ZARINPAL_MERCHANT_ID) throw new AppError("Online payment is not configured", 503)
    if (amountRials !== null && (!Number.isSafeInteger(amountRials) || amountRials <= 0)) {
        throw new AppError("Payment amount must be a positive integer in rials", 422)
    }

    let payload: unknown
    let ok: boolean
    try {
        const response = await fetch(`${baseUrl}/pg/v4/payment/${endpoint}.json`, {
            method: "POST",
            headers: { "Content-Type": "application/json", Accept: "application/json" },
            body: JSON.stringify({ merchant_id: ZARINPAL_MERCHANT_ID, ...(amountRials === null ? {} : { amount: amountRials }), ...fields }),
            redirect: "error",
            signal: AbortSignal.timeout(10_000),
        })
        ok = response.ok
        payload = await response.json()
    } catch {
        throw new AppError("Could not get a response from ZarinPal", 502)
    }

    const result = responseSchema.safeParse(payload)
    const errors = z.object({ errors: z.object({ code: z.number().int().negative() }) }).safeParse(payload)
    if (endpoint === "request" && errors.success && [-9, -10, -11, -12, -15, -16, -30, -31, -32, -33, -34, -35, -36].includes(errors.data.errors.code)) {
        throw new GatewayRequestRejected("ZarinPal rejected the payment request", 502)
    }
    if (!result.success && endpoint !== "request" && errors.success) return { code: errors.data.errors.code, authority: undefined, ref_id: undefined, status: undefined }
    if (!result.success || !ok) throw new AppError("ZarinPal returned an unexpected payment response", 502)
    return result.data.data
}

export async function requestPayment({ amountRials, callbackUrl, description }: {
    amountRials: number
    callbackUrl: string
    description: string
}) {
    const { code, authority } = await postPayment("request", amountRials, { callback_url: callbackUrl, description })
    if (code !== 100 || !authority) throw new AppError("ZarinPal could not create the payment", 502)

    return { authority, paymentUrl: getPaymentUrl(authority) }
}

export function getPaymentUrl(authority: string) {
    if (!authoritySchema.safeParse(authority).success) throw new AppError("Invalid payment authority", 422)
    return `${baseUrl}/pg/StartPay/${authority}`
}

export async function verifyPayment({ amountRials, authority }: { amountRials: number; authority: string }) {
    if (!authoritySchema.safeParse(authority).success) throw new AppError("Invalid payment authority", 422)

    const { code, ref_id } = await postPayment("verify", amountRials, { authority })
    if (code === 100 && ref_id != null) return { status: "verified" as const, refId: String(ref_id) }
    if (code === 101) return { status: "already-verified" as const, refId: ref_id == null ? null : String(ref_id) }
    if (code === 100) throw new AppError("ZarinPal did not return a payment reference", 502)
    return { status: "rejected" as const, code }
}

export async function inquirePayment(authority: string) {
    if (!authoritySchema.safeParse(authority).success) throw new AppError("Invalid payment authority", 422)
    return postPayment("inquiry", null, { authority })
}
