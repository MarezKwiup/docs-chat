import { it } from "node:test";
import { extractTextItems, getDocumentProxy } from "unpdf";

/**
 * Extracts text page by page, rebuilding lines from item positions.
 * Group text items into lines by y position, sort each line by x position
 * and put " | " between items with wide horizontal gap.
 */

export async function extractPdfPages(buffer: Buffer): Promise<string[]> {
    const pdf = await getDocumentProxy(new Uint8Array(buffer));
    const { items } = await extractTextItems(pdf);
    return items.map(pageItemsToText);
}

type Item = { str: string; x: number; y: number; width: number; fontSize: number };

function pageItemsToText(pageItems: Item[]): string {
    const items = pageItems.filter((it) => it.str.trim() !== '');
    if (items.length === 0) return '';

    items.sort((a, b) => b.y - a.y || a.x - b.x);

    const lines: Item[][] = [];
    for (const item of items) {
        const line = lines[lines.length - 1];
        const tolerance = Math.max(2, item.fontSize * 0.5);
        if (line && Math.abs(line[0]!.y - item.y) <= tolerance) line.push(item);
        else lines.push([item]);
    }

    const out: string[] = [];
    let prevY: number | null = null;
    let prevSize = 0;
    for (const line of lines) {
        line.sort((a, b) => a.x - b.x);
        let text = '';
        let prevEnd: number | null = null;
        for (const item of line) {
            if (prevEnd !== null) {
                const gap = item.x - prevEnd;
                const size = item.fontSize || 10;
                if (gap > size * 0.8) text += ' | ';
                else if (gap > size * 0.15) text += ' ';
            }
            text += item.str;
            prevEnd = item.x + item.width;
        }
        const y = line[0]!.y;
        if (prevY !== null && prevY - y > prevSize * 1.8) out.push('');
        out.push(text.trim());
        prevY = y;
        prevSize = line[0]!.fontSize || 10;
    }
    return out.join('\n');
}