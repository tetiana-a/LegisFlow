"""Runs the real hybrid SQL against Postgres + pgvector when TEST_DATABASE_URL is set (CI does)."""

import os
from pathlib import Path

import pytest

DSN = os.environ.get("TEST_DATABASE_URL")
pytestmark = pytest.mark.skipif(not DSN, reason="TEST_DATABASE_URL not set")
MIGRATION = Path(__file__).resolve().parents[3] / "supabase" / "migrations" / "20261219000000_init.sql"


class Embedder384:
    """Pads the test hash embedder to the 384 dimensions the schema expects."""

    def __init__(self, inner):
        self.inner = inner

    def embed(self, texts):
        return [v + [0.0] * (384 - len(v)) for v in self.inner.embed(texts)]


@pytest.fixture
def pg_index(embedder, cz_chunks):
    import psycopg

    from retrieval.store import PostgresIndex

    with psycopg.connect(DSN, autocommit=True) as conn:
        conn.execute("drop schema public cascade; create schema public;")
        conn.execute(
            "create schema if not exists auth;"
            "create or replace function auth.uid() returns uuid language sql stable as 'select null::uuid'"
        )
        conn.execute(MIGRATION.read_text())
    index = PostgresIndex(DSN, Embedder384(embedder), min_similarity=0.3)
    index.upsert(
        {
            "id": "cz-test",
            "title": "Test Act",
            "url": "https://example.test/cz",
            "version_date": "2099-01-01",
            "licence": "synthetic",
            "pack": "test",
        },
        cz_chunks,
    )
    return index


def test_postgres_hybrid_search(pg_index):
    results = pg_index.search("zkusebni doba", k=3)
    assert (results[0].section, results[0].paragraph, results[0].source_title) == (
        "§ 35",
        "1",
        "Test Act",
    )
    assert pg_index.search("recipe chocolate cake") == []


def test_postgres_get_section_and_reingest_is_idempotent(pg_index, cz_chunks):
    assert [p.paragraph for p in pg_index.get_section("cz-test", "§ 35")] == ["1", "2"]
    pg_index.upsert(
        {
            "id": "cz-test",
            "title": "Test Act",
            "url": "u",
            "version_date": "2099-01-01",
            "licence": "synthetic",
            "pack": "test",
        },
        cz_chunks,
    )
    assert len(pg_index.get_section("cz-test", "§ 35")) == 2
