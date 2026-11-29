import type { Metadata } from "next"
import CartItems from "@/components/template/cart/cartItems"
import { PageHeader } from "@/components/modules/motion"

export const metadata: Metadata = { title: "Checkout", robots: { index: false, follow: false } }

export default function CheckoutPage() {
    return (
        <div className="pb-16">
            <PageHeader crumbs={["Cart", "Checkout"]} title="Checkout" />
            <div className="mt-8"><CartItems checkout /></div>
        </div>
    )
}
