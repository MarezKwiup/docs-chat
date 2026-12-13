import { chunkPages } from "./chunk.js";
import { embed } from "./embed.js";
import { extractPdfPages } from "./pdf.js";
import { markVersionFailed, saveChunksAndActivate, saveOverview } from "../db/documents.js";
import { generateOverview } from "./overview.js";

export class IngestError extends Error {}

export interface IngestJob {
    userId: string;
    documentId: string;
    versionId: string;
    version: number;
    docName: string;
    buffer: Buffer;
}

export async function ingest(job: IngestJob): Promise<void> {
    const started = Date.now();
    try {
        let pages: string[];
        try {
            pages = await extractPdfPages(job.buffer);
        } catch {
            throw new IngestError('Could not read this PDF. It may be corrupted or password protected.');
        }

        const chunks = chunkPages(pages);
        if (chunks.length === 0) {
            throw new IngestError('No text found in this PDF. It may be a scanned document. Scanned documents are not supported yet.');
        }

        const embeddings = await embed(
            chunks.map((c) => `${job.docName}, page: ${c.pageNumber}\n\n${c.content}`),
            'document'
        );

        await saveChunksAndActivate({
            userId: job.userId,
            documentId: job.documentId,
            versionId: job.versionId,
            version: job.version,
            pageCount: pages.length,
            chunks,
            embeddings
        });

        console.log(`Ingested "${job.docName}" v${job.version}: ${pages.length} pages, ${chunks.length} chunks in ${Date.now() - started}ms`);
        try {
            const overview = await generateOverview(job.docName, chunks, pages.length);
            await saveOverview(job.versionId, overview);
        } catch (err) {
            console.error(`Overview failed for version ${job.versionId}: `, err);
        }
    } catch (err) {
        console.error(`Ingest failed for version ${job.versionId}: `, err);
        const message = err instanceof IngestError ? err.message : 'Processing failed. Please try uploading again.';
        await markVersionFailed(job.versionId, message).catch(() => {});
    }
}