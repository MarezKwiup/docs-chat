'use client';

import { useEffect, useRef, useState, type SubmitEvent } from "react";
import { api, type ChatAnswer, type HistoryTurn } from '@/lib/api';
import { Answer } from "./Answer";

interface Message {
    id: number;
    role: 'user' | 'assistant';
    text: string;
    result?: ChatAnswer;
    error?: boolean;
}

interface Props {
    hasReadyDocuments: boolean;
    selectedIds: string[];
    pendingQuestions: string | null;
    onPendingHandled: () => void;
}

export function ChatPanel({ hasReadyDocuments, selectedIds, pendingQuestions, onPendingHandled }: Props) {
    const [messages, setMessages] = useState<Message[]>([]);
    const [input, setInput] = useState('');
    const [loading, setLoading] = useState(false);
    const bottomRef = useRef<HTMLDivElement>(null);
    const nextId = useRef(1);

    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages, loading]);

    async function send(question: string) {
        const q = question.trim();
        if (!q || loading) return;

        const history: HistoryTurn[] = messages
            .filter((m) => !m.error && (m.role === 'user' || m.result?.found))
            .slice(-6)
            .map((m) => ({ role: m.role, content: m.text }));

        setMessages((prev) => [...prev, { id: nextId.current++, role: 'user', text: q }]);
        setInput('');
        setLoading(true);
        try {
            const result = await api.ask(q, history, selectedIds);
            setMessages((prev) => [...prev, { id: nextId.current++, role: 'assistant', text: result.answer, result }]);
        } catch (err) {
            const text = err instanceof Error ? err.message : 'Something went wrong';
            setMessages((prev) => [...prev, { id: nextId.current++, role: 'assistant', text, error: true }]);
        } finally {
            setLoading(false);
        }
    }

    // A suggested question was clicked
    useEffect(() => {
        if (pendingQuestions) {
            onPendingHandled();
            void send(pendingQuestions);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [pendingQuestions]);

    function onSubmit(e: SubmitEvent) {
        e.preventDefault();
        void send(input);
    }

    return (
        <section className="flex h-full min-h-0 flex-col">
            <div className="flex-1 overflow-y-auto px-4 py-6">
                <div className="mx-auto max-w-3xl space-y-5">
                    {messages.length === 0 && (
                        <div className="mt-16 text-center text-sm text-zinc-500">
                            {hasReadyDocuments ? (
                                <>
                                    <p className="text-base font-medium text-zinc-800">Ask a question about your documents.</p>
                                    <p className="mt-1">Every answer shows the document and page it references. If the answer isn&apos;t in your documents, you&apos;ll be told so.</p>
                                </>
                            ) : (
                                <p>Upload a PDF on the left to get started.</p>
                            )}  
                        </div>
                    )}

                    {messages.map((m) =>
                        m.role === "user" ? (
                        <div key={m.id} className="flex justify-end">
                            <p className="max-w-[80%] whitespace-pre-wrap rounded-lg bg-zinc-900 px-3 py-2 text-sm text-white">{m.text}</p>
                        </div>
                        ) : (
                        <div key={m.id} className="max-w-[90%]">
                            {m.error ? (
                            <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{m.text}</p>
                            ) : m.result && !m.result.found ? (
                            <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">{m.text}</p>
                            ) : (
                            <div className="rounded-lg border border-zinc-200 bg-white px-4 py-3">
                                <Answer text={m.text} citations={m.result?.citations ?? []} />
                            </div>
                            )}
                        </div>
                        ),
                    )}

                    {loading && <p className="text-sm text-zinc-500">Searching your documents...</p>}
                    <div ref={bottomRef} />
                </div>
            </div>

            <form onSubmit={onSubmit} className="border-t border-zinc-200 bg-white p-4">
                <div className="mx-auto flex max-w-3xl gap-2">
                    <textarea
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.shiftKey) {
                                e.preventDefault();
                                void send(input);
                            }
                        }}
                        rows={1}
                        maxLength={2000}
                        disabled={!hasReadyDocuments}
                        placeholder={hasReadyDocuments ? 'Ask a question...' : 'Upload a document first'}
                        className="min-h-10 flex-1 resize-none rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900 disabled:bg-zinc-100"
                    />
                    <button
                        type="submit"
                        disabled={loading || !input.trim() || !hasReadyDocuments}
                        className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-50"
                    >
                        Ask
                    </button>
                </div>
            </form>
        </section>
    );
}