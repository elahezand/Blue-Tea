"use client"
import Image from "next/image"
import Link from "next/link"
import { MdAdd, MdArrowBack, MdOutlineCancel, MdOutlineShoppingCart, MdRemove } from "react-icons/md"
import EmptyState from "@/components/modules/emptyState"
import { useGuestCartPricing } from "@/hooks/useGuestCartPricing"
import type { GuestCartItem } from "@/types/cart"
import type { Product } from "@/types/product"
import { clearGuestCart, removeFromGuestCart, setGuestCartQuantity, useGuestCartItems } from "@/utils/guestCart"
import { firstImage, formatGrams, formatPrice, packPrice } from "@/utils/helper"

function GuestCartRow({ item, product, isLoading }: { item: GuestCartItem; product?: Product; isLoading: boolean }) {
    const unitPrice = product ? packPrice(product.price, item.grams) : 0
    const cover = firstImage(product?.img)

    return (
        <li className="flex flex-wrap items-center gap-x-4 gap-y-3 p-3 sm:flex-nowrap">
            {cover ? <Image width={64} height={64} src={cover} className="no-tint size-16 rounded-xl object-cover" alt={product?.name || ""} /> : <span className="size-16 rounded-xl bg-soft" />}
            <div className="min-w-0 grow">
                {product ? (
                    <Link href={`/products/${product._id}`} className="mb-0.5 block truncate text-base font-medium text-fg hover:text-link">{product.name}</Link>
                ) : (
                    <p className="mb-0.5 text-base font-medium text-fg">{isLoading ? "Loading product…" : "Product unavailable"}</p>
                )}
                <span className="text-sm text-muted">{formatGrams(item.grams)}{product ? ` · ${formatPrice(unitPrice)} per pack` : ""}</span>
            </div>
            <div className="flex w-full items-center justify-between gap-3 sm:w-auto sm:justify-start">
                <div className="flex items-center rounded-full border border-solid border-line">
                    <button type="button" aria-label="Decrease quantity" onClick={() => setGuestCartQuantity(item.product, item.grams, item.quantity - 1)}
                        disabled={item.quantity <= 1}
                        className="flex size-9 cursor-pointer items-center justify-center rounded-full border-none bg-transparent text-lg text-fg hover:bg-soft disabled:cursor-not-allowed disabled:opacity-40"><MdRemove /></button>
                    <span className="w-8 text-center text-sm font-medium text-fg" aria-live="polite">{item.quantity}</span>
                    <button type="button" aria-label="Increase quantity" onClick={() => setGuestCartQuantity(item.product, item.grams, item.quantity + 1)}
                        className="flex size-9 cursor-pointer items-center justify-center rounded-full border-none bg-transparent text-lg text-fg hover:bg-soft"><MdAdd /></button>
                </div>
                <span className="w-16 text-end font-display text-lg font-semibold text-fg">{product ? formatPrice(unitPrice * item.quantity) : "—"}</span>
                <button type="button" aria-label={`Remove ${product?.name || "item"}`} onClick={() => removeFromGuestCart(item.product, item.grams)}
                    className="flex cursor-pointer border-none bg-transparent p-1 text-xl text-muted transition-colors hover:text-berry"><MdOutlineCancel /></button>
            </div>
        </li>
    )
}

export default function GuestCartItems() {
    const items = useGuestCartItems()
    const count = items.reduce((total, item) => total + item.quantity, 0)
    const { queries, totalLabel } = useGuestCartPricing(items)

    if (!items.length) {
        return (
            <div className="container">
                <EmptyState icon={<MdOutlineShoppingCart />} title="Your cart is empty"
                    text="Add a tea, a brewer or a cup and it will show up here."
                    href="/products" action="Browse the store" />
            </div>
        )
    }

    return (
        <div className="container pt-3">
            <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_20.5rem]">
                <div className="cafe-receipt min-w-0">
                    <p className="receipt-brand">Blue Tea</p>
                    <p className="receipt-meta">Take-home order</p>
                    <ul className="m-0 list-none divide-y divide-line p-0">
                        {items.map((item, index) => <GuestCartRow product={queries[index].data} isLoading={queries[index].isLoading} key={`${item.product}:${item.grams}`} item={item} />)}
                    </ul>
                    <hr className="receipt-rule" />
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <Link href="/products" className="link-more inline-flex items-center gap-1.5"><MdArrowBack aria-hidden />Continue shopping</Link>
                        <p className="m-0 text-sm text-muted">{count} {count === 1 ? "item" : "items"}</p>
                        <button type="button" onClick={() => clearGuestCart()}
                            className="cursor-pointer border-none bg-transparent p-0 text-sm text-muted underline-offset-4 hover:text-berry hover:underline">
                            Empty cart
                        </button>
                    </div>
                </div>
                <div className="cafe-receipt cart-summary self-start lg:sticky lg:top-24">
                    <p className="receipt-brand">Blue Tea</p>
                    <p className="receipt-meta">Till receipt</p>
                    <p className="mb-2 flex justify-between gap-4 text-sm"><span>Items</span><span>{count}</span></p>
                    <hr className="receipt-rule" />
                    <p className="mb-4 flex justify-between gap-4 font-display text-2xl font-semibold"><span>Total</span><span><span role="status">{totalLabel}</span></span></p>
                    <p className="mb-4 text-sm text-muted">Sign in to place your order. Your cart stays saved on this device.</p>
                    <Link href="/login-register?next=/checkout" className="btn btn-primary w-full">Sign in to order</Link>
                    <p className="mt-4 mb-0 text-center text-xs tracking-[0.16em] uppercase text-muted">Thank you · see you soon</p>
                </div>
            </div>
        </div>
    )
}
