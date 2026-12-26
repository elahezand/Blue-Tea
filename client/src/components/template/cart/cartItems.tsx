"use client"
import { useRef, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { MdOutlineCancel, MdOutlineShoppingCart, MdAdd, MdRemove, MdArrowBack } from "react-icons/md"
import EmptyState from "@/components/modules/emptyState"
import Loader from "@/components/feedback/loader"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { checkoutSchema, type CheckoutInput } from "@/validators/order"
import { useAddToCart, useApplyDiscount, useClearCart, useGetMyCart, useRemoveFromCart } from "@/services/cart.service"
import { useCreateOrder, useGetMyWallet } from "@/services/order.service"
import { useAuth } from "@/hooks/useAuth"
import GuestCartItems from "@/components/template/cart/guestCartItems"
import { ROUTES } from "@/utils/constant"
import { formatGrams, formatPrice } from "@/utils/helper"
import type { CartItem } from "@/types/cart"

export default function CartItems({ checkout = false }: { checkout?: boolean }) {
    const { isLoggedIn } = useAuth()
    const { data: cart, isLoading, refetch } = useGetMyCart()
    const items = cart?.items ?? []

    const { mutate: addItem, isPending: changing, variables: changingVars } = useAddToCart({ notify: false })
    const { mutate: removeItem, isPending: removing, variables: removingId } = useRemoveFromCart()
    const { mutate: clearCart, isPending: clearing } = useClearCart()

    const [code, setCode] = useState("")
    const [useWallet, setUseWallet] = useState(false)
    const { data: wallet, refetch: refetchWallet } = useGetMyWallet(checkout)
    const checkoutAttempt = useRef<{ signature: string; key: string } | null>(null)
    const { mutate: applyDiscount, isPending: applying } = useApplyDiscount(() => setCode(""))

    const isBusy = (item: CartItem) => ordering || clearing ||
        (changing && changingVars?.product === item.product._id && changingVars?.grams === item.grams) ||
        (removing && removingId === item._id)

    const changeQuantity = (item: CartItem, by: 1 | -1) => {
        if (item.quantity + by < 1) return
        addItem({ product: item.product._id, grams: item.grams, quantity: by })
    }

    const totalShown = formatPrice(cart?.totalPrice ?? 0)
    const discount = cart?.discount ?? 0
    const expectedTotal = cart?.finalPrice ?? (cart?.totalPrice ?? 0) - discount
    const payShown = formatPrice(expectedTotal)
    const walletCents = Math.min(wallet?.balanceCents ?? 0, Math.round(expectedTotal * 100))
    const walletUsed = useWallet && walletCents > 0
    const onlineCents = Math.round(expectedTotal * 100) - (walletUsed ? walletCents : 0)
    const totalCount = cart?.totalCount ?? 0

    const router = useRouter()
    const { mutate: createOrder, isPending: ordering } = useCreateOrder((order) => router.push(`${ROUTES.PAYMENT_RESULT}?orderId=${order._id}`))

    const { register, handleSubmit, setError, formState: { errors } } = useForm<CheckoutInput>({
        resolver: zodResolver(checkoutSchema),
        defaultValues: { fullName: "", phone: "", address: "", city: "", postalCode: "" },
    })

    const submitOrder = (shippingAddress: CheckoutInput) => {
        if (!cart?.cartId || ordering || applying || changing || removing || clearing) return
        const { cartId, cartRevision = 0 } = cart
        const expectedWalletCents = walletUsed ? walletCents : undefined
        const signature = JSON.stringify({ shippingAddress, expectedTotal, cartId, cartRevision, expectedWalletCents })
        if (checkoutAttempt.current?.signature !== signature) {
            checkoutAttempt.current = { signature, key: crypto.randomUUID() }
        }

        createOrder({
            paymentMethod: "online",
            useWallet: walletUsed, expectedWalletCents,
            shippingAddress: { ...shippingAddress, postalCode: shippingAddress.postalCode || undefined },
            expectedTotal, cartId, cartRevision, idempotencyKey: checkoutAttempt.current.key,
        }, {
            onError: (error) => {
                for (const [field, message] of Object.entries(error.errors ?? {})) {
                    const name = field.replace(/^shippingAddress\./, "")
                    if (name in labels) setError(name as keyof CheckoutInput, { type: "server", message })
                }
                if (error.status === 409 || error.status === 422) {
                    void refetch()
                    if (checkout) void refetchWallet()
                }
            },
        })
    }

    const labels: Record<keyof CheckoutInput, string> = { fullName: "Full name", phone: "Phone", address: "Address", city: "City", postalCode: "Postal code (optional)" }

    if (!isLoggedIn && !checkout) return <GuestCartItems />

    if (isLoading) return <Loader inline label="Loading your cart" />

    if (!items.length) {
        return (
            <div className="container">
                <EmptyState icon={<MdOutlineShoppingCart />} title="Your cart is empty"
                    text="Add a tea, a brewer or a cup and it will show up here."
                    href="/products" action="Browse the store" />
                {checkout && <Link href="/account/orders" className="link-more mx-auto mt-4 block w-fit">View your orders</Link>}
            </div>
        )
    }

    return (
        <div className="container pt-3">
            <div className={`grid items-start ${checkout ? "gap-8 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]" : "gap-8 lg:grid-cols-[minmax(0,1fr)_20.5rem]"}`}>
                <div className="min-w-0">
                <div className={checkout ? "" : "cafe-receipt"}>
                {!checkout && <>
                    <p className="receipt-brand">Blue Tea</p>
                    <p className="receipt-meta">Take-home order</p>
                </>}
                <ul className={`m-0 list-none divide-y divide-line p-0 ${checkout ? "rounded-[1.5rem] border border-solid border-line bg-surface p-2 ps-2" : ""}`}>
                    {items.map((item) => {
                        const busy = isBusy(item)
                        return (
                        <li key={item._id} aria-busy={busy} className={`flex flex-wrap items-center gap-x-4 gap-y-3 p-3 transition-opacity sm:flex-nowrap ${busy ? "opacity-60" : ""}`}>
                            {item.product.img && <Image width={64} height={64} src={item.product.img} className="no-tint size-16 rounded-xl object-cover" alt={item.product.name || ""} />}
                            <div className="min-w-0 grow">
                                <Link href={`/products/${item.product._id}`} className="mb-0.5 block truncate text-base font-medium text-fg hover:text-link">{item.product.name}</Link>
                                <span className="text-sm text-muted">{formatGrams(item.grams)} · {formatPrice(item.unitPrice)} per pack</span>
                            </div>
                            <div className="flex w-full items-center justify-between gap-3 sm:w-auto sm:justify-start">
                            <div className="flex items-center rounded-full border border-solid border-line">
                                <button type="button" aria-label="Decrease quantity" onClick={() => changeQuantity(item, -1)}
                                    disabled={busy || item.quantity <= 1}
                                    className="flex size-9 cursor-pointer items-center justify-center rounded-full border-none bg-transparent text-lg text-fg hover:bg-soft disabled:cursor-not-allowed disabled:opacity-40"><MdRemove /></button>
                                <span className="w-8 text-center text-sm font-medium text-fg" aria-live="polite">{item.quantity}</span>
                                <button type="button" aria-label="Increase quantity" onClick={() => changeQuantity(item, 1)}
                                    disabled={busy}
                                    className="flex size-9 cursor-pointer items-center justify-center rounded-full border-none bg-transparent text-lg text-fg hover:bg-soft disabled:cursor-not-allowed disabled:opacity-40"><MdAdd /></button>
                            </div>
                            <span className="w-16 text-end font-display text-lg font-semibold text-fg">{formatPrice(item.subtotal)}</span>
                            <button type="button" aria-label={`Remove ${item.product.name || "item"}`} onClick={() => removeItem(item._id)}
                                disabled={busy}
                                className="flex cursor-pointer border-none bg-transparent p-1 text-xl text-muted transition-colors hover:text-berry disabled:cursor-not-allowed"><MdOutlineCancel /></button>
                            </div>
                        </li>
                        )
                    })}
                </ul>

                {!checkout && <hr className="receipt-rule" />}
                <div className={`mt-4 flex flex-wrap items-center justify-between gap-3 ${checkout ? "rounded-2xl border border-dashed border-line bg-soft/60 px-5 py-4" : ""}`}>
                    <Link href="/products" className="link-more inline-flex items-center gap-1.5"><MdArrowBack aria-hidden />Continue shopping</Link>
                    <p className="m-0 text-sm text-muted">
                        {totalCount} {totalCount === 1 ? "item" : "items"}
                        <span className="ms-4">Subtotal <span className="font-semibold text-fg">{totalShown}</span></span>
                    </p>
                    <button type="button" onClick={() => clearCart()} disabled={clearing || ordering}
                        className="cursor-pointer border-none bg-transparent p-0 text-sm text-muted underline-offset-4 hover:text-berry hover:underline disabled:cursor-wait">
                        {clearing ? "Emptying..." : "Empty cart"}
                    </button>
                </div>

                <div className={`mt-4 px-0 py-4 ${checkout ? "rounded-2xl border border-solid border-line bg-surface px-5" : ""}`}>
                    {cart?.discountCode ? (
                        <div className="flex items-center justify-between gap-3">
                            <p className="m-0 text-sm text-muted">Code <span className="font-semibold text-fg">{cart.discountCode}</span> · {formatPrice(discount)} off</p>
                            <button type="button" disabled={applying || ordering} onClick={() => applyDiscount({ code: null })} className="btn btn-outline">Remove code</button>
                        </div>
                    ) : (
                        <div className="flex flex-wrap items-end gap-2">
                            <div className="min-w-40 flex-1">
                                <label htmlFor="discount-code" className="field-label !mb-1 text-xs">Discount code</label>
                                <input id="discount-code" value={code} onChange={(e) => setCode(e.target.value)} maxLength={30} autoComplete="off" disabled={ordering || applying}
                                    onKeyDown={(e) => { if (e.key === "Enter" && code.trim() && !ordering && !applying) applyDiscount({ code: code.trim() }) }}
                                    className="field field-sm !rounded-full !px-4 !py-2 uppercase" />
                            </div>
                            <button type="button" onClick={() => applyDiscount({ code: code.trim() })} disabled={!code.trim() || applying || ordering}
                                className="classic !px-5 !py-2 disabled:cursor-not-allowed disabled:opacity-60">
                                {applying ? "Checking..." : "Apply"}
                            </button>
                        </div>
                    )}
                </div>
                </div>
                </div>

                {checkout ? <form onSubmit={handleSubmit(submitOrder)} noValidate className="rounded-2xl border border-solid border-line bg-surface p-6 lg:sticky lg:top-24">
                    <h2 className="mb-4 text-xl text-fg">Delivery details</h2>
                    {(Object.keys(labels) as (keyof typeof labels)[]).map((field) => (
                        <div key={field} className="mb-3">
                            <label htmlFor={`ship-${field}`} className="field-label">{labels[field]}</label>
                            <input {...register(field)} id={`ship-${field}`} readOnly={ordering} aria-invalid={!!errors[field]} className="field" />
                            {errors[field] && <p className="auth-error" role="alert">{errors[field]?.message}</p>}
                        </div>
                    ))}
                    {expectedTotal > 0 && wallet && (
                        <label className="mb-4 flex items-center gap-3 text-sm text-fg">
                            <input type="checkbox" checked={walletUsed} disabled={ordering || walletCents === 0} onChange={event => setUseWallet(event.target.checked)} />
                            Use wallet · {formatPrice(wallet.balanceCents / 100)} available
                        </label>
                    )}
                    {onlineCents > 0 && <p className="mb-5 text-sm text-muted">Pay online with ZarinPal.</p>}
                    {discount > 0 && (
                        <div className="flex items-baseline justify-between border-t border-line pt-4 text-sm text-muted">
                            <span>Discount{cart?.discountCode ? ` (${cart.discountCode})` : ""}</span>
                            <span>−{formatPrice(discount)}</span>
                        </div>
                    )}
                    <div className={`mb-4 flex items-baseline justify-between pt-4 ${discount > 0 ? "" : "border-t border-line"}`}>
                        <span className="text-muted">Total</span>
                        <span className="font-display text-2xl font-semibold text-fg">{payShown}</span>
                    </div>
                    {!!cart?.shippingCost && <p className="text-sm text-muted">Includes {formatPrice(cart.shippingCost)} shipping.</p>}
                    {walletUsed && <p className="text-sm text-muted">Wallet {formatPrice(walletCents / 100)} · Due online {formatPrice(onlineCents / 100)}</p>}
                    <button type="submit" disabled={!cart?.cartId || ordering || applying || changing || removing || clearing} className="auth-btn disabled:cursor-wait disabled:opacity-60">
                        {ordering ? "Placing your order..." : onlineCents > 0 ? "Confirm & Pay" : walletUsed ? "Pay with wallet" : "Confirm order"}
                    </button>
                </form> : (
                    <div className="cafe-receipt cart-summary self-start lg:sticky lg:top-24">
                        <p className="receipt-brand">Blue Tea</p>
                        <p className="receipt-meta">Till receipt</p>
                        <p className="mb-2 flex justify-between gap-4 text-sm"><span>Items</span><span>{totalCount}</span></p>
                        <hr className="receipt-rule" />
                        <p className="mb-4 flex justify-between gap-4 font-display text-2xl font-semibold"><span>Total</span><span>{payShown}</span></p>
                        <Link href="/checkout" className="btn btn-primary w-full">Place order</Link>
                        <p className="mt-4 mb-0 text-center text-xs tracking-[0.16em] uppercase text-muted">Thank you · see you soon</p>
                    </div>
                )}
            </div>
        </div>
    )
}
