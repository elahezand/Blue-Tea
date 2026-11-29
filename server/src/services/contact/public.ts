import type { HydratedDocument } from "mongoose"
import Contact from "../../models/Contact.js"
import type { IUser } from "../../models/User.js"
import type { ContactBody } from "../../schemas/contact.schema.js"

type UserDoc = HydratedDocument<IUser>

/* ---------- Public ---------- */

export const create = async (body: ContactBody, user?: UserDoc) =>
    Contact.create({ ...body, user: user?._id ?? null })
