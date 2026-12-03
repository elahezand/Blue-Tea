import type { ClientSession, Types } from "mongoose"
import Discount from "../models/Discount.js"
import Product from "../models/Product.js"
import { productPackSizes } from "./productPackSizes.js"

export const cents = (value: number) => Math.round(value * 100)

export type CartLine = {
    _id: Types.ObjectId
    product: Types.ObjectId
    grams: number
    quantity: number
}

export type TotalsIssue = {
    code: "line_unavailable" | "invalid_quantity" | "discount_invalid"
    message: string
    productId?: string
}

export type CartTotals = {
    items: {
        cartItemId: Types.ObjectId
        productId: Types.ObjectId
        grams: number
        quantity: number
        price: number
        finalPrice: number
        productSnapshot: { name: string; img: string; slug: string }
    }[]
    subtotal: number
    discount: number
    couponId: Types.ObjectId | null
    shippingCents: number
    total: number
    issues: TotalsIssue[]
}

type Input = {
    items: CartLine[]
    discountCode?: string | null
    shippingCents: number
}

export async function calculateCartTotals(
    input: Input,
    options: { session?: ClientSession } = {},
): Promise<CartTotals> {
    const { items: lines, discountCode, shippingCents } = input
    const { session } = options
    const issues: TotalsIssue[] = []

    const products = await Product.find({ _id: { $in: lines.map(line => line.product) } })
        .session(session ?? null)
        .lean()

    const items: CartTotals["items"] = []
    let subtotal = 0

    for (const line of lines) {
        const productId = String(line.product)
        const product = products.find(p => p._id.equals(line.product))

        if (!product?.isAvailable || !productPackSizes(product.variants).includes(line.grams)) {
            issues.push({ code: "line_unavailable", message: "This product or pack size is no longer available", productId })
            continue
        }
        if (!Number.isSafeInteger(line.quantity) || line.quantity <= 0) {
            issues.push({ code: "invalid_quantity", message: "Invalid cart quantity", productId })
            continue
        }

        const unitCents = Math.round(product.price * line.grams)
        const lineCents = unitCents * line.quantity
        subtotal += lineCents

        items.push({
            cartItemId: line._id,
            productId: product._id,
            grams: line.grams,
            quantity: line.quantity,
            price: unitCents / 100,
            finalPrice: lineCents / 100,
            productSnapshot: { name: product.name, img: product.img, slug: product.slug },
        })
    }

    let discount = 0
    let couponId: Types.ObjectId | null = null

    if (discountCode) {
        const coupon = await Discount.findOne({ code: discountCode, active: true })
            .session(session ?? null)
            .lean()

        const valid =
            coupon &&
            !(coupon.expiresAt && coupon.expiresAt <= new Date()) &&
            !(coupon.usageLimit != null && coupon.usedCount >= coupon.usageLimit) &&
            subtotal >= cents(coupon.minimumSubtotal ?? 0)

        if (!coupon || !valid) {
            issues.push({ code: "discount_invalid", message: "The discount code is invalid or no longer applies to this cart" })
        } else {
            couponId = coupon._id
            const raw = coupon.kind === "percent"
                ? Math.round(subtotal * coupon.value / 100)
                : cents(coupon.value)
            discount = Math.min(subtotal, raw)
        }
    }

    const safeShipping = Number.isSafeInteger(shippingCents) && shippingCents >= 0 ? shippingCents : 0
    const total = subtotal - discount + (items.length ? safeShipping : 0)

    return {
        items,
        subtotal: subtotal / 100,
        discount: discount / 100,
        couponId,
        shippingCents: safeShipping,
        total: total / 100,
        issues,
    }
}
