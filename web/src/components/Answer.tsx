'use client';

import { useState } from "react";
import ReactMarkdown from 'react-markdown';
import type { Citation } from "@/lib/api";

// Renders an answer with clickable [n] citation markers.
export function Answer({ text, citations }: { text: string; citations: Citation[] }) {
    const [open, setOpen] = useState<number | null>(null);

    // Turn "[1, 2]" into markdown links "[1](#cite-1), [2](#cite-2)" so the
    // markdown renderer hands them to our custom link component.
    const linked = text.replace(/\[(\d+(?:\s*,\s*\d+)*)\]/g, (_m, group: string) =>
        group
        .split(",")
        .map((n) => `[${n.trim()}](#cite-${n.trim()})`)
        .join(""),
    );

    return (
        <div>
            <div className="prose-answer text-sm leading-relaxed text-zinc-800">
                <ReactMarkdown
                    components={{
                        a: ({ href, children }) => {
                            const n = Number(href?.replace("#cite-", ""));
                            if (!href?.startsWith("#cite-") || !citations.some((c) => c.n === n)) return <span>{children}</span>;
                            return (
                                <button
                                    type="button"
                                    onClick={() => setOpen(open === n ? null : n)}
                                    className={`mx-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded px-1 align-baseline text-[11px] font-semibold ${
                                        open === n ? "bg-zinc-900 text-white" : "bg-zinc-200 text-zinc-800 hover:bg-zinc-300"
                                    }`}
                                    aria-label={`Show source ${n}`}
                                >
                                    {n}
                                </button>
                            );
                    },
                }}>
                    {linked}
                </ReactMarkdown>
            </div>

            {citations.length > 0 && (
                <div className="mt-3 space-y-1.5">
                    <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">Sources</p>
                    {citations.map((c) => (
                        <div key={c.n} className="rounded-md border border-zinc-200 bg-white">
                            <button
                                type="button"
                                onClick={() => setOpen(open === c.n ? null : c.n)}
                                className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs"
                            >
                                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded bg-zinc-200 px-1 font-semibold text-zinc-800">
                                    {c.n}
                                </span>
                                <span className="truncate font-medium text-zinc-800">{c.documentName}</span>
                                <span className="shrink-0 text-zinc-500">page {c.pageNumber}</span>
                                <span className="ml-auto shrink-0 text-zinc-400">{open === c.n ? 'Hide' : 'Show passage'}</span>
                            </button>
                            {open === c.n && (
                                <p className="whitespace-pre-wrap border-t border-zinc-100 px-3 py-2 text-xs leading-relaxed text-zinc-600">
                                    {c.content}
                                </p>
                            )}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}