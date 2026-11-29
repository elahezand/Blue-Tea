import type { NextFunction, Request, Response } from "express"
import * as dashboardServiceUser from "../services/dashboard/user.js"
import * as dashboardServiceAdmin from "../services/dashboard/admin.js"
import { getUser } from "../utils/request.js"
import { send } from "../utils/response.js"

export const getMyDashboard = async (req: Request, res: Response, next: NextFunction) => {
    try {
        send(res, await dashboardServiceUser.getUserDashboard(getUser(req)._id))
    } catch (error) {
        next(error)
    }
}

export const getAdminDashboard = async (_req: Request, res: Response, next: NextFunction) => {
    try {
        send(res, await dashboardServiceAdmin.getAdminDashboard())
    } catch (error) {
        next(error)
    }
}
