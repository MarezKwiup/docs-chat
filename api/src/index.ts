import 'dotenv/config';
import express from 'express';
import cookieParser from 'cookie-parser';
import { authRouter } from './routes/auth.js';
import { errorHandler, notFound } from './lib/errors.js';

if (!process.env.JWT_SECRET || !process.env.DATABASE_URL) throw new Error('Missing env vars');
const PORT = Number(process.env.PORT ?? 4000);

const app = express();
app.use(express.json());
app.use(cookieParser());

app.use('/api/auth', authRouter);
app.use(notFound);
app.use(errorHandler);

app.listen(PORT, () => {
    console.log(`Server listening on PORT: ${PORT}`)
})