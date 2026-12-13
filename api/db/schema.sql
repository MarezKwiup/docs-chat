CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE users (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    email text UNIQUE NOT NULL,
    password_hash text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE documents (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (user_id, name)
);

CREATE TABLE document_versions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    document_id uuid NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    version int NOT NULL,
    status text NOT NULL CHECK (status IN('processing', 'ready', 'failed')),
    page_count int,
    summary text,
    error text,
    created_at timestamptz NOT NULL DEFAULT now(),
    key_points jsonb,
    suggested_questions jsonb,
    UNIQUE (document_id, version)
);

CREATE TABLE chunks (
    id bigserial PRIMARY KEY,
    version_id uuid NOT NULL REFERENCES document_versions(id) ON DELETE CASCADE,
    user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    page_number int NOT NULL,
    chunk_index int NOT NULL,
    content text NOT NULL,
    embedding vector(1024) NOT NULL,
    content_tsv tsvector GENERATED ALWAYS AS(to_tsvector('english', content)) STORED
);

CREATE INDEX chunk_embedding_idx ON chunks USING hnsw (embedding vector_cosine_ops);
CREATE INDEX chunks_tsv_idx on chunks USING gin (content_tsv);
CREATE INDEX chunks_user_idx ON chunks (user_id);


