import app from "./app.js"
import { connectDB, disconnectDB } from "./config/db.js"
import { PORT } from "./config/env.js"
import redis from "./config/redis.js"
import Cart from "./models/Cart.js"
import Order from "./models/Order.js"
import { ORDER_SWEEP_INTERVAL, sweepOrders } from "./services/order/sweeper.js"

const start = async () => {
    await connectDB()
    await Promise.all([Cart.createIndexes(), Order.createIndexes()])
    await redis.connect().catch(() => console.warn("Redis is not running: cache and OTP are off"))

    const server = app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`))
    let sweep: Promise<void> | undefined
    const runSweep = () => {
        if (sweep) return
        sweep = sweepOrders().catch(error => console.error("Order sweeper failed", error))
            .finally(() => { sweep = undefined })
    }
    runSweep()
    const sweepTimer = setInterval(runSweep, ORDER_SWEEP_INTERVAL)

    const shutdown = async (signal: string) => {
        console.log(`${signal} received, closing...`)
        server.close()
        clearInterval(sweepTimer)
        await sweep
        await Promise.allSettled([disconnectDB(), redis.quit()])
        process.exit(0)
    }

    process.on("SIGINT", () => void shutdown("SIGINT"))
    process.on("SIGTERM", () => void shutdown("SIGTERM"))
}

start().catch((error) => {
    console.error("Server failed to start", error)
    process.exit(1)
})
