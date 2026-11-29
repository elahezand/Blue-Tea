import type { NextFunction, Request, Response } from "express"
import type { AdminUserListQuery, BanUserBody, CreateUserBody, ProfileBody } from "../schemas/user.schema.js"
import * as userServiceProfile from "../services/user/profile.js"
import * as userServiceAdmin from "../services/user/admin.js"
import { getUser } from "../utils/request.js"
import { send, sendList, sendMessage } from "../utils/response.js"

type IdParams = { id: string }

export const getProfile = async (req: Request, res: Response, next: NextFunction) => {
    try {
        send(res, userServiceProfile.getProfile(getUser(req)))
    } catch (error) {
        next(error)
    }
}

export const updateProfile = async (req: Request<{}, any, ProfileBody>, res: Response, next: NextFunction) => {
    try {
        send(res, await userServiceProfile.updateProfile(getUser(req)._id, req.body, req.file))
    } catch (error) {
        next(error)
    }
}

export const getUsers = async (req: Request<{}, any, any, AdminUserListQuery>, res: Response, next: NextFunction) => {
    try {
        const { data, pagination } = await userServiceAdmin.listAdmin(req.query)
        sendList(res, data, pagination)
    } catch (error) {
        next(error)
    }
}

export const getBannedUsers = async (req: Request<{}, any, any, AdminUserListQuery>, res: Response, next: NextFunction) => {
    try {
        const { data, pagination } = await userServiceAdmin.listAdmin({ ...req.query, status: "banned" })
        sendList(res, data, pagination)
    } catch (error) {
        next(error)
    }
}

export const createUser = async (req: Request<{}, any, CreateUserBody>, res: Response, next: NextFunction) => {
    try {
        send(res, await userServiceAdmin.create(req.body), 201)
    } catch (error) {
        next(error)
    }
}

export const banUser = async (req: Request<IdParams, any, BanUserBody>, res: Response, next: NextFunction) => {
    try {
        send(res, await userServiceAdmin.ban(getUser(req)._id, req.params.id, req.body.reason))
    } catch (error) {
        next(error)
    }
}

export const unbanUser = async (req: Request<IdParams>, res: Response, next: NextFunction) => {
    try {
        send(res, await userServiceAdmin.unban(req.params.id))
    } catch (error) {
        next(error)
    }
}

export const removeUser = async (req: Request<IdParams>, res: Response, next: NextFunction) => {
    try {
        await userServiceAdmin.remove(getUser(req)._id, req.params.id)
        sendMessage(res, "User deleted")
    } catch (error) {
        next(error)
    }
}
