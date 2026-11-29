"use client"

import Image from "next/image"
import { createContext, useContext, useState, type ReactNode } from "react"

const SnowContext = createContext({ snowing: false, toggleSnow: () => {} })

export function SnowProvider({ children }: { children: ReactNode }) {
    const [snowing, setSnowing] = useState(false)

    return (
        <SnowContext.Provider value={{ snowing, toggleSnow: () => setSnowing(active => !active) }}>
            {children}
        </SnowContext.Provider>
    )
}

export const useSnowMode = () => useContext(SnowContext)

type WinterPhotoProps = { src: string; sizes: string; className?: string }

export function WinterPhoto(props: WinterPhotoProps) {
    const { snowing } = useSnowMode()
    if (!snowing) return null

    return <WinterImage key={props.src} {...props} />
}

function WinterImage({ src, sizes, className = "" }: WinterPhotoProps) {
    const [loaded, setLoaded] = useState(false)

    return (
        <Image src={src} alt="" fill sizes={sizes} onLoad={() => setLoaded(true)}
            data-loaded={loaded} className={`christmas-photo no-tint object-cover ${className}`} />
    )
}
