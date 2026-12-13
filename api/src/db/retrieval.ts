import { toSql } from "pgvector";
import { pool } from "./pool.js";

export interface RetrievedChunk {
    id: string;
    content: string;
    page_number: number;
    document_id: string;
    document_name: string;
    similarity: number;
    keyword_hit: boolean;
}

/**
 * Hybrid search: vector similarity + Postgres full-text search, merged with
 * reciprocal rank fusion (RRF). Vectors catch meaning ("can I get my money
 * back" -> refund policy); keywords catch exact terms embeddings are bad at
 * (clause 7.2, SKU-4471, a person's name).
 *
 * Privacy: c.user_id = $1 is the first filter, and the user id always comes
 * from the session, never from the request body.
 * Versioning: only chunks of 'ready' versions are searched.
 */

export async function hybridSearch(args: {
    userId: string;
    queryEmbedding: number[];
    queryText: string;
    documentIds: string[] | null;
    limit: number;
}): Promise<RetrievedChunk[]> {
    const { userId, queryEmbedding, queryText, documentIds, limit } = args;
    const result = await pool.query<RetrievedChunk>(
        `WITH live AS (
             SELECT c.id, c.content, c.page_number, c.embedding, c.content_tsv,
                    d.id AS document_id, d.name AS document_name
             FROM chunks c
             JOIN document_versions v ON v.id = c.version_id
             JOIN documents d ON d.id = v.document_id
             WHERE c.user_id = $1
               AND v.status = 'ready'
               AND ($4::uuid[] IS NULL OR d.id = ANY($4::uuid[]))
         ),
         vec AS (
             SELECT id, ROW_NUMBER() OVER (ORDER BY embedding <=> $2::vector) AS rnk
             FROM live
             ORDER BY embedding <=> $2::vector
             LIMIT 30
         ),
         kw AS (
             SELECT id, ROW_NUMBER() OVER (ORDER BY ts_rank_cd(content_tsv, q) DESC) AS rnk
             FROM live, websearch_to_tsquery('english', $3) q
             WHERE content_tsv @@ q
             ORDER BY ts_rank_cd(content_tsv, q) DESC
             LIMIT 30
         )
         SELECT l.id, l.content, l.page_number, l.document_id, l.document_name,
                1 - (l.embedding <=> $2::vector) AS similarity,
                (kw.id IS NOT NULL) AS keyword_hit
         FROM live l
         LEFT JOIN vec ON vec.id = l.id
         LEFT JOIN kw ON kw.id = l.id
         WHERE vec.id IS NOT NULL OR kw.id IS NOT NULL
         ORDER BY COALESCE(1.0 / (60 + vec.rnk), 0) + COALESCE(1.0 / (60 + kw.rnk), 0) DESC
         LIMIT $5`,
        [userId, toSql(queryEmbedding), queryText, documentIds, limit]
    );
    return result.rows.map((r) => ({ ...r, similarity: Number(r.similarity) }));
}

export async function countReadyDocuments(userId: string): Promise<number> {
    const result = await pool.query<{ count: string }>(
        `SELECT count(DISTINCT d.id) AS count
        FROM documents d JOIN document_versions v ON v.document_id = d.id
        WHERE d.user_id = $1 AND v.status = 'ready'`,
        [userId]
    );
    return Number(result.rows[0]!.count);
}