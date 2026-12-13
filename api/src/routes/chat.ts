import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/requireAuth.js';
import { answerQuestion } from '../lib/answer.js';

export const chatRouter = Router();
chatRouter.use(requireAuth);

const chatSchema = z.object({
    question: z.string().trim().min(1).max(2000),
    // The client sends recent turns; the server stores no chat history.
    history: z
        .array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().max(8000) }))
        .max(20)
        .default([]),
    // Optional: limit the search to some documents.
    documentIds: z.array(z.uuid()).max(100).optional(),
});

chatRouter.post('/', async (req, res) => {
    const { question, history, documentIds } = chatSchema.parse(req.body);
    const result = await answerQuestion({
        userId: req.userId!,
        question,
        history,
        documentIds: documentIds?.length ? documentIds : null,
    });
    res.json(result);
});