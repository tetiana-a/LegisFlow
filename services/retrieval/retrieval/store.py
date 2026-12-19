"""Hybrid search over law chunks: vector similarity + full-text, fused with RRF.

`InMemoryIndex` is for tests and quick local runs. `PostgresIndex` is the production store
(Supabase Postgres + pgvector); schema in supabase/migrations.
"""

from collections.abc import Sequence
from typing import Protocol

from .embeddings import Embedder
from .models import Chunk, SearchResult
from .ranking import BM25, RRF_K, cosine, rank, rrf

CANDIDATES = 50  # per retriever, before fusion
# Below this cosine similarity a chunk is not treated as relevant, so "nothing found" is possible.
# shortcut: default picked by hand for the MiniLM model; tune it with the Phase 4 eval set.
DEFAULT_MIN_SIMILARITY = 0.35


class Index(Protocol):
    def search(self, query: str, k: int = 5) -> list[SearchResult]: ...
    def get_section(self, source_id: str, section: str) -> list[Chunk]: ...


def _result(c: Chunk, titles: dict[str, str], score: float, similarity: float) -> SearchResult:
    return SearchResult(
        chunk_id=c.id,
        source=c.source_id,
        source_title=titles.get(c.source_id, c.source_id),
        section=c.section,
        paragraph=c.paragraph,
        heading=c.heading,
        text=c.text,
        url=c.url,
        score=round(score, 6),
        similarity=round(similarity, 4),
    )


class InMemoryIndex:
    def __init__(
        self,
        chunks: Sequence[Chunk],
        embedder: Embedder,
        source_titles: dict[str, str] | None = None,
        min_similarity: float = DEFAULT_MIN_SIMILARITY,
        vectors: list[list[float]] | None = None,
    ):
        self.chunks = list(chunks)
        self.embedder = embedder
        self.titles = source_titles or {}
        self.min_similarity = min_similarity
        if vectors is None:
            vectors = embedder.embed([c.embedding_text() for c in self.chunks])
        self.vectors = vectors
        if len(self.vectors) != len(self.chunks):
            raise ValueError("vectors do not match chunks; rebuild the vector file")
        self.bm25 = BM25([c.embedding_text() for c in self.chunks])

    def search(self, query: str, k: int = 5) -> list[SearchResult]:
        if not self.chunks:
            return []
        qv = self.embedder.embed([query])[0]
        sims = [cosine(qv, v) for v in self.vectors]
        vector_rank = rank(sims)[:CANDIDATES]
        lexical_rank = rank(self.bm25.scores(query), positive_only=True)[:CANDIDATES]
        fused = rrf([vector_rank, lexical_rank], k=RRF_K)
        ordered = sorted(fused, key=lambda i: (-fused[i], i))
        hits = [i for i in ordered if sims[i] >= self.min_similarity][:k]
        return [_result(self.chunks[i], self.titles, fused[i], sims[i]) for i in hits]

    def get_section(self, source_id: str, section: str) -> list[Chunk]:
        return [c for c in self.chunks if c.source_id == source_id and c.section == section]


HYBRID_SQL = """
with q as (select %(embedding)s::vector as v, websearch_to_tsquery('simple', f_unaccent(%(query)s)) as ts),
vec as (
  select c.id, 1 - (c.embedding <=> q.v) as similarity,
         row_number() over (order by c.embedding <=> q.v) as r
  from chunks c, q order by c.embedding <=> q.v limit %(candidates)s
),
lex as (
  select c.id, row_number() over (order by ts_rank_cd(c.tsv, q.ts) desc) as r
  from chunks c, q where c.tsv @@ q.ts
  order by ts_rank_cd(c.tsv, q.ts) desc limit %(candidates)s
),
fused as (
  select id, sum(1.0 / (%(rrf_k)s + r)) as score
  from (select id, r from vec union all select id, r from lex) x group by id
)
select c.id, c.source_id, s.title, c.section, c.paragraph, c.heading, c.text, c.url,
       f.score, 1 - (c.embedding <=> q.v) as similarity
from fused f join chunks c on c.id = f.id join sources s on s.id = c.source_id, q
where 1 - (c.embedding <=> q.v) >= %(min_similarity)s
order by f.score desc, c.id
limit %(k)s
"""


class PostgresIndex:
    def __init__(self, dsn: str, embedder: Embedder, min_similarity: float = DEFAULT_MIN_SIMILARITY):
        import psycopg
        from pgvector.psycopg import register_vector

        self.conn = psycopg.connect(dsn, autocommit=True)
        register_vector(self.conn)
        self.embedder = embedder
        self.min_similarity = min_similarity

    def search(self, query: str, k: int = 5) -> list[SearchResult]:
        import numpy as np

        params = {
            "embedding": np.array(self.embedder.embed([query])[0], dtype=np.float32),
            "query": query,
            "candidates": CANDIDATES,
            "rrf_k": RRF_K,
            "min_similarity": self.min_similarity,
            "k": k,
        }
        rows = self.conn.execute(HYBRID_SQL, params).fetchall()
        return [
            SearchResult(
                chunk_id=r[0],
                source=r[1],
                source_title=r[2],
                section=r[3],
                paragraph=r[4],
                heading=r[5],
                text=r[6],
                url=r[7],
                score=round(float(r[8]), 6),
                similarity=round(float(r[9]), 4),
            )
            for r in rows
        ]

    def get_section(self, source_id: str, section: str) -> list[Chunk]:
        rows = self.conn.execute(
            "select id, source_id, section, paragraph, heading, path, text, url from chunks "
            "where source_id = %s and section = %s order by ordinal",
            (source_id, section),
        ).fetchall()
        return [
            Chunk(
                id=r[0],
                source_id=r[1],
                section=r[2],
                paragraph=r[3],
                heading=r[4],
                path=r[5],
                text=r[6],
                url=r[7],
            )
            for r in rows
        ]

    def upsert(self, source: dict, chunks: Sequence[Chunk]) -> None:
        import numpy as np

        vectors = self.embedder.embed([c.embedding_text() for c in chunks])
        with self.conn.transaction():
            self.conn.execute(
                "insert into sources (id, title, url, version_date, licence, pack) "
                "values (%(id)s, %(title)s, %(url)s, %(version_date)s, %(licence)s, %(pack)s) "
                "on conflict (id) do update set title = excluded.title, url = excluded.url, "
                "version_date = excluded.version_date, licence = excluded.licence, pack = excluded.pack",
                source,
            )
            self.conn.execute("delete from chunks where source_id = %s", (source["id"],))
            with self.conn.cursor() as cur:
                cur.executemany(
                    "insert into chunks (id, source_id, section, paragraph, heading, path, text, url, "
                    "ordinal, embedding) values (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)",
                    [
                        (
                            c.id,
                            c.source_id,
                            c.section,
                            c.paragraph,
                            c.heading,
                            c.path,
                            c.text,
                            c.url,
                            i,
                            np.array(v, dtype=np.float32),
                        )
                        for i, (c, v) in enumerate(zip(chunks, vectors, strict=True))
                    ],
                )
