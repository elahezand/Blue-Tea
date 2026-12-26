"use client"

import { useEffect, useId, useRef, useState } from "react"
import Image from "next/image"
import Link from "next/link"
import { MdAdd, MdClose, MdOutlineCancel, MdOutlineShoppingCart, MdRemove } from "react-icons/md"
import { useAuth } from "@/hooks/useAuth"
import { useGuestCartPricing } from "@/hooks/useGuestCartPricing"
import { useAddToCart, useGetMyCart, useRemoveFromCart } from "@/services/cart.service"
import type { CartItem, GuestCartItem } from "@/types/cart"
import type { Product } from "@/types/product"
import { removeFromGuestCart, setGuestCartQuantity, useGuestCartItems } from "@/utils/guestCart"
import { firstImage, formatGrams, formatPrice, packPrice } from "@/utils/helper"

function CartRow({
    name, grams, quantity, subtotal, img, href, onDecrease, onIncrease, onRemove, busy,
}: {
    name: string
    grams: number
    quantity: number
    subtotal?: number
    img?: string
    href?: string
    onDecrease?: () => void
    onIncrease?: () => void
    onRemove?: () => void
    busy?: boolean
}) {
    return (
        <li className={`flex items-start gap-3 py-3 ${busy ? "opacity-60" : ""}`}>
            {img ? <Image width={48} height={48} src={img} className="no-tint size-12 shrink-0 rounded-lg object-cover" alt="" /> : <span className="size-12 shrink-0 rounded-lg bg-soft" />}
            <div className="min-w-0 flex-1">
                {href ? <Link href={href} className="m-0 block break-words font-medium text-fg hover:text-link">{name}</Link> : <p className="m-0 break-words font-medium">{name}</p>}
                <p className="m-0 text-sm text-muted">{formatGrams(grams)}</p>
                {(onDecrease || onIncrease) && (
                    <div className="mt-2 flex items-center rounded-full border border-solid border-line w-fit">
                        <button type="button" aria-label={`Decrease ${name}`} onClick={onDecrease} disabled={busy || quantity <= 1}
                            className="flex size-8 cursor-pointer items-center justify-center rounded-full border-none bg-transparent text-fg hover:bg-soft disabled:cursor-not-allowed disabled:opacity-40"><MdRemove /></button>
                        <span className="w-7 text-center text-sm font-medium" aria-live="polite">{quantity}</span>
                        <button type="button" aria-label={`Increase ${name}`} onClick={onIncrease} disabled={busy}
                            className="flex size-8 cursor-pointer items-center justify-center rounded-full border-none bg-transparent text-fg hover:bg-soft disabled:cursor-wait"><MdAdd /></button>
                    </div>
                )}
            </div>
            <div className="flex shrink-0 flex-col items-end gap-2">
                {subtotal !== undefined && <span className="text-sm tabular-nums">{formatPrice(subtotal)}</span>}
                {onRemove && (
                    <button type="button" aria-label={`Remove ${name}`} onClick={onRemove} disabled={busy}
                        className="cursor-pointer border-none bg-transparent p-1 text-lg text-muted hover:text-berry disabled:cursor-wait"><MdOutlineCancel /></button>
                )}
            </div>
        </li>
    )
}

function GuestRow({ item, product, isLoading }: { item: GuestCartItem; product?: Product; isLoading: boolean }) {
    const name = product?.name ?? (isLoading ? "Loading product…" : "Product unavailable")
    return <CartRow name={name} grams={item.grams} quantity={item.quantity}
        img={firstImage(product?.img)} href={product ? `/products/${product._id}` : undefined}
        subtotal={product ? packPrice(product.price, item.grams) * item.quantity : undefined}
        onDecrease={() => setGuestCartQuantity(item.product, item.grams, item.quantity - 1)}
        onIncrease={() => setGuestCartQuantity(item.product, item.grams, item.quantity + 1)}
        onRemove={() => removeFromGuestCart(item.product, item.grams)} />
}

function LoggedInRow({ item }: { item: CartItem }) {
    const { mutate: addItem, isPending: changing, variables } = useAddToCart({ notify: false })
    const { mutate: removeItem, isPending: removing, variables: removingId } = useRemoveFromCart()
    const busy = (changing && variables?.product === item.product._id && variables?.grams === item.grams) || (removing && removingId === item._id)
    return <CartRow name={item.product.name} grams={item.grams} quantity={item.quantity} subtotal={item.subtotal}
        img={firstImage(item.product.img)} href={`/products/${item.product._id}`} busy={busy}
        onDecrease={() => item.quantity > 1 && addItem({ product: item.product._id, grams: item.grams, quantity: -1 })}
        onIncrease={() => addItem({ product: item.product._id, grams: item.grams, quantity: 1 })}
        onRemove={() => removeItem(item._id)} />
}

export default function CartPreview({ onOpen }: { onOpen: () => void }) {
    const [open, setOpen] = useState(false)
    const panelId = useId()
    const drawer = useRef<HTMLDialogElement>(null)
    const { isLoggedIn } = useAuth()
    const { data: cart, isPending, isError, refetch } = useGetMyCart()
    const guestItems = useGuestCartItems()
    const { queries, totalLabel } = useGuestCartPricing(guestItems, open && !isLoggedIn)
    const count = isLoggedIn ? cart?.totalCount ?? 0 : guestItems.reduce((total, item) => total + item.quantity, 0)

    useEffect(() => {
        const dialog = drawer.current
        if (!dialog) return
        if (open && !dialog.open) dialog.showModal()
        else if (!open && dialog.open) dialog.close()
    }, [open])

    useEffect(() => {
        if (!open) return
        const previousOverflow = document.body.style.overflow
        document.body.style.overflow = "hidden"
        return () => { document.body.style.overflow = previousOverflow }
    }, [open])

    const items = isLoggedIn ? cart?.items ?? [] : guestItems
    return (
        <div>
            <button type="button" aria-label={count ? `Cart, ${count} items` : "Cart"}
                aria-haspopup="dialog" aria-expanded={open} aria-controls={panelId}
                onClick={() => {
                    if (!open) onOpen()
                    setOpen(!open)
                }}
                className="relative flex size-10 cursor-pointer items-center justify-center rounded-full text-cream-ink hover:bg-white/10">
                <MdOutlineShoppingCart size={22} aria-hidden />
                {count > 0 && (
                    <span aria-hidden className="absolute -top-1 -right-1 min-w-4.5 rounded-full bg-[var(--cream)] px-1 text-center text-[11px] leading-[18px] font-semibold text-[var(--navy)]">{count}</span>
                )}
            </button>
            <dialog ref={drawer} id={panelId} aria-labelledby={`${panelId}-title`}
                onClose={() => setOpen(false)}
                onClick={event => { if (event.target === event.currentTarget) setOpen(false) }}
                className="cart-drawer fixed inset-y-0 right-auto left-0 m-0 h-dvh max-h-none w-full max-w-sm border-0 bg-surface p-0 text-fg shadow-2xl backdrop:bg-black/50">
                <div className="flex h-full min-h-0 flex-col">
                    <div className="flex shrink-0 items-center justify-between gap-4 border-b border-line px-5 py-4">
                        <h2 id={`${panelId}-title`} className="m-0 text-xl">Your cart</h2>
                        <button type="button" aria-label="Close cart" onClick={() => setOpen(false)}
                            className="grid size-11 cursor-pointer place-items-center rounded-full hover:bg-soft">
                            <MdClose size={22} aria-hidden />
                        </button>
                    </div>
                    {open && (
                        <>
                            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5">
                                {isLoggedIn && isPending && <p role="status" className="my-4 text-sm text-muted">Loading your cart…</p>}
                                {isLoggedIn && isError && (
                                    <p role="alert" className="my-4 text-sm">Couldn&apos;t load your cart.{" "}
                                        <button type="button" className="cursor-pointer text-link underline" onClick={() => void refetch()}>Retry</button>
                                    </p>
                                )}
                                {items.length > 0 ? (
                                    <ul className="my-3 list-none divide-y divide-line p-0">
                                        {isLoggedIn
                                            ? cart?.items.map(item => <LoggedInRow key={item._id} item={item} />)
                                            : guestItems.map((item, index) => <GuestRow product={queries[index].data} isLoading={queries[index].isLoading} key={`${item.product}:${item.grams}:${index}`} item={item} />)}
                                    </ul>
                                ) : (!isLoggedIn || (!isPending && !isError)) && <p className="my-4 text-sm text-muted">Your cart is empty.</p>}
                            </div>
                            <div className="cafe-receipt mx-3 mb-3 shrink-0 px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
                                <p className="receipt-brand !text-lg">Blue Tea</p>
                                <p className="receipt-meta">Till receipt</p>
                                {isLoggedIn && cart && cart.items.length > 0 && (
                                    <p className="mt-0 mb-3 flex justify-between text-sm font-semibold">
                                        <span>Total</span><span>{formatPrice(cart.finalPrice ?? cart.totalPrice)}</span>
                                    </p>
                                )}
                                {!isLoggedIn && guestItems.length > 0 && (
                                    <>
                                        <p className="mt-0 mb-2 flex justify-between text-sm font-semibold">
                                            <span>Total</span><span role="status">{totalLabel}</span>
                                        </p>
                                        <p className="mt-0 mb-3 text-sm text-muted">Sign in when you are ready to place the order.</p>
                                    </>
                                )}
                                <Link href="/cart" onClick={() => setOpen(false)} className="btn btn-primary w-full">View cart</Link>
                            </div>
                        </>
                    )}
                </div>
            </dialog>
        </div>
    )
}
