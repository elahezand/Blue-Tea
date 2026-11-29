import type { ID } from "./api"
import type { User } from "./user"

export type OrderStatus = "created" | "pending" | "paid" | "processing" | "shipped" | "delivered" | "completed" | "canceled"

export type PaymentMethod = "online" | "cash"

export interface OrderItem {
    _id?: ID
    product: ID
    title?: string
    price: number
    quantity: number
    isCanceled?: boolean
}

export interface ShippingAddress {
    fullName: string
    phone: string
    address: string
    city: string
    postalCode?: string
}

export interface Order {
    _id: ID
    user: ID
    items: OrderItem[]
    totalPrice: number
    status?: OrderStatus
    paymentMethod: PaymentMethod
    isPaid?: boolean
    paymentStatus?: "pending" | "paid" | "failed" | "refunded"
    gatewayState?: "not-started" | "starting" | "ready" | "failed" | "unknown"
    refundStatus?: "none" | "required" | "refunded"
    walletRefunded?: number
    pricing?: { walletUsed?: number }
    paymentUrl?: string | null
    payment?: { refId?: string | null }
    trackingCode?: string | null
    expectedDeliveryAt?: string | null
    paidAt?: string
    shippedAt?: string
    deliveredAt?: string
    canceledAt?: string
    shippingAddress?: ShippingAddress
    createdAt?: string
}

export interface OrderWithUser extends Omit<Order, "user"> {
    user: Pick<User, "_id" | "name" | "email"> | null
}

export interface CreateOrderBody {
    paymentMethod: "online"
    useWallet?: boolean
    expectedWalletCents?: number
    shippingAddress: ShippingAddress
    idempotencyKey: string
    expectedTotal: number
    cartId: ID
    cartRevision: number
}

export interface CreateOrderResult {
    order: Order
    paymentUrl?: string | null
}

export interface CancelItemBody {
    item: ID
}
