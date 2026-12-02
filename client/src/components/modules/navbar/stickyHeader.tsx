"use client"
import { useEffect, useState, type ReactNode } from "react"

export default function StickyHeader({ children }: { children: ReactNode }) {
    const [scrolled, setScrolled] = useState(false)
    useEffect(() => {
        const on = () => setScrolled(window.scrollY > 12)
        on()
        window.addEventListener("scroll", on, { passive: true })
        return () => window.removeEventListener("scroll", on)
    }, [])
    return (
        <div className={`h-[var(--header-height)] transition-[height] duration-300 lg:sticky lg:top-0 lg:z-50 ${scrolled ? "[--header-height:54px]" : "[--header-height:70px]"}`}>
            <header className={`awning fixed inset-x-0 top-0 z-50 w-full transition-shadow duration-300 lg:relative ${scrolled ? "shadow-[0_10px_24px_-16px_rgba(10,20,50,0.6)]" : ""}`}>
                <div className="container flex h-[var(--header-height)] items-center justify-between gap-2 transition-[height] duration-300 sm:gap-4">
                    {children}
                </div>
            </header>
        </div>
    )
}
