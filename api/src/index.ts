import 'dotenv/config';
import express from 'express';
import cookieParser from 'cookie-parser';
import { authRouter } from './routes/auth.js';
import { documentsRouter } from './routes/documents.js';
import { chatRouter } from './routes/chat.js';
import { errorHandler, notFound } from './lib/errors.js';
import { failInterruptedVersions } from './db/documents.js';

const REQUIRED_ENV = ['JWT_SECRET', 'DATABASE_URL', 'VOYAGE_API_KEY', 'ANTHROPIC_API_KEY'];
const missing = REQUIRED_ENV.filter((key) => !process.env[key]);
if (missing.length) throw new Error(`Missing env vars: ${missing.join(', ')}`);

const PORT = Number(process.env.PORT ?? 4000);

const app = express();
app.use(express.json());
app.use(cookieParser());

app.get('/api/health', (_req, res) => { res.json({ ok: true }); });
app.use('/api/auth', authRouter);
app.use('/api/documents', documentsRouter);
app.use('/api/chat', chatRouter);
app.use(notFound);
app.use(errorHandler);

const interrupted = await failInterruptedVersions();
if (interrupted) console.log(`Marked ${interrupted} interrupted upload(s) as failed`);

app.listen(PORT, () => {
    console.log(`Server listening on PORT: ${PORT}`);
});