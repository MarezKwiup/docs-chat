import { Router } from "express";
import multer from "multer";
import { z } from 'zod';
import { requireAuth } from "../middleware/requireAuth.js";
import { AppError } from "../lib/errors.js";
import { ingest } from "../lib/ingest.js";
import { createVersion, deleteDocument, listDocuments, upsertDocument } from '../db/documents.js';
import { fi } from "zod/locales";

export const documentsRouter = Router();
documentsRouter.use(requireAuth);

export const MAX_FILE_BYTES = 20 * 1024 * 1024;

// Raw file is never written to disk or kept. We only need extracted chunks.
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_FILE_BYTES, files: 1 },
});

const idParam = z.object({ id: z.uuid() });

documentsRouter.post('/', upload.single('file'), async (req, res) => {
    const file = req.file;
    if (!file) throw new AppError(400, 'NO_FILE', 'Attach a PDF in the "file" field');

    if (file.buffer.subarray(0, 5).toString('latin1') !== '%PDF-') {
        throw new AppError(415, 'UNSUPPORTED_TYPE', 'Only PDF files are supported');
    }

    // Multer decodes file names as latin1; re-decode so non-English names survive.
    const name = Buffer.from(file.originalname, 'latin1').toString('utf8').trim().slice(0, 200);
    if (!name) throw new AppError(400, 'BAD_NAME', 'File name is missing');

    const userId = req.userId!;
    const documentId = await upsertDocument(userId, name);
    const version = await createVersion(documentId);

    // Process in the background.
    void ingest({ userId, documentId, versionId: version.id, version: version.version, docName: name, buffer: file.buffer });

    res.status(200).json({
        documentId,
        versionId: version.id,
        version: version.version,
        status: 'processing'
    });
});

documentsRouter.get('/', async (req, res) => {
    res.json(await listDocuments(req.userId!));
});

documentsRouter.delete('/:id', async (req, res) => {
    const { id } = idParam.parse(req.params);
    const deleted = await deleteDocument(req.userId!, id);

    if (!deleted) throw new AppError(404, 'NOT_FOUND', 'Document not found');
    res.status(204).end();
});

