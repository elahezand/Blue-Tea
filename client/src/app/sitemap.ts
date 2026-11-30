export const dynamic = "force-dynamic";

export default async function sitemap() {
    const base = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"
    return ["", "/about", "/products", "/articles", "/contact-us"].map((p) => ({
        url: `${base}${p}`,
        changeFrequency: "weekly" as const,
        priority: p === "" ? 1 : 0.7,
    }))
}