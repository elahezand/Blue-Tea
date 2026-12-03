export function productPackSizes(variants: unknown): number[] {
    const entries = Array.isArray(variants) ? variants : String(variants ?? "").split(/[,;\n]/)
    const grams = entries.flatMap(entry => {
        const value = typeof entry === "object" && entry !== null && "grams" in entry ? entry.grams : entry
        const match = String(value ?? "").trim().match(/^(\d+(?:\.\d+)?)\s*(kg|g|gr|grams?)?$/i)
        if (!match) return []
        const size = Math.round(Number(match[1]) * (match[2]?.toLowerCase() === "kg" ? 1000 : 1))
        return size > 0 && size <= 20000 ? [size] : []
    })
    return grams.length ? [...new Set(grams)] : [100]
}
