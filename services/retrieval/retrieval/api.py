"""FastAPI retrieval service.

DATABASE_URL=postgresql://... uvicorn retrieval.api:app
"""

import os
from functools import lru_cache

from fastapi import Depends, FastAPI, HTTPException
from pydantic import BaseModel, Field

from .models import Chunk, SearchResult
from .store import Index

DISCLAIMER = (
    "LegisFlow highlights possible legal risks for review by a qualified person. "
    "It does not give legal advice."
)

app = FastAPI(title="LegisFlow retrieval", version="0.1.0")


@lru_cache
def get_index() -> Index:
    from .embeddings import FastEmbedEmbedder
    from .store import PostgresIndex

    dsn = os.environ.get("DATABASE_URL")
    if not dsn:
        raise RuntimeError("DATABASE_URL is not set")
    return PostgresIndex(dsn, FastEmbedEmbedder())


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
