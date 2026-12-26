"use client"
import { useState } from "react"
import { MdContentCopy, MdCheck } from "react-icons/md"
import { SectionHeader } from "@/components/modules/motion"

export interface Offer {
    id: string
    value: string
    unit: string
    title: string
    text: string
    code: string
    note: string
}

export const SAMPLE_OFFERS: Offer[] = [
    { id: "o1", value: "20%", unit: "off", title: "Loose-leaf teas", text: "Any two tea jars from the shop.", code: "TEA20", note: "This week only" },
    { id: "o2", value: "2 for 1", unit: "", title: "Morning coffee", text: "Buy one hot drink before 10:00, get one free.", code: "", note: "Weekdays" },
    { id: "o3", value: "$5", unit: "off", title: "Your first order", text: "For new customers, on orders over $30.", code: "HELLO5", note: "One use per customer" },
]

function CopyCode({ code }: { code: string }) {
    const [done, setDone] = useState(false)
    const copy = async () => {
        try { await navigator.clipboard.writeText(code); setDone(true); setTimeout(() => setDone(false), 1600) } catch { }
    }
    return (
        <button type="button" onClick={copy} aria-label={`Copy code ${code}`}
            className="offer-chalk-code inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold tracking-[0.16em] uppercase transition hover:opacity-90 active:scale-95">
            {done ? "Copied" : code}
            {done ? <MdCheck className="text-base" aria-hidden /> : <MdContentCopy className="text-base opacity-70" aria-hidden />}
            <span className="sr-only" aria-live="polite">{done ? "Copied" : ""}</span>
        </button>
    )
}

function OfferCoffeeCup() {
    return (
        <svg className="offer-cup" viewBox="0 0 220 158" aria-hidden="true">
            <defs>
                <linearGradient id="coffee-glaze">
                    <stop stopColor="#102846" />
                    <stop offset=".32" stopColor="#31587a" />
                    <stop offset="1" stopColor="#081d35" />
                </linearGradient>
            </defs>
            <ellipse cx="110" cy="140" rx="94" ry="9" fill="#25170c" opacity=".14" />
            <g stroke="#a37a42" strokeWidth="1.5">
                <ellipse cx="112" cy="129" rx="84" ry="13" fill="#dec39b" />
                <ellipse cx="112" cy="126" rx="85" ry="12" fill="#fff5dd" />
                <ellipse cx="112" cy="125" rx="68" ry="8" fill="#ecdac1" />
                <path d="M162 67 C212 49 209 112 148 107" strokeWidth="12" fill="none" />
                <path d="M162 66 C212 48 209 111 148 106" stroke="#f2d598" strokeWidth="6" fill="none" />
                <path d="M40 54 Q45 112 84 122 L126 122 Q163 111 170 54Z" fill="url(#coffee-glaze)" />
                <ellipse cx="105" cy="54" rx="65" ry="17" fill="#fff2d6" />
                <ellipse cx="105" cy="56" rx="59" ry="13" fill="#b77039" />
            </g>
            <ellipse cx="105" cy="57" rx="54" ry="10" fill="#764124" />
            <path fill="#ffebc5" d="M105 65 C97 61 72 58 81 53 Q91 48 105 55 Q118 48 130 53 C139 58 113 62 105 65" />
            <path d="M43 68 Q104 98 167 68 M76 113 Q105 122 134 113" stroke="#e9c98c" strokeWidth="2" fill="none" />
            <path d="M105 109 Q82 105 88 92 Q103 92 105 109 M107 104 Q107 87 124 88 Q122 102 107 104" fill="#eed49d" />
            <path d="M58 83 Q62 94 70 100" stroke="#fff" strokeOpacity=".4" strokeWidth="3" strokeLinecap="round" />
            {[24, 46, 67].map((x, i) => (
                <g key={x} transform={`translate(${x} ${i === 1 ? 142 : 132}) rotate(${i * 52 - 32})`}>
                    <ellipse rx="12" ry="7" fill="#583020" />
                    <path d="M-10 0 Q-5 -4 0 0 T10 0" stroke="#ca9560" fill="none" />
                </g>
            ))}
            <path className="offer-steam" d="M90 36C73 22 99 18 88 5" />
            <path className="offer-steam offer-steam-late" d="M117 35C98 22 128 16 115 4" />
        </svg>
    )
}

function OfferTeaSet() {
    return (
        <svg className="offer-tea-set" viewBox="0 0 244 158" aria-hidden="true">
            <defs>
                <linearGradient id="tea-glaze">
                    <stop stopColor="#c1d5b8" />
                    <stop offset=".34" stopColor="#f3f2dc" />
                    <stop offset="1" stopColor="#8db4a0" />
                </linearGradient>
            </defs>
            <ellipse cx="119" cy="139" rx="111" ry="10" fill="#25170c" opacity=".14" />
            <g stroke="#30584d" strokeWidth="2" strokeLinejoin="round">
                <path d="M65 65 C-3 18 -8 122 66 117" fill="none" strokeWidth="15" />
                <path d="M65 65 C-3 18 -8 122 66 117" fill="none" stroke="#b6ceb0" strokeWidth="10" />
                <path d="M145 84 Q173 83 188 47 L207 45 Q193 53 187 78 Q175 112 146 113" fill="url(#tea-glaze)" />
                <path d="M77 51 C24 67 36 128 79 136 H128 C172 126 176 69 131 51Z" fill="url(#tea-glaze)" />
                <path d="M64 53 Q102 12 144 53 Q106 64 64 53Z" fill="#286447" />
                <circle cx="104" cy="31" r="8" fill="#dcb979" />
                <path d="M62 53 Q102 63 146 53" stroke="#c39e59" strokeWidth="4" fill="none" />
                <path d="M64 115 Q105 129 143 115" fill="none" stroke="#ba924e" />
                <path d="M81 107 Q108 98 120 73" fill="none" />
                <path d="M95 101 Q74 101 74 83 Q92 85 95 101 M103 94 Q123 99 130 85 Q111 81 103 94 M106 89 Q87 81 96 68 Q107 74 106 89" fill="#45885c" strokeWidth="1" />
            </g>
            <ellipse cx="188" cy="135" rx="46" ry="8" fill="#fff0d4" stroke="#b79156" />
            <path d="M214 102 C243 94 237 126 210 121" fill="none" stroke="#c7a05e" strokeWidth="6" />
            <path d="M153 97 Q156 134 187 134 Q216 134 219 97Z" fill="#102846" />
            <ellipse cx="186" cy="97" rx="33" ry="8" fill="#fff4d9" stroke="#c7a05e" strokeWidth="2" />
            <ellipse cx="186" cy="98" rx="28" ry="5" fill="#689044" />
            <path d="M156 108 Q185 120 216 108" fill="none" stroke="#e8c484" strokeWidth="2" />
            <path className="offer-steam offer-steam-green" d="M180 84Q167 76 179 64" />
            <path className="offer-steam offer-steam-green offer-steam-late" d="M196 83Q183 72 196 60" />
        </svg>
    )
}

function OfferSpecial({ offer }: { offer: Offer }) {
    return (
        <li className="offer-special snow-cap">
            <p className="m-0 font-display text-5xl font-medium leading-none text-[var(--offer-accent)] tabular-nums">
                {offer.value}{offer.unit && <span className="ms-1.5 text-xl font-medium">{offer.unit}</span>}
            </p>
            <h3 className="mt-3 mb-1 text-lg font-semibold text-inherit">{offer.title}</h3>
            <p className="m-0 mb-3 text-sm leading-relaxed opacity-85">{offer.text}</p>
            <div className="mt-auto flex flex-wrap items-center justify-center gap-x-4 gap-y-1 border-t border-current/20 pt-4">
                <p className="m-0 text-xs font-medium opacity-80">{offer.note}</p>
                {offer.code ? <CopyCode code={offer.code} /> : <p className="m-0 text-sm font-semibold text-[var(--offer-accent)]">In café only</p>}
            </div>
        </li>
    )
}

export default function Offers({ offers = SAMPLE_OFFERS }: { offers?: Offer[] }) {
    const list = offers.slice(0, 3)
    if (!list.length) return null
    return (
        <section className="offer-section">
            <div className="relative">
                <div className="offer-tea" aria-hidden="true"><OfferTeaSet /></div>
                <div className="offer-drinks" aria-hidden="true"><OfferCoffeeCup /></div>
                <SectionHeader script="While they last" title="This week's little deals" className="mb-8 px-5 sm:mb-10" />
            </div>
            <div className="offer-stage">
                <ul className="m-0 grid list-none p-0 md:grid-cols-3">
                    {list.map((offer) => <OfferSpecial key={offer.id} offer={offer} />)}
                </ul>
            </div>
        </section>
    )
}
