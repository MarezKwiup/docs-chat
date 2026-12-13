export interface Chunk {
    pageNumber: number;
    chunkIndex: number;
    content: string;
}

export const CHUNK_SIZE = 1000;
export const CHUNK_OVERLAP = 150;

// Splits pages into overlapping chunks. Chunk boundary is one page.
export function chunkPages(pages: string[], size = CHUNK_SIZE, overlap = CHUNK_OVERLAP): Chunk[] {
    const chunks: Chunk[] = [];
    let chunkIndex = 0;
    pages.forEach((raw, i) => {
        const text = normalize(raw);
        if (!text) return;
        for (const content of splitText(text, size, overlap)) {
            chunks.push({ pageNumber: i + 1, chunkIndex: chunkIndex++, content });
        }
    });
    return chunks;
}

export function normalize(text: string): string {
    return text
        .replace(/\u0000/g, '')
        .replace(/\r/g, '')
        .replace(/[ \t]+/g, ' ')
        .replace(/ *\n */g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
}

const SEPARATORS = ['\n\n', '\n', '. ', ' '];

export function splitText(text: string, size: number, overlap: number): string[] {
    if (text.length <= size) return [text];

    const out: string[] = [];
    let start = 0;
    while (start < text.length) {
        let end = Math.min(start + size, text.length)

        if (end < text.length) {
            const window = text.slice(start, end);
            const minBreak = Math.floor(size * 0.6);
            for (const sep of SEPARATORS) {
                const pos = window.lastIndexOf(sep);
                if (pos >= minBreak) {
                    end = start + pos + sep.length;
                    break;
                }
            }
        }

        const piece = text.slice(start, end).trim();
        if (piece) out.push(piece);
        if (end >= text.length) break;

        let next = end - overlap;
        const space = text.indexOf(' ', next);
        if (space !== -1 && space < end) next = space + 1;
        start = Math.max(next, start + 1);
    }
    return out;
}