"use client"
import Link from "next/link"
import Image from "next/image"
import { MdFavorite, MdFavoriteBorder } from "react-icons/md"
import { useAddItem } from "@/services/cart.service"
import { useToggleFavorite } from "@/services/wishlist.service"
import { defaultGrams, firstImage, formatGrams, formatPrice, packPrice } from "@/utils/helper"
import { packKindFromProduct } from "@/utils/cafeMoments"
import type { ID } from "@/types/api"

interface ProductProps {
    id: ID
    name: string
    img: string
    shortDescription?: string
    score?: number
    ratingCount?: number
    price: number
    variants?: string | string[]
    tags?: string[]
    saved?: boolean
}

export default function Product({ name, img, shortDescription, score, ratingCount = 0, price, id, variants, tags = [], saved = false }: ProductProps) {
    const cover = firstImage(img)
    const grams = defaultGrams(variants)
    const pack = packKindFromProduct(name, tags)
    const kicker = pack === "coffee" ? "Coffee · by weight" : pack === "snack" ? "Snack · by weight" : "Tea · by weight"

    const { addItem, isPending: adding } = useAddItem()
    const { toggleFavorite, isPending: saving } = useToggleFavorite()

    return (
        <div className="product-card tea-tin group flex h-full w-full min-w-0 flex-col bg-transparent p-0 transition-shadow duration-300">
            <span className="tin-lid" aria-hidden />
            <div className="tin-glass flex min-h-0 flex-1 flex-col">
                <Link href={`/products/${id}`} className="photo block aspect-square overflow-hidden" aria-label={name}>
                    <Image width={320} height={320} src={cover} alt={name || ""}
                        className="no-tint h-full w-full object-cover transition duration-500 motion-safe:group-hover:scale-105" />
                </Link>
                <div className="tin-label text-fg">
                    <p className="tin-kicker"><span className="sm:hidden">By weight</span><span className="hidden sm:inline">{kicker}</span></p>
                    <h3 className="mb-1 line-clamp-2 min-h-10 font-display text-sm leading-5 font-medium sm:text-base">{name}</h3>
                    {shortDescription && <p className="mb-2 hidden line-clamp-2 text-sm leading-5 text-muted sm:block">{shortDescription}</p>}
                    <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-sm">
                        <span className="price-tag whitespace-nowrap">
                            <span className="font-display text-sm font-semibold sm:text-base">{formatPrice(packPrice(price, grams))}</span>
                            <span className="text-xs text-muted"> / {formatGrams(grams)}</span>
                        </span>
                        {grams !== 100 && <span className="text-xs font-medium text-muted">{formatPrice(price)} / 100 g</span>}
                        {ratingCount > 0 && score ? <span className="text-muted" aria-label={`Rated ${score} out of 5 from ${ratingCount} reviews`}><span className="text-[var(--lamp)]">★</span> {score}</span> : null}
                    </div>
                </div>
                <div className="mt-auto flex gap-1.5 pt-3 sm:gap-2">
                    <button type="button" disabled={adding} onClick={() => addItem({ product: id, grams, quantity: 1 }, name, tags)} aria-label={`Add ${formatGrams(grams)} of ${name} to cart`}
                        className="btn btn-primary min-h-11 min-w-0 flex-1 !px-1.5 !text-xs disabled:cursor-wait sm:!text-sm">
                        Add {formatGrams(grams)}
                    </button>
                    <button type="button" disabled={saving} onClick={() => toggleFavorite(id)} aria-pressed={saved}
                        aria-label={saved ? `Remove ${name} from favorites` : `Add ${name} to favorites`}
                        className={`btn btn-outline btn-icon shrink-0 disabled:cursor-wait ${saved ? "!border-berry/50 !bg-berry/10 !text-berry" : ""}`}>
                        {saved ? <MdFavorite aria-hidden className="text-lg" /> : <MdFavoriteBorder aria-hidden className="text-lg" />}
                    </button>
                </div>
            </div>
        </div>
    )
}
