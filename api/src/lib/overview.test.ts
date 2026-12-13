import { describe, expect, it } from 'vitest';
import { sampleChunks } from './overview.js';
import type { Chunk } from './chunk.js';

const make = (n: number, len: number): Chunk[] =>
    Array.from({ length: n }, (_, i) => ({ pageNumber: i + 1, chunkIndex: i, content: 'x'.repeat(len) }));

describe('sampleChunks', () => {
    it('keeps everything when the document is small', () => {
        expect(sampleChunks(make(5, 100), 1000)).toHaveLength(5);
    });

    it('samples evenly across a long document, including the start and the back half', () => {
        const picked = sampleChunks(make(100, 1000), 10_000);
        expect(picked).toHaveLength(10);
        expect(picked[0]!.pageNumber).toBe(1);
        expect(picked.at(-1)!.pageNumber).toBeGreaterThan(80);
    });
});