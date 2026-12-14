'use client';

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type SubmitEvent } from 'react';
import { api } from "@/lib/api";

export function AuthForm({ mode }: { mode: 'login' | 'signup' }) {
    const router = useRouter();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const isLogin = mode === 'login';

    async function onSumbit(e: SubmitEvent) {
        e.preventDefault();
        setError(null);
        setLoading(true);
        try {
            await (isLogin ? api.login(email, password) : api.signup(email, password));
            router.replace('/');
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Something went wrong');
            setLoading(false);
        }
    }

    return (
        <main className="flex min-h-screen items-center justify-center bg-zinc-50 px-4">
            <form onSubmit={onSumbit} className="w-full max-w-sm space-y-4 rounded-xl border border-zinc-200 bg-white p-8 shadow-sm">
                <div>
                    <h1 className="text-xl font-semibold text-zinc-900">{isLogin ? 'Log in': 'Create an account'}</h1>
                    <p className="mt-1 text-sm text-zinc-500">Ask questions about your own documents, with sources.</p>
                </div>

                <label className="block">
                    <span className="text-sm font-medium text-zinc-700">Email</span>
                    <input
                        type="email"
                        required
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="mt-1 w-full rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900"
                    />
                </label>

                <label className="block">
                    <span className="text-sm font-medium text-zinc-700">Password</span>
                    <input
                        type="password"
                        required
                        minLength={isLogin ? 1 : 8}
                        autoComplete={isLogin ? 'current-password' : 'new-password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="mt-1 w-full rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900"
                    />
                    {!isLogin && <span className="mt-1 block text-xs text-zinc-500">At least 8 characters.</span>}
                </label>

                {error && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

                <button
                    type="submit"
                    disabled={loading}
                    className="w-full rounded-md bg-zinc-900 px-3 py-2 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-50"
                >
                    {loading ? 'Please wait...' : isLogin ? 'Log in' : 'Sign up'}
                </button>

                <p className="text-center text-sm text-zinc-500">
                    {isLogin ? 'No account? ' : 'Already have an account? '}
                    <Link href={isLogin ? '/signup' : '/login'} className="font-medium text-zinc-900 underline">
                        {isLogin ? 'Sign up' : 'Log in'}
                    </Link>
                </p>
            </form>
        </main>
    );
}