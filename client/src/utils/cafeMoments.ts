export const TIN_PACKED_EVENT = "bluetea:tin-packed"

export type PackKind = "tea" | "coffee" | "snack"
export type PackForm = "leaf" | "powder" | "grounds" | "nut" | "snack"

export type TinPackedDetail = { name?: string; tags?: string[]; kind?: PackKind; form?: PackForm }

const SNACK = /snack|protein|nut|almond|cashew|granola|seed|berr|apricot|chickpea|trail|oat|bar/
const TEA = /tea|matcha|herbal|chai|tisane/
const COFFEE = /coffee|nescafe|mocha|latte|cappuccino|espresso|americano/

export const packKindFromProduct = (name = "", tags: string[] = []): PackKind => {
    const hay = `${name} ${tags.join(" ")}`.toLowerCase()
    if (SNACK.test(hay)) return "snack"
    if (TEA.test(hay)) return "tea"
    if (COFFEE.test(hay)) return "coffee"
    return "tea"
}

export const packLabel = (kind: PackKind) =>
    kind === "coffee" ? "Coffee" : kind === "snack" ? "Snack" : "Tea"

export const packFormFromProduct = (name = "", tags: string[] = [], kind = packKindFromProduct(name, tags)): PackForm => {
    const hay = `${name} ${tags.join(" ")}`.toLowerCase()
    if (kind === "coffee") return "grounds"
    if (kind === "snack") return /nut|almond|cashew|seed/.test(hay) ? "nut" : "snack"
    if (/matcha|powder|latte/.test(hay)) return "powder"
    return "leaf"
}

export const playTinPacked = (detail: TinPackedDetail = {}) => {
    if (typeof window === "undefined") return
    const kind = detail.kind || packKindFromProduct(detail.name, detail.tags)
    const form = detail.form || packFormFromProduct(detail.name, detail.tags, kind)
    window.dispatchEvent(new CustomEvent<TinPackedDetail>(TIN_PACKED_EVENT, { detail: { ...detail, kind, form } }))
}
