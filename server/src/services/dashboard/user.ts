import type { Types } from "mongoose"
import Order, { type OrderStatus } from "../../models/Order.js"
import Reservation from "../../models/Reservation.js"
import Ticket from "../../models/Ticket.js"
import { dayKey } from "./shared.js"

const ACTIVE: OrderStatus[] = ["created", "pending", "paid", "processing", "shipped"]

/* ---------- User ---------- */

export const getUserDashboard = async (userId: Types.ObjectId) => {
    const [orders, activeOrders, tickets, openTickets, nextReservation] = await Promise.all([
        Order.countDocuments({ user: userId }),
        Order.countDocuments({ user: userId, status: { $in: ACTIVE } }),
        Ticket.countDocuments({ user: userId, parent: null }),
        Ticket.countDocuments({ user: userId, parent: null, status: "open" }),
        Reservation.findOne({ user: userId, status: "confirmed", date: { $gte: dayKey(new Date()) } })
            .sort({ date: 1, time: 1 })
            .select("date time guests")
            .lean(),
    ])

    return {
        orders: { total: orders, active: activeOrders },
        tickets: { total: tickets, open: openTickets },
        nextReservation,
    }
}
