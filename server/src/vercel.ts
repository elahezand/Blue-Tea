import app from "./app.js"
import { connectDB } from "./config/db.js"
import Cart from "./models/Cart.js"
import Order from "./models/Order.js"
import redis from "./config/redis.js"

let initialized: Promise<void> | undefined

const initialize = () => {
    if (!initialized) {
        initialized = (async () => {
            await connectDB()
            await Promise.all([Cart.createIndexes(), Order.createIndexes()])
            await redis.connect().catch(() => {
                console.warn("Redis is not running")
            })
        })().catch(error => {
            initialized = undefined
            throw error
        })
    }
    return initialized
}

export default async function handler(req: any, res: any) {
    try {
        await initialize()
        return app(req, res)
    } catch (error) {
        console.error("Server initialization failed", error)
        return res.status(500).json({
            success: false,
            message: "Server error"
        })
    }
}