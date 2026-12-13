import { toSql } from "pgvector";
import { pool } from "./pool.js";
import type { Chunk } from "../lib/chunk.js";

export interface DocumentListRow {
    id: string;
    name: string;
    version: number;
    status: 'processing' | 'ready' | 'failed';
    page_count: number | null;
    error: string | null;
    created_at: Date;
    summary: string | null;
    key_points: { text: string; page: number }[] | null;
    suggested_questions: string[] | null;
}

// Returns document id, creating document if this name is new.
export async function upsertDocument(userId: string, name: string): Promise<string> {
    const result = await pool.query<{id: string}>(
        `INSERT INTO documents (user_id, name) VALUES ($1, $2)
        ON CONFLICT (user_id, name) DO UPDATE SET name = EXCLUDED.name
        RETURNING id`,
        [userId, name]
    );
    return result.rows[0]!.id;
}

export async function createVersion(documentId: string): Promise<{id: string; version: number}> {
    const result = await pool.query<{ id: string; version: number}>(
        `INSERT INTO document_versions (document_id, version, status)
        VALUES ($1, COALESCE((SELECT MAX(version) FROM document_versions WHERE document_id = $1), 0) + 1, 'processing')
        RETURNING id, version`,
        [documentId]
    );
    return result.rows[0]!;
}

export async function listDocuments(userId: string): Promise<DocumentListRow[]> {
    const result = await pool.query<DocumentListRow>(
        `SELECT d.id, d.name, v.version, v.status, v.page_count, v.error, v.created_at, v.summary, v.key_points, v.suggested_questions
        FROM documents d
        JOIN LATERAL(
            SELECT * FROM document_versions WHERE document_id = d.id ORDER BY version DESC LIMIT 1
        ) v ON true
        WHERE d.user_id = $1
        ORDER BY v.created_at DESC`,
        [userId]
    );
    return result.rows;
}

// Hard delete. Versions and chunks are delete as with ON DELETE CASCADE.
export async function deleteDocument(userId: string, documentId: string): Promise<boolean> {
    const result = await pool.query(
        `DELETE FROM documents WHERE id = $1 AND user_id = $2 RETURNING id`,
        [documentId, userId]
    );
    return (result.rowCount ?? 0) > 0;
}

// Stores chunks and makes this version the live one in a single transaction.

const INSERT_BATCH = 100;

export async function saveChunksAndActivate(args: {
    userId: string;
    documentId: string;
    versionId: string;
    version: number;
    pageCount: number;
    chunks: Chunk[];
    embeddings: number[][];
}): Promise<void> {
    const { userId, documentId, versionId, version, pageCount, chunks, embeddings } = args;
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        for (let i = 0; i < chunks.length; i += INSERT_BATCH) {
            const rows: string[] = [];
            const params: unknown[] = [];
            chunks.slice(i, i + INSERT_BATCH).forEach((c, j) => {
                const b = j * 6;
                rows.push(`($${b + 1}, $${b + 2}, $${b + 3}, $${b + 4}, $${b + 5}, $${b + 6})`);
                params.push(versionId, userId, c.pageNumber, c.chunkIndex, c.content, toSql(embeddings[i + j]!));
            });
            await client.query(
                `INSERT INTO chunks (version_id, user_id, page_number, chunk_index, content, embedding)
                VALUES ${rows.join(', ')}`,
                params
            );
        }

        await client.query(
            `UPDATE document_versions SET status = 'ready', page_count = $2 WHERE id = $1`,
            [versionId, pageCount]
        );

        // Delete older version
        await client.query(
            `DELETE FROM document_versions WHERE document_id = $1 AND version < $2`,
            [documentId, version]
        );

        await client.query('COMMIT');
    } catch (err) {
        await client.query('ROLLBACK');
        throw err;
    } finally {
        client.release();
    }
}

export async function markVersionFailed(versionId: string, error: string): Promise<void> {
    await pool.query(
        `UPDATE document_versions SET status = 'failed', error = $2 WHERE id = $1`,
        [versionId, error]
    );
}

/**
 * Ingestion runs in-process, so a restart kills any job in flight.
 * With a single API instance, anything still "processing" at startup is dead.
 */
export async function failInterruptedVersions(): Promise<number> {
    const result = await pool.query(
        `UPDATE document_versions
        SET status = 'failed', error = 'Processing was interrupted. Please upload the file again.'
        WHERE status = 'processing'`
    );
    return result.rowCount ?? 0;
}

export async function saveOverview(
    versionId: string,
    overview: { summary: string; keyPoints: { text: string; page: number }[]; questions: string[] }
): Promise<void> {
    await pool.query(
        `UPDATE document_versions
        SET summary = $2, key_points = $3::jsonb, suggested_questions = $4::jsonb
        WHERE id = $1`,
        [versionId, overview.summary, JSON.stringify(overview.keyPoints), JSON.stringify(overview.questions)]
    );
}





