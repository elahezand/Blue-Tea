"use client"
import { useEffect } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { useQueryClient } from "@tanstack/react-query"
import { MdCheckCircleOutline, MdErrorOutline, MdHourglassEmpty } from "react-icons/md"
import Loader from "@/components/feedback/loader"
import OrderTimeline from "@/components/modules/order/orderTimeline"
import { CART_KEY } from "@/services/cart.service"
import { useGetMyOrder } from "@/services/order.service"
import { formatPrice } from "@/utils/helper"
import { ROUTES } from "@/utils/constant"

export default function PaymentResult() {
    const searchParams = useSearchParams()
    const orderId = searchParams.get("orderId")
    const returnedWithoutPayment = searchParams.get("returned") === "canceled"
    const queryClient = useQueryClient()
    const { data: order, isLoading, isFetching, refetch } = useGetMyOrder(orderId, true)

    const canceled = order?.status === "canceled"
    const failed = order?.paymentStatus === "failed" || canceled
    const done = !!order && !failed && order.isPaid
    const waiting = !!order && !failed && !done

    useEffect(() => {
        if (done) {
            queryClient.invalidateQueries({ queryKey: CART_KEY })
            queryClient.invalidateQueries({ queryKey: ["orders"] })
        }
    }, [done, queryClient])

    if (!orderId) {
        return (
            <div className="rounded-3xl border-2 border-dashed border-line bg-surface p-8 text-center">
                <p className="m-0 text-muted">There is no order to show here.</p>
                <Link href={ROUTES.CART} className="link-more mt-4 inline-block">Back to your cart</Link>
            </div>
        )
    }

    if (isLoading) return <Loader inline label="Checking your payment" />

    if (!order || failed) {
        return (
            <div className="rounded-3xl border-2 border-dashed border-berry/40 bg-berry/[0.05] p-8 text-center">
                <MdErrorOutline aria-hidden className="mx-auto mb-3 text-5xl text-berry" />
                <h2 className="mb-2 text-2xl text-fg">{canceled ? "Order canceled" : failed ? "The payment did not go through" : "We couldn't load this order"}</h2>
                {order?.refundStatus === "required" && <p className="mx-auto mb-6 text-muted">The online refund is awaiting confirmation.</p>}
                {!!order?.walletRefunded && <p className="mx-auto mb-6 text-muted">{formatPrice(order.walletRefunded)} was returned to your wallet.</p>}
                {order?.refundStatus === "refunded" && !order.walletRefunded && <p className="mx-auto mb-6 text-muted">Your refund was confirmed.</p>}
                <div className="flex flex-wrap justify-center gap-3">
                    {!order && <button type="button" className="btn btn-outline" disabled={isFetching} onClick={() => void refetch()}>Check again</button>}
                    <Link href={order ? `/account/orders/${order._id}` : "/account/orders"} className="classic">View orders</Link>
                    <Link href="/account/tickets/new" className="btn-ghost">Ask for help</Link>
                </div>
            </div>
        )
    }

    return (
        <div className="flex flex-col gap-6">
            <div className={`rounded-3xl border-2 border-dashed p-8 text-center ${done ? "border-[var(--green)]/50 bg-[var(--green)]/[0.06]" : "border-line bg-surface"}`}>
                {done
                    ? <MdCheckCircleOutline aria-hidden className="mx-auto mb-3 text-5xl text-[var(--green)]" />
                    : <MdHourglassEmpty aria-hidden className="mx-auto mb-3 text-5xl text-muted" />}
                <h2 className="mb-2 text-2xl text-fg">{done ? (order.totalPrice === 0 ? "Order confirmed" : "Payment confirmed") : returnedWithoutPayment ? "You left the payment page" : order.paymentUrl ? "Awaiting payment" : "Awaiting payment confirmation"}</h2>
                <p className="mx-auto mb-1 max-w-md text-muted">
                    Order #{String(order._id).slice(-6).toUpperCase()} · {formatPrice(order.totalPrice)}
                </p>
                {!!order.pricing?.walletUsed && <p className="mx-auto max-w-md text-sm text-muted">
                    Wallet {formatPrice(order.pricing.walletUsed)} · {done ? "Paid online" : "Due online"} {formatPrice(order.totalPrice - order.pricing.walletUsed)}
                </p>}
                {waiting && <p className="mx-auto max-w-md text-sm text-muted">{order.paymentUrl ? "You can continue with the same payment link." : "Check your order page for the latest payment status."}</p>}
                <div className="mt-6 flex flex-wrap justify-center gap-3">
                    <Link href={`/account/orders/${order._id}`} className="classic">See your order</Link>
                    {order.paymentUrl && <a href={order.paymentUrl} className="btn btn-outline">Continue payment</a>}
                    <Link href="/products" className="btn-ghost">Keep shopping</Link>
                </div>
            </div>
            <div className="rounded-3xl border border-solid border-line bg-surface p-5">
                <OrderTimeline order={order} />
            </div>
        </div>
    )
}
