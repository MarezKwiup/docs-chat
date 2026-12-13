import { pool } from './pool.js';

export interface UserRow {
    id: string;
    email: string;
    password_hash: string;
}

export type PublicUser = Pick<UserRow, "id" | "email">;

export async function createUser(email: string, passwordHash: string): Promise<PublicUser> {
    const result = await pool.query<PublicUser>(
        `INSERT INTO users (email, password_hash) VALUES ($1, $2) RETURNING id, email`,
        [email.toLowerCase().trim(), passwordHash]
    );
    return result.rows[0]!;
}

export async function findUserByEmail(email: string): Promise<UserRow | null> {
    const result = await pool.query<UserRow>(
        `SELECT id, email, password_hash FROM users WHERE email = $1`,
        [email.toLowerCase().trim()]
    );
    return result.rows[0] ?? null;
}

export async function findUserById(id: string): Promise<PublicUser | null> {
    const result = await pool.query<UserRow>(
        `SELECT id, email FROM users WHERE id = $1;`,
        [id]
    );
    return result.rows[0] ?? null;
}