export interface User {
    id: string;
    email: string;
}

export interface DocumentItem {
    id: string;
    name: string;
    version: number;
    status: "processing" | "ready" | "failed";
    page_count: number | null;
    error: string | null;
    created_at: string;
    summary: string | null;
    key_points: { text: string; page: number }[] | null;
    suggested_questions: string[] | null;
}

export interface Citation {
    n: number;
    documentId: string;
    documentName: string;
    pageNumber: number;
    snippet: string;
    content: string;
}

export interface ChatAnswer {
    found: boolean;
    answer: string;
    citations: Citation[];
}

export interface HistoryTurn {
    role: 'user' | 'assistant';
    content: string;
}

export class ApiError extends Error {
    constructor(public status: number, message: string) {
        super(message);
    }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const isForm = init.body instanceof FormData;
    const res = await fetch(`/api${path}`, {
        ...init,
        credentials: 'same-origin',
        headers: isForm ? init.headers : { 'Content-Type': 'application/json', ...init.headers },
    });
    if (res.status === 204) return undefined as T;
    const data = await res.json().catch(() => null);
    if (!res.ok) throw new ApiError(res.status, data?.error?.message ?? 'Something went wrong');
    return data as T;
}

export const api = {
    me: () => request<User>('/auth/me'),
    login: (email: string, password: string) =>
        request<User>('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
    signup: (email: string, password: string) =>
        request<User>('/auth/signup', { method: 'POST', body: JSON.stringify({ email, password }) }),
    logout: () => request<void>('/auth/logout', { method: 'POST' }),
    listDocuments: () => request<DocumentItem[]>('/documents'),
    uploadDocument: (file: File) => {
        const body = new FormData();
        body.append('file', file);
        return request<{ documentId: string}>('/documents', { method: 'POST', body });
    },
    deleteDocument: (id: string) => request<void>(`/documents/${id}`, { method: 'DELETE' }),
    ask: (question: string, history: HistoryTurn[], documentIds: string[]) =>
        request<ChatAnswer>('/chat', {
            method: 'POST',
            body: JSON.stringify({ question, history, documentIds }),
        }),
};