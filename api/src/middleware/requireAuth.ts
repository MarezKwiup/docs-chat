import type { RequestHandler } from "express";
import jwt, { type JwtPayload } from 'jsonwebtoken';
import { AppError } from "../lib/errors.js";

export const requireAuth: RequestHandler = (req, _res, next) => {
    const token = req.cookies?.token;
    if (!token) throw new AppError(401, "UNAUTHORIZED", "Not logged in");
    try {
        const payload = jwt.verify(token, process.env.JWT_SECRET!) as JwtPayload;
        req.userId = payload.sub!;
    } catch {
        throw new AppError(401, "UNAUTHORIZED", "Invalid or expired session");
    }
    next();
}