import { Router } from 'express';
import { z } from 'zod';
import { createUser, findUserByEmail, findUserById } from '../db/queries.js';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { AppError } from '../lib/errors.js';
import { requireAuth } from '../middleware/requireAuth.js';

export const authRouter = Router();

const SALT_ROUNDS = 12;

export const signupSchema = z.object({
    email: z.email(),
    password: z.string().min(8),
});

export const loginSchema = z.object({
    email: z.email(),
    password: z.string().min(1),
});

// Signup
authRouter.post('/signup', async (req, res) => {
    try {
        const { email, password } = signupSchema.parse(req.body);
        const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

        const user = await createUser(email, passwordHash);

        const token = jwt.sign({ sub: user.id }, process.env.JWT_SECRET!, { expiresIn: '7d' });
        res.cookie("token", token, {
            httpOnly: true,
            sameSite: "lax",
            secure: process.env.NODE_ENV === 'production',
            maxAge: 7 * 24 * 60 * 60 * 1000,
        })

        return res.status(201).json(user);
    } catch (err: any) {
        if (err.code === "23505") throw new AppError(409, "EMAIL_IN_USE", "Email already registered");
        throw err;
    }
});

authRouter.post('/login', async (req, res) => { 
    const { email, password } = loginSchema.parse(req.body);

    const user = await findUserByEmail(email);

    if (!user) throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid credentials');
    const { password_hash } = user;

    const valid = await bcrypt.compare(password, password_hash);
    if (!valid) throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid credentials');

    const token = jwt.sign({ sub: user.id }, process.env.JWT_SECRET!, { expiresIn: '7d' });
    
    res.cookie("token", token, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === 'production',
        maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    return res.json({
        id: user.id,
        email: user.email
    });
});

authRouter.post('/logout', (_req, res) => { res.clearCookie('token'); res.status(204).end(); });
authRouter.get('/me', requireAuth, async (req, res) => {
    const user = await findUserById(req.userId!);
    if (!user) throw new AppError(401, 'UNAUTHORIZED', 'User not found');
    res.json(user);
});






