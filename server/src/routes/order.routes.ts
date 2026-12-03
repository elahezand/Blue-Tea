import { Router } from "express"
import * as user from "../controllers/order/user.js"
import * as publicOrder from "../controllers/order/public.js"
import * as adminOrder from "../controllers/order/admin.js"
import { auth, requireRole } from "../middlewares/auth.js"
import { byUser, rateLimit } from "../middlewares/rateLimit.js"
import { validate } from "../middlewares/validate.js"
import { validateId } from "../middlewares/validateId.js"
import { adminListQuery, listQuery } from "../schemas/common.schema.js"
import { cancelItemSchema, cancelOrderSchema, createOrderSchema, deliveryEstimateSchema, paymentCallbackQuery, shipOrderSchema } from "../schemas/order.schema.js"

const router = Router()
const admin = [auth, requireRole("ADMIN")]

router.get(["/verify", "/payment/callback"], publicOrder.tracePaymentCallback, validate({ query: paymentCallbackQuery }), publicOrder.paymentCallback)

router.post("/checkout", auth, rateLimit({ name: "create-order", max: 10, windowSec: 600, key: byUser }), validate({ body: createOrderSchema }), user.checkout)
router.get(["/me", "/my"], auth, validate({ query: listQuery }), user.getMyOrders)
router.get("/me/wallet", auth, user.getMyWallet)
router.get("/me/:id", auth, validateId(), user.getMyOrder)
router.patch("/me/cancel/:id", auth, validateId(), validate({ body: cancelOrderSchema }), user.cancelMyOrder)
router.patch("/me/delivered/:id", auth, validateId(), user.confirmDelivered)

router.get("/admin", ...admin, validate({ query: adminListQuery }), adminOrder.getAdminOrders)
router.get("/admin/:id", ...admin, validateId(), adminOrder.getAdminOrder)
router.patch("/ship/:id", ...admin, validateId(), validate({ body: shipOrderSchema }), adminOrder.shipOrder)
router.patch("/admin/:id/delivery-estimate", ...admin, validateId(), validate({ body: deliveryEstimateSchema }), adminOrder.updateDeliveryEstimate)
router.patch("/admin/:id/check-refund", ...admin, validateId(), adminOrder.checkRefund)
router.patch("/cancel/:id", ...admin, validateId(), validate({ body: cancelOrderSchema }), adminOrder.cancelOrder)
router.patch("/cancel-item/:id", ...admin, validateId(), validate({ body: cancelItemSchema }), adminOrder.cancelOrderItem)
router.get("/:id", auth, validateId(), user.getMyOrder)
router.post("/:id/cancel", auth, validateId(), validate({ body: cancelOrderSchema }), user.cancelMyOrder)
router.patch("/:id/confirm-delivery", auth, validateId(), user.confirmDelivered)

export const adminOrderRoutes = Router()
adminOrderRoutes.use(...admin)
adminOrderRoutes.get("/", validate({ query: adminListQuery }), adminOrder.getAdminOrders)
adminOrderRoutes.get("/:id", validateId(), adminOrder.getAdminOrder)
adminOrderRoutes.patch("/:id/ship", validateId(), validate({ body: shipOrderSchema }), adminOrder.shipOrder)
adminOrderRoutes.patch("/:id/delivery-estimate", validateId(), validate({ body: deliveryEstimateSchema }), adminOrder.updateDeliveryEstimate)
adminOrderRoutes.post("/:id/cancel", validateId(), validate({ body: cancelOrderSchema }), adminOrder.cancelOrder)
adminOrderRoutes.patch("/:id/check-refund", validateId(), adminOrder.checkRefund)

export default router
