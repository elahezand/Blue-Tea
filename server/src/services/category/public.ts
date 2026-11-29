import Category from "../../models/Category.js"
import type { Types } from "mongoose"

interface CategoryNode {
    _id: Types.ObjectId
    name: string
    slug: string
    img?: string
    children: CategoryNode[]
}

/* ---------- Public ---------- */

export const getTree = async (type: "shop" | "menu" = "shop") => {
    const categories = await Category.find({ type }).sort({ name: 1 }).lean()

    const nodes = new Map<string, CategoryNode>()
    for (const { _id, name, slug, img } of categories) {
        nodes.set(String(_id), { _id, name, slug, img, children: [] })
    }

    const roots: CategoryNode[] = []
    for (const category of categories) {
        const node = nodes.get(String(category._id))!
        const parent = category.parentId ? nodes.get(String(category.parentId)) : undefined
        if (parent) parent.children.push(node)
        else roots.push(node)
    }
    return roots
}
