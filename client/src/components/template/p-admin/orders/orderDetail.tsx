"use client"
import Link from "next/link"
import swal from "@/components/modules/swal"
import Badge from "@/components/modules/badge"
import Loader from "@/components/feedback/loader"
import OrderTimeline from "@/components/modules/order/orderTimeline"
import { actDanger, actPrimary } from "@/components/modules/p-admin/cells"
import { useCancelOrder, useCheckOrderRefund, useGetAdminOrder, useShipOrder, useUpdateDeliveryEstimate } from "@/services/order.service"
import { formatPrice } from "@/utils/helper"
import type { ID } from "@/types/api"

export default function OrderDetail({ id }: { id: ID }) {
    const { data: order, isLoading, isError } = useGetAdminOrder(id)
    const { mutate: ship, isPending: shipping } = useShipOrder()
    const { mutate: cancel, isPending: canceling } = useCancelOrder()
    const { mutate: estimate, isPending: estimating } = useUpdateDeliveryEstimate(id)
    const { mutate: checkRefund, isPending: checkingRefund } = useCheckOrderRefund(id)

    if (isLoading) return <Loader inline label="Loading the order" />
    if (isError || !order) return <p className="rounded-2xl bg-soft/70 px-5 py-10 text-center text-muted">This order was not found.</p>

    const open = !order.canceledAt && !order.deliveredAt
    const canShip = open && !order.shippedAt && order.isPaid && ["paid", "processing"].includes(order.status ?? "")
    const canEstimate = open && order.isPaid && ["paid", "processing", "shipped"].includes(order.status ?? "")
    const address = order.shippingAddress

    const confirmCancel = () => swal({ title: "Cancel this whole order?", icon: "warning", buttons: ["No", "Yes, cancel"] })
        .then((ok) => { if (ok) cancel({ id: order._id }) })

    return (
        <div className="flex flex-col gap-6">
            <Link href="/p-admin/orders" className="link-more">Back to orders</Link>
            <div className="admin-card flex flex-wrap items-start justify-between gap-4 p-5">
                <div>
                    <h2 className="m-0 mb-1 text-xl font-semibold text-[var(--head)]">Order #{String(order._id).slice(-6).toUpperCase()}</h2>
                    <p className="m-0 text-sm text-muted">{order.user?.name || "Unknown"}{order.user?.email ? ` · ${order.user.email}` : ""}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <Badge value={order.status} />
                    <Badge value={order.paymentStatus} />
                    {order.gatewayState === "unknown" && <Badge value="Gateway review required" />}
                    {order.refundStatus === "required" && <button type="button" disabled={checkingRefund} onClick={() => checkRefund({})} className={actPrimary}>Check refund</button>}
                    {open && !order.shippedAt && !["starting", "unknown"].includes(order.gatewayState ?? "") && <button type="button" disabled={canceling} onClick={confirmCancel} className={actDanger}>Cancel order</button>}
                </div>
            </div>

            <div className="admin-card p-5">
                <OrderTimeline order={order} />
                {order.trackingCode && <p className="mt-3 text-sm text-fg">Tracking code <strong>{order.trackingCode}</strong></p>}
                {order.expectedDeliveryAt && <p className="text-sm text-muted">Estimated delivery {order.expectedDeliveryAt.slice(0, 10)}</p>}
                {order.payment?.refId && <p className="text-sm text-muted">Payment reference {order.payment.refId}</p>}
                {order.refundStatus === "required" && <p className="text-sm text-muted">Refund awaiting gateway confirmation.</p>}
                {canShip && <form className="mt-4 flex flex-wrap items-end gap-3" onSubmit={event => {
                    event.preventDefault()
                    const data = new FormData(event.currentTarget)
                    ship({ id, payload: { trackingCode: String(data.get("trackingCode") ?? "").trim() } })
                }}>
                    <label className="text-sm text-fg">Tracking code<input className="field" name="trackingCode" maxLength={60} required /></label>
                    <button disabled={shipping} className={actPrimary}>Mark as shipped</button>
                </form>}
                {canEstimate && <form className="mt-4 flex flex-wrap items-end gap-3" onSubmit={event => {
                    event.preventDefault()
                    const data = new FormData(event.currentTarget)
                    estimate({ payload: { expectedDeliveryAt: String(data.get("expectedDeliveryAt") ?? "") } })
                }}>
                    <label className="text-sm text-fg">Estimated delivery<input className="field" type="date" name="expectedDeliveryAt" defaultValue={order.expectedDeliveryAt?.slice(0, 10)} required /></label>
                    <button disabled={estimating} className={actPrimary}>Save estimate</button>
                </form>}
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
                <div className="admin-card p-5">
                    <h3 className="mb-3 text-lg font-semibold text-[var(--head)]">Items</h3>
                    <ul className="m-0 list-none divide-y divide-[var(--line)] p-0">
                        {order.items.map((item, i) => (
                            <li key={item._id || i} className={`flex items-center justify-between gap-3 py-3 ${item.isCanceled ? "opacity-50" : ""}`}>
                                <span className="min-w-0">
                                    <span className={`block truncate font-medium text-fg ${item.isCanceled ? "line-through" : ""}`}>{item.title || "Item"}</span>
                                    <span className="text-xs text-muted">{item.quantity} × {formatPrice(item.price)}</span>
                                </span>
                                {item.isCanceled && <Badge value="Canceled" />}
                            </li>
                        ))}
                    </ul>
                    <p className="m-0 mt-3 flex justify-between border-t border-line pt-3 font-medium text-fg"><span>Total</span><span>{formatPrice(order.totalPrice)}</span></p>
                </div>
                <div className="admin-card p-5">
                    <h3 className="mb-3 text-lg font-semibold text-[var(--head)]">Delivery</h3>
                    {address ? (
                        <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
                            <dt className="text-muted">Name</dt><dd className="m-0 text-fg">{address.fullName}</dd>
                            <dt className="text-muted">Phone</dt><dd className="m-0 text-fg">{address.phone}</dd>
                            <dt className="text-muted">City</dt><dd className="m-0 text-fg">{address.city}</dd>
                            <dt className="text-muted">Address</dt><dd className="m-0 text-fg">{address.address}</dd>
                            <dt className="text-muted">Postal code</dt><dd className="m-0 text-fg">{address.postalCode || "-"}</dd>
                            <dt className="text-muted">Payment</dt><dd className="m-0 capitalize text-fg">{order.paymentMethod}</dd>
                        </dl>
                    ) : <p className="m-0 text-sm text-muted">No address.</p>}
                </div>
            </div>
        </div>
    )
}
