import { type ICartItem } from "../../models/Cart.js"
import { calculateCartTotals } from "../../utils/calculateCartTotals.js"

export type CartState = { items: ICartItem[]; discountCode: string | null }

export const quote = async ({ items, discountCode }: CartState) => {
    const totals = await calculateCartTotals({
        items,
        discountCode,
        shippingCents: Math.round(Number(process.env.ORDER_SHIPPING_USD ?? 0) * 100),
    })

    const discountIssue = totals.issues.find(i => i.code === "discount_invalid")?.message ?? null

    return {
        items: totals.items.map((item) => ({
            _id: item.cartItemId,
            product: { _id: item.productId, name: item.productSnapshot.name, img: item.productSnapshot.img },
            grams: item.grams,
            quantity: item.quantity,
            unitPrice: item.price,
            subtotal: item.finalPrice,
        })),

        totalCount: totals.items.reduce((sum, item) => sum + item.quantity, 0),
        totalPrice: totals.subtotal,
        discountCode,
        discount: totals.discount,
        discountIssue,
        shippingCost: totals.items.length ? totals.shippingCents / 100 : 0,
        finalPrice: totals.total,
        issues: totals.issues,
    }
}
