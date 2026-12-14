'use client';

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { api, ApiError, type DocumentItem, type User } from '@/lib/api';
import { DocumentPanel } from "./DocumentPanel";
import { ChatPanel } from "./ChatPanel";

export function Workspace() {
    const router = useRouter();
    const [user, setUser] = useState<User | null>(null);
    const [documents, setDocuments] = useState<DocumentItem[]>([]);
    const [selectedIds, setSelectedIds] = useState<string[]>([]);
    const [pendingQuestion, setPendingQuestion] = useState<string | null>(null);

    const loadDocuments = useCallback(async () => {
        try {
            const docs = await api.listDocuments();
            setDocuments(docs);
            // Drop selections for documents that were deleted or are no longer ready.
            setSelectedIds((ids) => ids.filter((id) => docs.some((d) => d.id === id && d.status === 'ready')));
        } catch (err) {
            if (err instanceof ApiError && err.status === 401) router.replace('/login');
        }
    }, [router]);

    useEffect(() => {
        api
            .me()
            .then((u) => {
                setUser(u);
                void loadDocuments();
            })
            .catch(() => router.replace('/login'));
    }, [loadDocuments, router]);

    // Poll while something is being processed or its overview is being generated.
    useEffect(() => {
        const busy = documents.some(
            (d) =>
                d.status === 'processing' ||
            (   (d.status === 'ready' && !d.summary && Date.now() - Date.parse(d.created_at) < 120_000)),
        );
        if (!busy) return;
        const timer = setTimeout(() => void loadDocuments(), 2000);
        return () => clearTimeout(timer);
    }, [documents, loadDocuments]);

    async function logout() {
        await api.logout().catch(() => {});
        router.replace('/login');
    }

    if (!user) {
        return <main className="flex h-screen items-center justify-center text-sm text-zinc-500">Loading...</main>
    }

    return (
        <div className="flex h-screen flex-col bg-white">
            <header className="flex items-center justify-between border-b border-zinc-200 px-4 py-2.5">
                <h1 className="text-sm font-semibold text-zinc-900">Docs Chat</h1>
                <div className="flex items-center gap-3 text-sm text-zinc-500">
                    <span>{user.email}</span>
                    <button type="button" onClick={logout} className="text-zinc-900 underline">
                        Log out
                    </button>
                </div>
            </header>
            <div className="flex min-h-0 flex-1 flex-col md:grid md:grid-cols-[320px_1fr]">
                <div className="max-h-[40vh] min-h-0 shrink-0 overflow-hidden md:max-h-none">
                    <DocumentPanel
                        documents={documents}
                        selectedIds={selectedIds}
                        onToggleSelect={(id) =>
                            setSelectedIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]))
                        }
                        onChanged={loadDocuments}
                        onAsk={setPendingQuestion}
                    />
                </div>
                <div className="min-h-0 flex-1">
                    <ChatPanel
                        hasReadyDocuments={documents.some((d) => d.status === 'ready')}
                        selectedIds={selectedIds}
                        pendingQuestions={pendingQuestion}
                        onPendingHandled={() => setPendingQuestion(null)}
                    />
                </div>
            </div>
        </div>
    );
}