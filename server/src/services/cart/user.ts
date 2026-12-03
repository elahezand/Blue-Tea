import { Types } from "mongoose"
import Cart, { type ICartItem } from "../../models/Cart.js"
import Product from "../../models/Product.js"
import type { AddToCartBody, SyncCartBody } from "../../schemas/cart.schema.js"
import { AppError } from "../../utils/AppError.js"
import { CartState, quote } from "./shared.js"
import { productPackSizes } from "../../utils/productPackSizes.js"

const MAX_LINES = 50

const MAX_QUANTITY = 50

const MAX_ATTEMPTS = 5

const getProducts = (items: ICartItem[]) =>
    Product.find({ _id: { $in: items.map(item => item.product) } })
        .select("name img price stock variants isAvailable").lean()

const checkStock = async (items: ICartItem[], changedProducts: Set<string>) => {
    const changed = items.filter(item => changedProducts.has(String(item.product)))
    if (!changed.length) return
    const products = await getProducts(changed)
  
    const packsByProduct = new Map<string, number>()
   
    for (const item of changed) {
        const id = String(item.product)
        const product = products.find(entry => entry._id.equals(item.product))
        if (!product?.isAvailable || !productPackSizes(product.variants).includes(item.grams)) {
            throw new AppError("This product or pack size is unavailable", 409)
        }
        const packs = (packsByProduct.get(id) ?? 0) + item.quantity
        if (packs > product.stock) throw new AppError("There isn't enough stock for this product", 409)
        packsByProduct.set(id, packs)
    }
}

const activeCart = (user: Types.ObjectId) => Cart.findOne({ user, status: "active" }).lean()

const mutate = async (user: Types.ObjectId, change: (cart: CartState) => Promise<void> | void) => {
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
        const current = await activeCart(user)
        const now = new Date()
        if (current?.lockedUntil && current.lockedUntil > now) {
            throw new AppError("This cart has a checkout in progress", 409)
        }

        const state: CartState = {
            items: (current?.items ?? []).map(({ _id, product, grams, quantity }) => ({ _id, product, grams, quantity })),
            discountCode: current?.discountCode ?? null,
        }
        await change(state)
        if (state.items.length > MAX_LINES) throw new AppError("Your cart is too big", 422)
        const priced = await quote(state)

        if (!current) {
            if (!state.items.length && !state.discountCode) return priced
            try {
                await Cart.create({ user, ...state })
                return priced
            } catch (error) {
                if (typeof error === "object" && error && "code" in error && error.code === 11000) continue
                throw error
            }
        }

        const result = await Cart.updateOne({
            _id: current._id,
            status: "active",
            revision: current.revision ?? null,
            $or: [{ lockedUntil: null }, { lockedUntil: { $lte: now } }],
        }, { $set: { ...state, lockedUntil: null }, $inc: { revision: 1 } }, { runValidators: true })
        if (result.matchedCount) return priced
    }
    throw new AppError("Your cart changed. Please try again.", 409)
}

export const getCart = async (user: Types.ObjectId) => {
    const cart = await activeCart(user)
    return { ...await quote(cart ?? { items: [], discountCode: null }), cartId: cart?._id ?? null, cartRevision: cart?.revision ?? 0 }
}

export const addItem = (user: Types.ObjectId, input: AddToCartBody) => mutate(user, async state => {
    const item = state.items.find(line => line.product.equals(input.product) && line.grams === input.grams)
    const quantity = (item?.quantity ?? 0) + input.quantity
    if (quantity > MAX_QUANTITY) throw new AppError("Up to 50 of one item", 422)

    if (quantity <= 0) {
        state.items = state.items.filter(line => line !== item)
    } else if (item) {
        item.quantity = quantity
    } else {
        state.items.push({ ...input, product: new Types.ObjectId(input.product), _id: new Types.ObjectId() })
    }

    if (input.quantity > 0) await checkStock(state.items, new Set([String(new Types.ObjectId(input.product))]))
})

export const removeItem = (user: Types.ObjectId, id: string) => mutate(user, state => {
    state.items = state.items.filter(item => !item._id.equals(id))
})

export const clear = (user: Types.ObjectId) => mutate(user, state => {
    state.items = []
    state.discountCode = null
})

export const applyDiscount = (user: Types.ObjectId, code: string | null) => mutate(user, async state => {
    if (code === null) {
        state.discountCode = null
        return
    }
    if (!state.items.length) throw new AppError("Add an item before applying a discount", 422)
    const priced = await quote({ ...state, discountCode: code })
    if (priced.discountIssue) throw new AppError(priced.discountIssue, 409, { code: priced.discountIssue })
    state.discountCode = code
})

const lineKey = ({ product, grams }: { product: Types.ObjectId; grams: number }) => `${product}:${grams}`

export const sync = (user: Types.ObjectId, items: SyncCartBody["items"]) => mutate(user, async state => {
    const merged = new Map(state.items.map(item => [lineKey(item), item]))
    const changedProducts = new Set<string>()
    for (const input of items) {
        const product = new Types.ObjectId(input.product)
        const key = lineKey({ product, grams: input.grams })
        merged.set(key, { ...input, product, _id: merged.get(key)?._id ?? new Types.ObjectId() })
        changedProducts.add(String(product))
    }
    state.items = [...merged.values()]
    await checkStock(state.items, changedProducts)
})
