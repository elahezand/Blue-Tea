"use client"

import { useEffect, useState } from "react"
import {
    TIN_PACKED_EVENT,
    packFormFromProduct,
    packKindFromProduct,
    packLabel,
    type PackForm,
    type PackKind,
    type TinPackedDetail,
} from "@/utils/cafeMoments"

type Moment = { kind: "pack"; name?: string; pack: PackKind; form: PackForm }

const PACK_MS = 4600
const BITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]

export default function CafeMoments() {
    const [moment, setMoment] = useState<Moment | null>(null)

    useEffect(() => {
        const onPack = (event: Event) => {
            const detail = (event as CustomEvent<TinPackedDetail>).detail
            const pack = detail?.kind || packKindFromProduct(detail?.name, detail?.tags)
            setMoment({
                kind: "pack",
                name: detail?.name,
                pack,
                form: detail?.form || packFormFromProduct(detail?.name, detail?.tags, pack),
            })
        }
        window.addEventListener(TIN_PACKED_EVENT, onPack)
        return () => {
            window.removeEventListener(TIN_PACKED_EVENT, onPack)
        }
    }, [])

    useEffect(() => {
        if (!moment) return
        const timeout = window.setTimeout(() => setMoment(null), PACK_MS)
        const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setMoment(null) }
        window.addEventListener("keydown", onKey)
        return () => {
            window.clearTimeout(timeout)
            window.removeEventListener("keydown", onKey)
        }
    }, [moment])

    if (!moment) return null

    return (
        <div className="cafe-moment cafe-moment-pack" role="status" aria-live="polite" onClick={() => setMoment(null)}>
            <PackScene name={moment.name} pack={moment.pack} form={moment.form} />
        </div>
    )
}

function PackScene({ name, pack, form }: { name?: string; pack: PackKind; form: PackForm }) {
    const packed = pack === "coffee" ? "Coffee is in the box" : pack === "snack" ? "Snack is in the box" : "Tea is in the box"
    return (
        <div className={`cafe-moment-card pack-scene pack-${pack} pack-${form}`}>
            <div className="pack-stage" aria-hidden>
                <div className="pack-vessel">
                    <span className="pack-vessel-lid" />
                    <span className="pack-vessel-mouth" />
                    <span className="pack-vessel-body">
                        <span className="pack-vessel-label">{packLabel(pack)}</span>
                    </span>
                </div>
                <span className="pack-stream">
                    {BITS.map((bit) => <i key={bit} />)}
                </span>
                <div className="pack-box">
                    <span className="pack-box-flap pack-box-flap-left" />
                    <span className="pack-box-flap pack-box-flap-right" />
                    <span className="pack-box-body">
                        <span className="pack-box-inside" />
                        <span className="pack-box-pile">
                            {BITS.slice(0, 8).map((bit) => <i key={bit} />)}
                        </span>
                    </span>
                </div>
            </div>
            <p className="cafe-moment-kicker">Packed for delivery</p>
            <p className="cafe-moment-title">{name ? `${name} is in the box` : packed}</p>
        </div>
    )
}
