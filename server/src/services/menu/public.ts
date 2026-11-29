import Category from "../../models/Category.js"
import MenuItem from "../../models/MenuItem.js"

/* ---------- Public ---------- */
export const getMenu = async () => {
    const [sections, items] = await Promise.all([
        Category.find({ type: "menu" }).sort({ name: 1 }).select("name").lean(),
        MenuItem.find({ isAvailable: true }).sort({ name: 1 }).select("name description price size img category").lean(),
    ])

    return sections
        .map((section) => ({
            _id: section._id,
            name: section.name,
            items: items
                .filter((item) => String(item.category) === String(section._id))
                .map(({ category: _category, ...item }) => item),
        }))
        .filter((section) => section.items.length > 0)
}
