import { describe, expect, it } from 'vitest';
import { chunkPages, normalize, splitText } from './chunk.js';

describe('normalize', () => {
    it('strips NUL bytes and collapses whitespace', () => {
        expect(normalize('a\u0000b   c\n\n\n\nd')).toBe('ab c\n\nd');
    });
});

describe('splitText', () => {
    it('returns short text as one chunk', () => {
        expect(splitText('hello world', 100, 10)).toEqual(['hello world']);
    });

    it('keeps every chunk within the size limit', () => {
        const text = Array.from({ length: 400 }, (_, i) => `word${i}`).join(' ');
        const chunks = splitText(text, 200, 40);
        expect(chunks.length).toBeGreaterThan(1);
        for (const c of chunks) expect(c.length).toBeLessThanOrEqual(200);
    });

    it('overlaps consecutive chunks', () => {
        const text = Array.from({ length: 400 }, (_, i) => `word${i}`).join(' ');
        const [a, b] = splitText(text, 200, 40);
        const lastWordOfA = a!.split(' ').at(-1)!;
        expect(b).toContain(lastWordOfA);
    });

    it('prefers paragraph breaks', () => {
        const text = 'a'.repeat(150) + '\n\n' + 'b'.repeat(150);
        const [first] = splitText(text, 200, 20);
        expect(first).toBe('a'.repeat(150));
    });
});

describe('chunkPages', () => {
    it('never mixes pages and numbers pages from 1', () => {
        const chunks = chunkPages(['page one text', '', 'page three text']);
        expect(chunks.map((c) => c.pageNumber)).toEqual([1, 3]);
        expect(chunks.map((c) => c.chunkIndex)).toEqual([0, 1]);
    });
});