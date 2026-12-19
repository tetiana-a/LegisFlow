from pydantic import BaseModel, Field


class Chunk(BaseModel):
    """One retrievable unit: a paragraph of a section (or a whole section without paragraphs)."""

    id: str
    source_id: str
    section: str = Field(description='Section label as cited, e.g. "§ 52" or "Article 6"')
    paragraph: str | None = None
    heading: str | None = None
    path: list[str] = Field(default_factory=list, description="Part / chapter / title above it")
    text: str
    url: str

    @property
    def section_id(self) -> str:
        return f"{self.source_id}:{self.section}"

    def embedding_text(self) -> str:
        """Text sent to the embedding model: structure first so short paragraphs keep context."""
        label = self.section + (f"({self.paragraph})" if self.paragraph else "")
        return " ".join(filter(None, [*self.path, label, self.heading, self.text]))


class SearchResult(BaseModel):
    chunk_id: str
    source: str
    source_title: str
    section: str
    paragraph: str | None
    heading: str | None
    text: str
    url: str
    score: float = Field(description="Hybrid rank score (reciprocal rank fusion); compare within one query")
    similarity: float = Field(description="Cosine similarity between query and chunk embeddings")
