import { getProducts } from "@/services/product.service"
import TeaGuide, { type TeaChoice } from "./teaGuide"

const profiles = [
    { label: "Soft & floral", tag: "soft-floral", fallbackTag: "delicate" },
    { label: "Fresh & herbal", tag: "fresh-herbal", fallbackTag: "herbal" },
    { label: "Bold & full-bodied", tag: "bold-full-bodied", fallbackTag: "roasted" },
]

export default async function TeaGuideSection() {
    const catalog = []
    let cursor: string | undefined
    do {
        const page = await getProducts("herbal-teas", { cursor, limit: 50 }).catch(() => null)
        if (!page) break
        catalog.push(...page.data)
        cursor = page.pagination.hasMore ? page.pagination.nextCursor ?? undefined : undefined
    } while (cursor)

    const available = catalog.filter(({ stock }) => (stock ?? 0) > 0).map((product) => ({
        ...product,
        tags: new Set((product.tags ?? []).map((tag) => tag.trim().toLowerCase().replace(/\s+/g, "-"))),
    }))

    const choices = profiles.map(({ label, tag, fallbackTag }) => {
        const matches = [
            ...available.filter((product) => product.tags.has(tag)),
            ...available.filter((product) => !product.tags.has(tag) && product.tags.has(fallbackTag)),
        ]
        const teas = matches.map(({ _id, name, notes, shortDescription, tags }) => {
            const caffeineFree = tags.has("caffeine-free")
            const caffeinated = tags.has("caffeinated") || tags.has("contains-caffeine")
            return {
                product: { _id, name },
                note: notes?.filter(Boolean).join(" · ") || shortDescription,
                caffeine: caffeineFree === caffeinated ? "unknown" : caffeineFree ? "caffeine-free" : "caffeinated",
            } as const
        })
        return { label, teas } satisfies TeaChoice
    })

    return <TeaGuide choices={choices.filter(choice => choice.teas.length > 0)} />
}
