import Link from "next/link"
import Logo from "@/components/modules/logo"
import { SHOP, SHOP_DIRECTIONS_URL } from "@/components/modules/shopInfo"

const links = [
    { href: "/#menu", label: "Menu" },
    { href: "/products", label: "Store" },
    { href: "/articles", label: "Journal" },
    { href: "/about", label: "About" },
    { href: "/contact-us", label: "Contact" },
]

export default function Footer() {
    return (
        <footer className="bg-[var(--storefront-chrome)] text-cream-ink">
            <div aria-hidden="true" className="h-2 bg-[repeating-linear-gradient(90deg,var(--cream)_0_2rem,transparent_2rem_4rem)] opacity-75" />
            <div className="container pt-10 pb-6 sm:pt-12 sm:pb-8">
                <div className="grid gap-x-10 gap-y-7 sm:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_minmax(0,0.75fr)]">
                    <div className="sm:col-span-2 lg:col-span-1">
                        <Link href="/" className="inline-flex w-fit" aria-label="Blue Tea, home"><Logo size={32} light seasonal /></Link>
                        <p className="mt-3 mb-0 max-w-xs text-sm leading-relaxed text-cream-ink/75">
                            Tea, coffee and fresh pastries at the café. Loose leaves and brewers from the shop.
                        </p>
                    </div>
                    <div>
                        <h2 className="mb-2 text-xl text-cream-ink">Visit us</h2>
                        {SHOP.address ? <address className="m-0 text-sm not-italic text-cream-ink/85">{SHOP.address}</address> : <p className="m-0 text-sm text-cream-ink/85">Write to us for visit details.</p>}
                        {SHOP_DIRECTIONS_URL ? <a href={SHOP_DIRECTIONS_URL} target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center text-sm font-medium text-cream-ink underline underline-offset-4 hover:text-cream-ink">Get directions</a> : <Link href="/contact-us" className="inline-flex min-h-10 items-center text-sm font-medium text-cream-ink underline underline-offset-4 hover:text-cream-ink">Contact the café</Link>}
                        <dl aria-label="Opening hours" className="m-0 mt-2 max-w-xs divide-y divide-white/15 border-y border-white/15 text-sm text-cream-ink/85">
                            {SHOP.hours.map(({ days, time }) => (
                                <div key={days} className="flex justify-between gap-3 py-1.5">
                                    <dt>{days}</dt>
                                    <dd className="m-0 whitespace-nowrap tabular-nums">{time}</dd>
                                </div>
                            ))}
                        </dl>
                    </div>
                    <nav aria-label="Footer">
                        <h2 className="mb-2 text-xl text-cream-ink">Explore</h2>
                        <ul className="m-0 grid list-none grid-cols-2 gap-x-4 p-0 text-sm">
                            {links.map(({ href, label }) => (
                                <li key={href}>
                                    <Link href={href} className="inline-flex min-h-11 items-center text-cream-ink/85 hover:text-cream-ink">{label}</Link>
                                </li>
                            ))}
                        </ul>
                    </nav>
                </div>
                <div className="mt-7 flex flex-wrap items-center justify-between gap-x-5 gap-y-2 border-t border-white/15 pt-3 text-sm text-cream-ink/75">
                    <span>© {new Date().getFullYear()} Blue Tea</span>
                    {SHOP.phone && SHOP.phoneHref ? <a href={SHOP.phoneHref} className="inline-flex min-h-10 items-center hover:text-cream-ink">{SHOP.phone}</a> : <Link href="/contact-us" className="inline-flex min-h-10 items-center hover:text-cream-ink">Contact</Link>}
                </div>
            </div>
        </footer>
    )
}
