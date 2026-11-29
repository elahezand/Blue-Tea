import { z } from "zod"
import { dateOnly, objectId, optional, phoneSchema } from "./common.schema.js"

export const shippingAddressSchema = z.object({
    fullName: z.string().trim().min(2, "Full name is required").max(60),
    phone: phoneSchema,
    address: z.string().trim().min(5, "Address is required").max(300),
    city: z.string().trim().min(2, "City is required").max(60),
    postalCode: optional(z.string().trim().regex(/^[A-Za-z0-9][A-Za-z0-9 -]{1,9}$/, "Enter a valid postal code")),
})

export const createOrderSchema = z.object({
    paymentMethod: z.literal("online"),
    useWallet: z.boolean().optional(),
    expectedWalletCents: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER).optional(),
    shippingAddress: shippingAddressSchema,
    idempotencyKey: z.string().trim().min(8).max(100),
    expectedTotal: z.number().finite().nonnegative(),
    cartId: objectId("cart"),
    cartRevision: z.number().int().nonnegative(),
})

export const cancelOrderSchema = z.object({
    reason: optional(z.string().trim().min(3, "Reason must be at least 3 characters").max(300)),
})

export const cancelItemSchema = z.object({
    item: objectId("item"),
    reason: optional(z.string().trim().min(3, "Reason must be at least 3 characters").max(300)),
})

const deliveryDate = dateOnly.refine(value => {
    const date = new Date(value + "T00:00:00Z")
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}, "Enter a real delivery date")

export const shipOrderSchema = z.object({
    trackingCode: optional(z.string().trim().max(60)),
    expectedDeliveryAt: optional(deliveryDate),
})

export const deliveryEstimateSchema = z.object({ expectedDeliveryAt: deliveryDate })

export const paymentCallbackQuery = z
    .object({
        orderId: objectId("order").optional(),
        Authority: z.string().trim().min(1).max(200),
        Status: z.enum(["OK", "NOK"]),
    })
    .transform(({ orderId, Authority, Status }) => ({ orderId, authority: Authority, status: Status }))

export type CreateOrderBody = z.infer<typeof createOrderSchema>
export type CancelOrderBody = z.infer<typeof cancelOrderSchema>
export type CancelItemBody = z.infer<typeof cancelItemSchema>
export type ShipOrderBody = z.infer<typeof shipOrderSchema>
export type PaymentCallbackQuery = z.infer<typeof paymentCallbackQuery>
