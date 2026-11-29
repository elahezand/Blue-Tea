import { z } from "zod"
import { phoneSchema } from "./auth"

export const checkoutSchema = z.object({
    fullName: z.string().trim().min(2, "Full name is required").max(60),
    phone: phoneSchema,
    address: z.string().trim().min(5, "Address is required").max(300),
    city: z.string().trim().min(2, "City is required").max(60),
    postalCode: z.string().trim().refine(value => value === "" || /^[A-Za-z0-9][A-Za-z0-9 -]{1,9}$/.test(value), "Enter a valid postal code"),
})

export type CheckoutInput = z.infer<typeof checkoutSchema>
