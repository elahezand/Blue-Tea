import assert from "node:assert/strict"
import { randomUUID } from "node:crypto"
import { test } from "node:test"
import mongoose, { Types } from "mongoose"
import "dotenv/config"

const uri = process.env.ORDER_TEST_MONGO_URI ?? process.env.MONGO_URI ?? ""
const local = /^mongodb:\/\/(?:localhost|127\.0\.0\.1)(?:[:/]|$)/.test(uri)
const noReplica = "The fixture requires a local MongoDB replica set"

test("checkout, reservation, crash recovery, and payment reconciliation", { skip: !local && noReplica }, async (t) => {
    process.env.ZARINPAL_MERCHANT_ID = "order-test"
    process.env.ZARINPAL_SANDBOX = "true"
    process.env.ZARINPAL_RIALS_PER_USD = "100000"
    process.env.ORDER_SHIPPING_USD = "0"
    process.env.ACCESS_TOKEN_SECRET ??= "order-test"
    process.env.REFRESH_TOKEN_SECRET ??= "order-test"
    process.env.MONGO_URI ||= uri

    const originalFetch = globalThis.fetch
    await mongoose.connect(uri, { dbName: "bluetea_order_test_" + randomUUID().replace(/-/g, ""), serverSelectionTimeoutMS: 4000 })
    try {
        const hello = await mongoose.connection.db!.admin().command({ hello: 1 })
        assert.ok(hello.setName, noReplica)
        const { default: Cart } = await import("../src/models/Cart.js")
        const { default: Discount } = await import("../src/models/Discount.js")
        const { default: Order } = await import("../src/models/Order.js")
        const { default: Notification } = await import("../src/models/Notification.js")
        const { default: Product } = await import("../src/models/Product.js")
        const { default: User } = await import("../src/models/User.js")
        const { getWalletBalance } = await import("../src/services/order/wallet.js")
        const service = { ...await import("../src/services/order/user.js"), ...await import("../src/services/order/public.js"), ...await import("../src/services/order/admin.js") }
        const { sweepOrders } = await import("../src/services/order/sweeper.js")
        await Promise.all([Cart.init(), Discount.init(), Order.init(), Product.init()])

        const shippingAddress = { fullName: "Demo Buyer", phone: "+12025550109", address: "12 Sample Street", city: "Demo City", postalCode: "10001" }
        async function seed(coupon = true) {
            const user = new Types.ObjectId()
            const product = await Product.create({ name: "Tea", slug: randomUUID(), price: 10, stock: 5, category: new Types.ObjectId() })
            const discount = coupon ? await Discount.create({ code: randomUUID(), kind: "fixed", value: 2, usageLimit: 1 }) : null
            const cart = await Cart.create({ user, items: [{ product: product._id, grams: 100, quantity: 2 }], discountCode: discount?.code })
            const body = { paymentMethod: "online" as const, shippingAddress, idempotencyKey: randomUUID(), expectedTotal: coupon ? 18 : 20,
                cartId: String(cart._id), cartRevision: cart.revision }
            return { user, product, discount, cart, body }
        }
        const expire = (id: Types.ObjectId) => Order.updateOne({ _id: id }, { $set: { paymentDeadline: new Date(0) } })
        const reply = (data: object) => Response.json({ data })
        let requestCount = 0
        let verifyCount = 0
        let paymentMode: "verify" | "fail" | "timeout" | "reversed" = "verify"
        let rejectRequest = false
        let loseRequest = false
        let verificationStarted: () => void = () => {}
        let waitForVerification: Promise<void> | undefined
        globalThis.fetch = async (url, options) => {
            const request = String(url)
            const payload = JSON.parse(String(options?.body))
            if (request.endsWith("/request.json")) {
                requestCount++
                if (loseRequest) throw new Error("simulated network interruption")
                if (rejectRequest) return Response.json({ errors: { code: -9 } }, { status: 422 })
                assert.ok([1_500_000, 1_800_000, 2_000_000].includes(payload.amount))
                assert.ok(new URL(payload.callback_url).searchParams.get("orderId"))
                return reply({ code: 100, authority: "DEMO" + requestCount })
            }
            if (request.endsWith("/inquiry.json")) return reply({ code: 100, status: paymentMode === "reversed" ? "REVERSED" : "FAILED" })
            assert.match(request, /verify\.json$/)
            assert.equal(typeof payload.amount, "number")
            verifyCount++
            verificationStarted()
            await waitForVerification
            if (paymentMode === "timeout") throw new Error("simulated timeout")
            return paymentMode === "verify" ? reply({ code: 100, ref_id: 12345 }) : reply({ code: -51 })
        }

        await t.test("legacy pack sizes work consistently in the catalog and cart", async () => {
            const { user, product } = await seed(false)
            const { toPublic } = await import("../src/services/product/shared.js")
            const cart = await import("../src/services/cart/user.js")
            await Product.collection.updateOne({ _id: product._id }, { $set: { variants: ["100g", "0.25 kg"] } })
            assert.deepEqual(toPublic((await Product.findById(product._id).lean())!).variants, ["100g", "250g"])
            await cart.addItem(user, { product: String(product._id), grams: 250, quantity: 1 })
            assert.ok((await cart.getCart(user)).items.some(item => item.grams === 250))
            await assert.rejects(cart.addItem(user, { product: String(product._id), grams: 500, quantity: 1 }), { status: 409 })
        })

        await t.test("concurrent checkout, idempotent replay and single stock/coupon reservation", async () => {
            const { user, cart, discount, product, body } = await seed()
            await assert.rejects(service.checkout(user, { ...body, expectedTotal: 99 }), { status: 409 })
            assert.equal((await Cart.findById(cart._id).lean())?.lockedUntil, null)
            await assert.rejects(service.checkout(user, { ...body, cartRevision: 1 }), { status: 409 })
            await Cart.updateOne({ _id: cart._id }, { $set: { lockedUntil: new Date(Date.now() + 30_000) } })
            await assert.rejects(service.checkout(user, body), { status: 409 })
            await Cart.updateOne({ _id: cart._id }, { $set: { lockedUntil: new Date(0) } })
            const result = await Promise.allSettled([service.checkout(user, body), service.checkout(user, body)])
            assert.ok(result.some(row => row.status === "fulfilled"))
            const order = await service.checkout(user, body)
            assert.equal(order?.order.status, "created")
            assert.deepEqual(order?.order.pricing, { subtotal: 20, discount: 2, shippingCost: 0, total: 18, walletUsed: 0 })
            assert.ok(order?.paymentUrl)
            assert.equal(requestCount, 1)
            assert.equal(await Order.countDocuments({ user }), 1)
            assert.equal((await Product.findById(product._id).lean())?.stock, 3)
            assert.equal((await Discount.findById(discount!._id).lean())?.usedCount, 1)
            assert.equal((await Cart.findById(cart._id).lean())?.status, "converted")
            assert.equal(String((await service.checkout(user, { ...body, expectedTotal: 19 }))?.order._id), String(order?.order._id))
            await assert.rejects(service.getMine(new Types.ObjectId(), String(order!.order._id)), { status: 404 })

            await expire(order!.order._id)
            let release!: () => void
            waitForVerification = new Promise(resolve => { release = resolve })
            const started = new Promise<void>(resolve => { verificationStarted = resolve })
            const authority = order!.order.payment.authority!
            const callback = service.verify(authority)
            await started
            try {
                await sweepOrders()
                await assert.rejects(service.cancelByUser(user, String(order!.order._id)), { status: 409 })
                assert.equal(verifyCount, 1)
            } finally {
                release()
            }
            await callback
            waitForVerification = undefined
            assert.equal((await service.verify(authority))?.paymentStatus, "paid")
            assert.equal(verifyCount, 1)
            assert.equal((await Order.findById(order!.order._id).lean())?.status, "processing")
            await service.ship(String(order!.order._id), { trackingCode: "DEMO-TRACK" })
            await assert.rejects(service.cancelByUser(user, String(order!.order._id)), { status: 409 })
            assert.equal((await service.confirmDelivered(user, String(order!.order._id))).status, "completed")
        })

        await t.test("skipped products keep the remaining cart item identities", async () => {
            const { user, cart } = await seed(false)
            const cartService = await import("../src/services/cart/user.js")
            await Cart.updateOne({ _id: cart._id }, {
                $push: { items: { $each: [{ product: new Types.ObjectId(), grams: 100, quantity: 1 }], $position: 0 } },
            })
            const result = await cartService.getCart(user)
            assert.deepEqual(result.items.map(item => String(item._id)), [String(cart.items[0]._id)])
        })

        await t.test("concurrent cart mutations keep both quantity changes", async () => {
            const { user, product } = await seed(false)
            const cartService = await import("../src/services/cart/user.js")
            const line = { product: String(product._id), grams: 100, quantity: 1 }
            await Promise.all([cartService.addItem(user, line), cartService.addItem(user, line)])
            const result = await cartService.getCart(user)
            assert.equal(result.items[0].quantity, 4)
            assert.equal(result.cartRevision, 2)
        })

        await t.test("exhausted coupon rolls back stock and the cart conversion", async () => {
            const { user, cart, product, discount, body } = await seed()
            await Discount.updateOne({ _id: discount!._id }, { $set: { usedCount: 1 } })
            await assert.rejects(service.checkout(user, body), { status: 409 })
            assert.equal(await Order.countDocuments({ user }), 0)
            const savedCart = await Cart.findById(cart._id).lean()
            assert.equal(savedCart?.status, "active")
            assert.equal(savedCart?.lockedUntil, null)
            assert.equal((await Product.findById(product._id).lean())?.stock, 5)
        })

        await t.test("crash before a result, ambiguous request, and definite failure", async () => {
            const { user, product, discount, body } = await seed()
            await User.create({ _id: user, phone: "+12025550118", walletBalanceCents: 300 })
            const checkout = { ...body, useWallet: true, expectedWalletCents: 300 }
            loseRequest = true
            const result = await service.checkout(user, checkout)
            loseRequest = false
            assert.equal(result?.order.gatewayState, "unknown")
            assert.equal(result?.paymentUrl, null)
            assert.equal(await getWalletBalance(user), 0)
            const id = result!.order._id
            await sweepOrders()
            assert.equal((await Order.findById(id).lean())?.status, "created")
            const beforeReplay = requestCount
            await service.checkout(user, checkout)
            assert.equal(requestCount, beforeReplay)

            await expire(id)
            await sweepOrders()
            await sweepOrders()
            const expired = await Order.findById(id).lean()
            assert.equal(expired?.status, "canceled")
            assert.equal(expired?.gatewayState, "failed")
            assert.equal(await getWalletBalance(user), 300)
            assert.equal((await Product.findById(product._id).lean())?.stock, 5)
            assert.equal((await Discount.findById(discount!._id).lean())?.usedCount, 0)

            const next = await seed(false)
            rejectRequest = true
            const failed = await service.checkout(next.user, next.body)
            rejectRequest = false
            assert.equal(failed?.order.paymentStatus, "failed")
            assert.equal((await Product.findById(next.product._id).lean())?.stock, 5)
        })

        await t.test("a timeout stays pending and an explicit failed inquiry releases stock", async () => {
            const { user, body, product } = await seed(false)
            const result = await service.checkout(user, body)
            const id = result!.order._id
            await expire(id)
            paymentMode = "timeout"
            await sweepOrders()
            assert.equal((await Order.findById(id).lean())?.paymentStatus, "pending")
            paymentMode = "fail"
            await sweepOrders()
            assert.equal((await Order.findById(id).lean())?.status, "canceled")
            assert.equal((await Product.findById(product._id).lean())?.stock, 5)
        })

        await t.test("a late payment stays canceled and a refund requires gateway confirmation", async () => {
            const { user, body, product } = await seed(false)
            const result = await service.checkout(user, body)
            const id = String(result!.order._id)
            await service.cancelByUser(user, id)
            await service.cancelByUser(user, id)
            paymentMode = "verify"
            await service.verify(result!.order.payment.authority!)
            const late = await service.getMine(user, id)
            assert.equal(late.status, "canceled")
            assert.equal(late.paymentStatus, "paid")
            assert.equal(late.refundStatus, "required")
            assert.equal((await Product.findById(product._id).lean())?.stock, 5)
            await assert.rejects(service.checkRefund(id), { status: 409 })
            paymentMode = "reversed"
            assert.equal((await service.checkRefund(id)).paymentStatus, "refunded")
        })
        await t.test("the sweeper completes shipped orders after the delivery window", async () => {
            const { user, body } = await seed(false)
            const result = await service.checkout(user, body)
            const id = String(result!.order._id)
            paymentMode = "verify"
            await service.verify(result!.order.payment.authority!)
            await service.ship(id, { trackingCode: "TEST-TRACKING" })
            const estimate = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10)
            await service.updateDeliveryEstimate(id, estimate)
            const shipped = await Order.findById(id).lean()
            assert.ok(shipped?.autoCompleteAt && shipped.autoCompleteAt > new Date(estimate))
            await sweepOrders()
            assert.equal((await Order.findById(id).lean())?.status, "shipped")

            await Order.updateOne({ _id: id }, { $set: { autoCompleteAt: new Date(Date.now() - 1000) } })
            await sweepOrders()
            const completed = await Order.findById(id).lean()
            assert.equal(completed?.status, "completed")
            assert.equal(completed?.buyerConfirmedAt, null)
            assert.equal(completed?.statusHistory.at(-1)?.by, "system")
        })
        await t.test("wallet and ZarinPal split the payment and a paid cancellation credits the wallet once", async () => {
            const { user, body } = await seed(false)
            await User.create({ _id: user, phone: "+12025550115", walletBalanceCents: 500 })
            const checkout = { ...body, useWallet: true, expectedWalletCents: 500 }
            await assert.rejects(service.checkout(user, { ...checkout, expectedWalletCents: 400 }), { status: 409 })
            const result = (await service.checkout(user, checkout))!
            assert.equal(result.order.amountRials, 1_500_000)
            assert.equal(await getWalletBalance(user), 0)
            await service.checkout(user, checkout)
            assert.equal(await getWalletBalance(user), 0)
            paymentMode = "verify"
            await service.verify(result.order.payment.authority!)
            const id = String(result.order._id)
            await service.cancelByUser(user, id)
            await service.cancelByUser(user, id)
            assert.equal(await getWalletBalance(user), 2000)
        })

        await t.test("a fully funded wallet skips the gateway and a rejected split returns reserved credit", async () => {
            const funded = await seed(false)
            await User.create({ _id: funded.user, phone: "+12025550116", walletBalanceCents: 2500 })
            const before = requestCount
            const result = (await service.checkout(funded.user, { ...funded.body, useWallet: true, expectedWalletCents: 2000 }))!
            assert.equal(result.order.paymentStatus, "paid")
            assert.equal(result.paymentUrl, null)
            assert.equal(requestCount, before)
            assert.equal(await getWalletBalance(funded.user), 500)

            const split = await seed(false)
            await User.create({ _id: split.user, phone: "+12025550117", walletBalanceCents: 500 })
            rejectRequest = true
            try {
                const failed = (await service.checkout(split.user, { ...split.body, useWallet: true, expectedWalletCents: 500 }))!
                assert.equal(failed.order.paymentStatus, "failed")
                assert.equal(await getWalletBalance(split.user), 500)
            } finally {
                rejectRequest = false
            }
        })

        await t.test("HTTP sign-in, checkout, callback, customer order and admin permissions", async () => {
            const { default: axios } = await import("axios")
            const { default: app } = await import("../src/app.js")
            const { default: redis } = await import("../src/config/redis.js")
            const { user, body } = await seed(false)
            const phone = "+1555" + String(parseInt(randomUUID().slice(0, 6), 16)).padStart(7, "0").slice(-7)
            await User.create({ _id: user, phone })
            const originalPost = axios.post
            let otp = ""
            axios.post = async (url, payload) => {
                assert.equal(url, "https://ippanel.com/api/select")
                otp = payload.inputData[0]["verification-code"]
                return { data: {} }
            }
            const server = app.listen(0, "127.0.0.1")
            try {
                await redis.ping()
                await new Promise<void>((resolve, reject) => {
                    if (server.listening) resolve()
                    else server.once("listening", resolve).once("error", reject)
                })
                const address = server.address()
                assert.ok(address && typeof address === "object")
                const base = `http://127.0.0.1:${address.port}`
                const ip = "192.0.2." + (parseInt(randomUUID().slice(0, 2), 16) % 254 + 1)
                let cookie = ""
                const request = (path: string, body?: object) => originalFetch(base + "/api" + path, {
                    method: body ? "POST" : "GET",
                    headers: { "content-type": "application/json", "x-forwarded-for": ip, cookie },
                    body: body ? JSON.stringify(body) : undefined,
                    redirect: "manual",
                })
                assert.equal((await request("/orders/checkout", body)).status, 401)
                assert.equal((await request("/auth/send-code", { phone })).status, 200)
                assert.match(otp, /^\d{6}$/)
                const login = await request("/auth/verify-code", { phone, code: otp })
                assert.equal(login.status, 200)
                cookie = login.headers.getSetCookie().map(value => value.split(";")[0]).join("; ")
                assert.ok(cookie)
                assert.equal((await request("/dashboard/me")).status, 200)
                assert.equal((await request("/orders/admin")).status, 403)
                const checkout = await request("/orders/checkout", body)
                assert.equal(checkout.status, 201)
                const { data } = await checkout.json()
                assert.match(data.paymentUrl, /StartPay/)
                const id = data.order._id
                paymentMode = "verify"
                const callback = await request(`/orders/verify?orderId=${id}&Authority=${data.order.payment.authority}&Status=OK`)
                assert.equal(callback.status, 302)
                assert.ok(callback.headers.get("x-payment-callback-id"))
                assert.equal(callback.headers.get("cache-control"), "no-store")
                assert.equal(new URL(callback.headers.get("location")!).pathname, "/checkout/result")
                assert.equal(new URL(callback.headers.get("location")!).searchParams.get("orderId"), id)
                const order = await request(`/orders/me/${id}`)
                assert.equal((await order.json()).data.paymentStatus, "paid")
                const entityId = new Types.ObjectId(id)
                assert.equal(await Notification.countDocuments({ entityId, scope: "admin", title: "New order" }), 1)
                await request(`/orders/verify?orderId=${id}&Authority=${data.order.payment.authority}&Status=OK`)
                assert.equal(await Notification.countDocuments({ entityId, user, title: "Order payment confirmed" }), 1)
                const customerNotifications = (await (await request("/notifications/me")).json()).data
                assert.ok(customerNotifications.some((notice: { title: string }) => notice.title === "Order payment confirmed"))
                assert.ok(!customerNotifications.some((notice: { title: string }) => notice.title === "New order"))
                await User.updateOne({ _id: user }, { $set: { role: "ADMIN" } })
                assert.equal((await request(`/orders/admin/${id}`)).status, 200)
                const adminNotifications = (await (await request("/notifications/me")).json()).data
                assert.ok(adminNotifications.some((notice: { title: string; href: string }) => notice.title === "New order" && notice.href.endsWith(id)))
            } finally {
                axios.post = originalPost
                redis.disconnect()
                await new Promise<void>(resolve => server.close(() => resolve()))
            }
        })
    } finally {
        globalThis.fetch = originalFetch
        if (mongoose.connection.name.startsWith("bluetea_order_test_")) await mongoose.connection.dropDatabase()
        await mongoose.disconnect()
    }
})
