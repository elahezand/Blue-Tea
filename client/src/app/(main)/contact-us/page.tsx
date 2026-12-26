import type { Metadata } from 'next'
import Logo from "@/components/modules/logo"
import { MdOutlineAccessTime, MdOutlineLocationOn, MdOutlineMail, MdOutlinePhone } from "react-icons/md"
import { SHOP, SHOP_DIRECTIONS_URL } from "@/components/modules/shopInfo";
import { PageHeader, Reveal } from "@/components/modules/motion";
import ContactForm from '@/components/template/contact/contactForm';

const DESCRIPTION = "Questions about an order, a private booking or a blend? Write to Blue Tea and we will reply within a day."

export const metadata: Metadata = {
    title: "Contact us",
    description: DESCRIPTION,
    alternates: { canonical: "/contact-us" },
    openGraph: { title: "Contact Blue Tea", description: DESCRIPTION, url: "/contact-us", type: "website" },
    twitter: { card: "summary", title: "Contact Blue Tea", description: DESCRIPTION },
};

export default function page() {
    const row = "flex items-start gap-3"
    const icon = "mt-1 shrink-0 text-[var(--lamp)]"
    return (
        <>
            <PageHeader
                crumbs={["Contact"]}
                script="Say hello" title="Get in touch"
                intro="Questions about an order, a private booking or a blend? Write to us and we will reply within a day." />
            <section className="!pt-10 lg:!pt-12">
                <div className="container grid grid-cols-1 items-stretch gap-5 sm:gap-8 lg:grid-cols-12">
                    <Reveal className="min-w-0 lg:col-span-7 lg:[&>*]:h-full">
                        <ContactForm />
                    </Reveal>
                    <Reveal delay={0.12} className="min-w-0 lg:col-span-5 lg:[&>*]:h-full">
                        <div className="board relative flex flex-col overflow-hidden">
                            <Logo size={210} text={false} light className="pointer-events-none absolute end-8 top-[34%] opacity-[0.08]" />
                            <div className="relative flex min-w-0 flex-1 flex-col p-4 sm:p-8">
                                <span className="script text-3xl text-[var(--script-on-navy)]">Come say hi</span>
                                <h2 className="mb-5 mt-1 text-2xl font-semibold" style={{ color: "var(--cream-ink)" }}>Visit or call</h2>
                                <address className="m-0 flex flex-col gap-4 text-sm not-italic text-cream-ink [overflow-wrap:anywhere] [&_a]:min-w-0">
                                    {SHOP.address && <div className={row}><MdOutlineLocationOn className={icon} /><span>{SHOP.address} {SHOP_DIRECTIONS_URL && <a className="ms-1 font-medium text-[var(--lamp)] underline underline-offset-4" target="_blank" rel="noreferrer" href={SHOP_DIRECTIONS_URL}>Get directions</a>}</span></div>}
                                    {SHOP.phone && SHOP.phoneHref && <div className={row}><MdOutlinePhone className={icon} /><a href={SHOP.phoneHref} className="hover:text-[var(--lamp)]">{SHOP.phone}</a></div>}
                                    {SHOP.email && <div className={row}><MdOutlineMail className={icon} /><a href={`mailto:${SHOP.email}`} className="hover:text-[var(--lamp)]">{SHOP.email}</a></div>}
                                    {!SHOP.address && !SHOP.phone && !SHOP.email && <p className="m-0 text-sm text-cream-ink/85">Send a message with the form and we will reply within a day.</p>}
                                </address>
                                <h3 className="mb-2 mt-auto flex items-center gap-2 pt-8 text-base font-semibold" style={{ color: "var(--cream-ink)" }}><MdOutlineAccessTime className="text-[var(--lamp)]" />Opening hours</h3>
                                <ul className="m-0 list-none p-0 text-sm text-cream-ink">
                                    {SHOP.hours.map((h: { days: string; time: string }, i: number) => (
                                        <li key={h.days} className={`flex justify-between gap-4 py-2 ${i < SHOP.hours.length - 1 ? "border-b border-dotted border-white/25" : ""}`}>
                                            <span className="opacity-80">{h.days}</span><span className="font-medium tabular-nums">{h.time}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        </div>
                    </Reveal>
                </div>
            </section>
        </>
    )
}
