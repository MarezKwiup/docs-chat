'use client';

import { useRef, useState, type ChangeEvent } from "react";
import { api, type DocumentItem } from '@/lib/api';

const MAX_BYTES = 20 * 1024 * 1024;

interface Props {
    documents: DocumentItem[];
    selectedIds: string[];
    onToggleSelect: (id: string) => void;
    onChanged: () => void;
    onAsk: (question: string) => void;
}

export function DocumentPanel({ documents, selectedIds, onToggleSelect, onChanged, onAsk}: Props) {
    const inputRef = useRef<HTMLInputElement>(null);
    const [uploading, setUploading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [expanded, setExpanded] = useState<string | null>(null);
    const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

    async function onFile(e: ChangeEvent<HTMLInputElement>) {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;
        setError(null);
        if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
            setError('Only PDF files are supported.');
            return;
        }
        if (file.size > MAX_BYTES) {
            setError('File is too large (max 20 MB).');
            return;
        }
        setUploading(true);
        try {
            await api.uploadDocument(file);
            onChanged();
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Upload failed');
        } finally {
            setUploading(false);
        }
    }

    async function onDelete(id: string) {
        setError(null);
        try {
            await api.deleteDocument(id);
            setConfirmDelete(null);
            onChanged();
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Delete failed');
        }
    }

    return (
        <aside className="flex h-full flex-col border-r border-zinc-200 bg-zinc-50">
            <div className="border-b border-zinc-200 p-4">
                <input ref={inputRef} type="file" accept="application/pdf,.pdf" className="hidden" onChange={onFile} />
                <button
                    type="button"
                    disabled={uploading}
                    onClick={() => inputRef.current?.click()}
                    className="w-full rounded-md bg-zinc-900 px-3 py-2 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-50"
                >
                    { uploading ? 'Uploading...' : 'Upload PDF'}
                </button>
                <p className="mt-2 text-xs text-zinc-500">
                    PDF, upto 20 MB. Uploading a file with the same name replaces the old version.
                </p>
                { error && <p className="mt-2 rounded-md bg-red-50 px-2 py-1.5 text-xs text-red-700">{error}</p>}
            </div>

            <div className="flex-1 overflow-y-auto p-2">
                {documents.length === 0 && (
                    <p className="p-3 text-sm text-zinc-500">No documents yet. Upload a PDF to start asking questions.</p>
                )}

                {documents.length > 0 && (
                    <p className="px-2 pb-2 pt-1 text-xs text-zinc-500">
                        {selectedIds.length === 0
                        ? 'Searching all documents. Tick documents to search only those.'
                        : `Searching ${selectedIds.length} selected document${selectedIds.length > 1 ? 's' : ''}.`}
                    </p>
                )}

                <ul className="space-y-1">
                    {documents.map((doc) => (
                        <li key={doc.id} className="rounded-md border border-zinc-200 bg-white">
                            <div className="flex items-start gap-2 p-2.5">
                                <input
                                    type="checkbox"
                                    className="mt-1"
                                    disabled={doc.status !== 'ready'}
                                    checked={selectedIds.includes(doc.id)}
                                    onChange={() => onToggleSelect(doc.id)}
                                    aria-label={`Search only in ${doc.name}`}
                                />
                                <button 
                                    type="button"
                                    onClick={() => setExpanded(expanded === doc.id ? null : doc.id)}
                                    className="min-w-0 flex-1 text-left"
                                >
                                    <p className="truncate text-sm font-medium text-zinc-900" title={doc.name}>
                                        {doc.name}
                                    </p>
                                    <p className="text-xs text-zinc-500">
                                        <StatusLabel doc={doc} />
                                    </p>
                                </button>
                                {confirmDelete === doc.id ? (
                                    <span className="flex shrink-0 gap-1 text-xs">
                                        <button type="button" onClick={() => onDelete(doc.id)} className="rounded bg-red-600 px-2 py-1 text-white">
                                            Delete
                                        </button>
                                        <button type="button" onClick={() => setConfirmDelete(null)} className="rounded px-2 py-1 text-zinc-600">
                                            Cancel
                                        </button>
                                    </span>
                                ) : (
                                    <button
                                        type="button"
                                        onClick={() => setConfirmDelete(doc.id)}
                                        className="shrink-0 rounded px-1.5 py-1 text-xs text-zinc-400 hover:bg-zinc-100 hover:text-red-600"
                                        aria-label={`Delete ${doc.name}`}
                                    >
                                        Delete
                                    </button>
                                )}
                            </div>

                            {confirmDelete === doc.id && (
                                <p className="border-t border-zinc-100 px-3 py-2 text-xs text-zinc-600">
                                    This permanently deletes the document and everything extracted from it.
                                </p>
                            )}

                            {expanded === doc.id && doc.status === 'failed' && (
                                <p className="border-t border-zinc-100 px-3 py-2 text-xs text-red-700">{doc.error}</p>
                            )}

                            {expanded === doc.id && doc.status === 'ready' && (
                                <Overview doc={doc} onAsk={onAsk} />
                            )}
                        </li>
                    ))}
                </ul>
            </div>
        </aside>
    );
}

function StatusLabel({ doc }: { doc: DocumentItem }) {
    if (doc.status === 'processing') return <span className="text-amber-600">Processing...</span>;
    if (doc.status === 'failed') return <span className="text-red-600">Failed. Click for details</span>;
    const pages = doc.page_count === 1 ? '1 page' : `${doc.page_count} pages`;
    return (
        <span>
            {pages} * v{doc.version}
        </span>
    );
}

function Overview({ doc, onAsk }: { doc: DocumentItem; onAsk: (q: string) => void }) {
    if (!doc.summary) {
        return <p className="border-t border-zinc-100 px-3 py-2 text-s text-zinc-500">Preparing an overview...</p>;
    }
    return (
        <div className="space-y-2 border-t border-zinc-100 px-3 py-2 text-xs text-zinc-700">
            <p>{doc.summary}</p>
            {doc.key_points && doc.key_points.length > 0 && (
                <ul className="list-disc space-y-1 pl-4">
                {doc.key_points.map((p, i) => (
                    <li key={i}>
                    {p.text} <span className="text-zinc-400">(p. {p.page})</span>
                    </li>
                ))}
                </ul>
            )}
            {doc.suggested_questions && doc.suggested_questions.length > 0 && (
                <div className="space-y-1">
                    <p className="font-medium text-zinc-500">Try asking</p>
                    {doc.suggested_questions.map((q) => (
                        <button
                            key={q}
                            type="button"
                            onClick={() => onAsk(q)}
                            className="block w-full rounded border border-zinc-200 px-2 py-1 text-left hover:bg-zinc-50"
                        >
                            {q}
                        </button>
                    ))}
                </div>
            )}
            <p className="text-zinc-400">Overview generated by AI from the document. Check key facts against pages cited.</p>
        </div>
    );
}