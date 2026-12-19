"""FastAPI retrieval service.

DATABASE_URL=postgresql://... uvicorn retrieval.api:app      (Postgres + pgvector)
CORPUS_SOURCES=data/sources.yaml uvicorn retrieval.api:app   (in-memory, no database)
"""

import os
from contextlib import asynccontextmanager
from functools import lru_cache
from pathlib import Path

from fastapi import Depends, FastAPI, HTTPException
from pydantic import BaseModel, Field

from .embeddings import Embedder
from .models import Chunk, SearchResult
from .store import Index, InMemoryIndex

DISCLAIMER = (
    "LegisFlow highlights possible legal risks for review by a qualified person. "
    "It does not give legal advice."
)


@asynccontextmanager
async def lifespan(_: FastAPI):
    if os.environ.get("WARM_INDEX") == "1":
        get_index()  # build before serving so the first request is not slow
    yield


app = FastAPI(title="LegisFlow retrieval", version="0.1.0", lifespan=lifespan)


@lru_cache
def get_index() -> Index:
    from .embeddings import FastEmbedEmbedder
    from .store import PostgresIndex

    if dsn := os.environ.get("DATABASE_URL"):
        return PostgresIndex(dsn, FastEmbedEmbedder())
    if sources := os.environ.get("CORPUS_SOURCES"):
        vectors = os.environ.get("CORPUS_VECTORS")
        return load_corpus_index(Path(sources), FastEmbedEmbedder(), Path(vectors) if vectors else None)
    raise RuntimeError("Set DATABASE_URL or CORPUS_SOURCES")


def load_corpus_index(
    sources_yaml: Path, embedder: Embedder, vectors_path: Path | None = None
) -> InMemoryIndex:
    """Builds the index in memory from the committed law texts (the public corpus is read-only).

    With vectors_path, chunk vectors are read from that .npy file, or computed once and written
    there, so a small free host does not re-embed the corpus on every start.
    """
    import numpy as np

    from .ingest import chunk_source, load_sources

    sources = load_sources(sources_yaml)
    repo_root = sources_yaml.resolve().parent.parent
    chunks = [c for s in sources for c in chunk_source(s, repo_root)]
    vectors = None
    if vectors_path and vectors_path.exists():
        vectors = np.load(vectors_path).tolist()
    index = InMemoryIndex(
        chunks, embedder, source_titles={s["id"]: s["title"] for s in sources}, vectors=vectors
    )
    if vectors_path and vectors is None:
        np.save(vectors_path, np.asarray(index.vectors, dtype=np.float32))
    return index


class SearchRequest(BaseModel):
    query: str = Field(min_length=2, max_length=1000)
    k: int = Field(default=5, ge=1, le=20)


class SearchResponse(BaseModel):
    query: str
    found: bool = Field(description="False when nothing passed the relevance threshold")
    results: list[SearchResult]
    disclaimer: str = DISCLAIMER


class SectionResponse(BaseModel):
    source: str
    section: str
    heading: str | None
    url: str
    paragraphs: list[Chunk]
    disclaimer: str = DISCLAIMER


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/search", response_model=SearchResponse)
def search(req: SearchRequest, index: Index = Depends(get_index)) -> SearchResponse:
    results = index.search(req.query, k=req.k)
    return SearchResponse(query=req.query, found=bool(results), results=results)


@app.get("/sections/{source}/{section}", response_model=SectionResponse)
def get_section(source: str, section: str, index: Index = Depends(get_index)) -> SectionResponse:
    paragraphs = index.get_section(source, section)
    if not paragraphs:
        raise HTTPException(status_code=404, detail="Section not found")
    first = paragraphs[0]
    return SectionResponse(
        source=source, section=section, heading=first.heading, url=first.url, paragraphs=paragraphs
    )
