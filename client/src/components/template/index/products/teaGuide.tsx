"use client"

import { useState } from "react"
import Link from "next/link"
import { MdArrowForward } from "react-icons/md"
import { motion, useReducedMotion } from "framer-motion"
import { SectionHeader } from "@/components/modules/motion"
import TeaPour from "./Teapot"
import type { Product } from "@/types/product"

const caffeineOptions = [
    { value: "any", label: "Any caffeine level" },
    { value: "caffeine-free", label: "Caffeine-free" },
    { value: "caffeinated", label: "Contains caffeine" },
] as const
type CaffeineFilter = (typeof caffeineOptions)[number]["value"]
const filterButton = (selected: boolean) =>
    `btn min-w-0 !whitespace-normal !px-1 text-center !text-xs !leading-tight sm:!px-3 sm:!text-sm ${selected ? "btn-primary" : "btn-outline !border-[var(--tea-guide-text)]/25 !text-[var(--tea-guide-text)]"}`

export interface TeaChoice {
    label: string
    teas: { product: Pick<Product, "_id" | "name">; note: string; caffeine: Exclude<CaffeineFilter, "any"> | "unknown" }[]
}

export default function TeaGuide({ choices }: { choices: TeaChoice[] }) {
    const [selected, setSelected] = useState<string | null>(null)
    const [caffeine, setCaffeine] = useState<CaffeineFilter>("any")
    const reduce = useReducedMotion()
    const active = choices.find((choice) => choice.label === selected) ?? choices[0]

    if (!active) return null
    const teas = active.teas.filter((tea) => caffeine === "any" || tea.caffeine === caffeine).slice(0, 2)

    return (
        <section
            aria-labelledby="home-tea-guide-title"
            className="tea-guide bg-[var(--tea-guide-bg)] !pt-6 !pb-6 text-[var(--tea-guide-text)] [&_h2]:text-[var(--tea-guide-title)] lg:!pt-7 lg:!pb-8"
        >
            <div className="container">
                <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:items-center lg:gap-12">
                    <div className="min-w-0">
                        <div className="mb-4 flex items-center gap-3">
                            <TeaPour/>
                            <SectionHeader
                                titleId="home-tea-guide-title"
                                script="For your next brew"
                                title="Find your kind of tea"
                                align="start"
                                className="m-0"
                                animated={false}
                            />
                        </div>

                        <fieldset className="m-0 min-w-0 border-0 p-0">
                            <legend className="mb-2 px-0 text-sm font-semibold text-[var(--tea-guide-text)]">Flavor</legend>
                            <div className="grid grid-cols-3 gap-2">
                                {choices.map(({ label }) => (
                                    <button
                                        key={label}
                                        type="button"
                                        aria-pressed={active.label === label}
                                        onClick={() => setSelected(label)}
                                        className={filterButton(active.label === label)}
                                    >
                                        {label}
                                    </button>
                                ))}
                            </div>
                        </fieldset>
                        <fieldset className="m-0 mt-4 min-w-0 border-0 p-0">
                            <legend className="mb-2 px-0 text-sm font-semibold text-[var(--tea-guide-text)]">Caffeine</legend>
                            <div className="grid grid-cols-3 gap-2">
                                {caffeineOptions.map(({ value, label }) => (
                                    <button key={value} type="button" aria-pressed={caffeine === value} onClick={() => setCaffeine(value)} className={filterButton(caffeine === value)}>
                                        {label}
                                    </button>
                                ))}
                            </div>
                        </fieldset>
                    </div>

                    <ul aria-live="polite" className="m-0 list-none divide-y divide-[var(--tea-guide-line)] rounded-2xl border border-[var(--tea-guide-line)] bg-[var(--tea-guide-card)] px-4 sm:px-5">
                        {!teas.length && <li className="py-4 text-sm text-[var(--tea-guide-muted)]">No in-stock teas match both filters. Try another flavor or caffeine level.</li>}
                        {teas.map(({ product, note }, index) => (
                            <motion.li
                                key={product._id}
                                initial={reduce ? false : { opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.35, delay: index * 0.06 }}
                                className="min-w-0"
                            >
                                <Link
                                    href={`/products/${product._id}`}
                                    className="group flex min-h-18 items-center justify-between gap-4 py-3.5"
                                >
                                    <div className="min-w-0">
                                        <h3 className="m-0 text-lg text-[var(--tea-guide-title)] transition-colors group-hover:text-[var(--tea-guide-accent)] sm:text-xl">
                                            {product.name}
                                        </h3>
                                        {note && <p className="m-0 mt-1 text-sm leading-relaxed text-[var(--tea-guide-muted)]">{note}</p>}
                                    </div>
                                    <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full border border-[var(--tea-guide-text)]/25 text-[var(--tea-guide-accent)] transition-colors group-hover:bg-[var(--tea-guide-selected)] group-hover:text-[var(--tea-guide-selected-ink)]">
                                        <MdArrowForward className="size-4" />
                                    </span>
                                </Link>
                            </motion.li>
                        ))}
                    </ul>
                </div>
            </div>
        </section>
    )
}
