"use client"

import Image from "next/image"
import { createContext, useContext, useEffect, useState, type ReactNode } from "react"

const SnowContext = createContext({ snowing: false, snowVisible: false, toggleSnow: () => {} })

export function SnowProvider({ children }: { children: ReactNode }) {
    const [phase, setPhase] = useState<"off" | "active" | "exiting">("off")
    const snowing = phase === "active"
    const snowVisible = phase !== "off"

    useEffect(() => {
        if (phase !== "exiting") return
        // Keep the overlays mounted for --snow-fade-duration.
        const timer = window.setTimeout(() => setPhase("off"), 1800)
        return () => window.clearTimeout(timer)
    }, [phase])

    const toggleSnow = () => {
        const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches
        setPhase(current => current === "active" ? (reducedMotion ? "off" : "exiting") : "active")
    }

    return (
        <SnowContext.Provider value={{ snowing, snowVisible, toggleSnow }}>
            {children}
        </SnowContext.Provider>
    )
}

export const useSnowMode = () => useContext(SnowContext)

type WinterPhotoProps = { src: string; sizes: string; className?: string }

export function WinterPhoto(props: WinterPhotoProps) {
    const { snowVisible } = useSnowMode()
    if (!snowVisible) return null

    return <WinterImage key={props.src} {...props} />
}

function WinterImage({ src, sizes, className = "" }: WinterPhotoProps) {
    const [loaded, setLoaded] = useState(false)

    return (
        <Image src={src} alt="" fill sizes={sizes} onLoad={() => setLoaded(true)}
            data-loaded={loaded} className={`christmas-photo no-tint object-cover ${className}`} />
    )
}
