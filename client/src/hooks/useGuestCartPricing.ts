import { useQueries } from "@tanstack/react-query"
import http from "@/services/http"
import type { ApiResponse } from "@/types/api"
import type { GuestCartItem } from "@/types/cart"
import type { Product } from "@/types/product"
import { ENDPOINTS } from "@/utils/constant"
import { formatPrice, isValidObjectId, packPrice } from "@/utils/helper"

export function useGuestCartPricing(items: GuestCartItem[], enabled = true) {
    const ids = [...new Set(items.map(item => item.product))]
    const results = useQueries({
        queries: ids.map(id => ({
            queryKey: ["guest-cart-product", id],
            enabled: enabled && isValidObjectId(id),
            queryFn: async () => (await http.get<ApiResponse<Product>>(`${ENDPOINTS.PRODUCTS}/${id}`, { silent: true })).data.data,
        })),
    })
    const byId = new Map(ids.map((id, index) => [id, results[index]]))
    const queries = items.map(item => byId.get(item.product)!)
    let total = 0
    for (const [index, item] of items.entries()) {
        const product = queries[index].data
        if (!product) {
            const totalLabel = results.some(result => result.isLoading) ? "Calculating…" : "Unavailable"
            return { queries, totalLabel }
        }
        total += packPrice(product.price, item.grams) * item.quantity
    }
    const totalLabel = formatPrice(total)
    return { queries, totalLabel }
}
