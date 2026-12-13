import type { ErrorRequestHandler, RequestHandler } from "express";
import { z } from 'zod';
import multer from "multer";

export class AppError extends Error {
    constructor(
        public readonly status: number,
        public readonly code: string,
        message: string,
    ) {
        super(message);
        this.name = 'AppError';
    }
}

export const notFound: RequestHandler = (_req, res, next) => {
    next(new AppError(404, 'NOT_FOUND', 'Route not found'));
}

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
    if (err instanceof AppError) {
        console.error(`Error : ${err.code} ${err.message}`);
        res.status(err.status).json({ error: { code: err.code, message: err.message }});
        return;
    }

    if (err instanceof multer.MulterError) {
        const status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
        const message = err.code === 'LIMIT_FILE_SIZE' ? 'File is too large (max 20 MB)' : err.message;
        return res.status(status).json({ error: { code: err.code, message }});
    }

    if (err instanceof z.ZodError) {
        return res.status(400).json({ error: { code: "VALIDATION_ERROR", message: err.issues[0]?.message ?? "Invalid input" } });
    }

    console.error(`Unhandled error : ${err}`);
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Something went wrong' }});
}