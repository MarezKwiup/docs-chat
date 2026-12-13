export interface Source {
    documentId: string;
    documentName: string;
    pageNumber: number;
    content: string;
}

export interface Citation {
    n: number;
    documentId: string;
    documentName: string;
    pageNumber: number;
    snippet: string;
    content: string;
}

// Keep only the citations the answer actually uses.
export function resolveCitations(answer: string, sources: Source[]): { answer: string; citations: Citation[] } {
    const renumber = new Map<number, number>();
    const citations: Citation[] = [];

    const cleaned = answer.replace(/\[(\d+(?:\s*,\s*\d+)*)\]/g, (_match, group: string) => {
        const kept: number[] = [];
        for (const raw of group.split(',')) {
            const original = Number(raw.trim());
            const source = sources[original - 1];
            if (!source) continue;
            let n = renumber.get(original);
            if (n === undefined) {
                n = citations.length + 1;
                renumber.set(original, n);
                citations.push({
                    n,
                    documentId: source.documentId,
                    documentName: source.documentName,
                    pageNumber: source.pageNumber,
                    snippet: snippet(source.content),
                    content: source.content
                });
            }
            if (!kept.includes(n)) kept.push(n);
        }
        return kept.length ? `[${kept.join(', ')}]` : '';
    });

    return { answer: cleaned.replace(/ +([.,;:])/g, '$1').trim(), citations };
}

function snippet(text: string, max = 300): string {
    const flat = text.replace(/\s+/g, ' ').trim();
    return flat.length <= max ? flat : flat.slice(0, max).replace(/\s+\S*$/, '') + '...';
}