import { describe, expect, it } from 'vitest';
import { resolveCitations, type Source } from './citations.js';

const src = (name: string, page: number): Source => ({
    documentId: `id-${name}`,
    documentName: name,
    pageNumber: page,
    content: `content of ${name} page ${page}`,
});
const sources = [src('a.pdf', 1), src('b.pdf', 4), src('c.pdf', 9)];

describe('resolveCitations', () => {
    it('keeps only used sources and renumbers them in order of use', () => {
        const { answer, citations } = resolveCitations('Refunds take 30 days [3]. Fees apply [1].', sources);
        expect(answer).toBe('Refunds take 30 days [1]. Fees apply [2].');
        expect(citations.map((c) => c.documentName)).toEqual(['c.pdf', 'a.pdf']);
    });

    it('drops invented source numbers', () => {
        const { answer, citations } = resolveCitations('Something [7]. Other [2].', sources);
        expect(answer).toBe('Something. Other [1].');
        expect(citations).toHaveLength(1);
        expect(citations[0]!.pageNumber).toBe(4);
    });

    it('handles grouped markers and reuse', () => {
        const { answer, citations } = resolveCitations('X [2, 1]. Y [2].', sources);
        expect(answer).toBe('X [1, 2]. Y [1].');
        expect(citations).toHaveLength(2);
    });
});