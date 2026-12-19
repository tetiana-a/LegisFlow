import hashlib
from pathlib import Path

import pytest

from retrieval.chunker import chunk_law
from retrieval.ranking import tokenize

FIXTURES = Path(__file__).parent / "fixtures"


class HashEmbedder:
    """Deterministic bag-of-words embedder for tests: no model download, overlap => similarity."""

    dims = 256

    def embed(self, texts):
        out = []
        for text in texts:
            v = [0.0] * self.dims
            for tok in tokenize(text):
                v[int(hashlib.md5(tok.encode()).hexdigest(), 16) % self.dims] += 1.0
            out.append(v)
        return out


@pytest.fixture
def cz_chunks():
    text = (FIXTURES / "synthetic_cz_statute.txt").read_text(encoding="utf-8")
    return chunk_law(
        text,
        source_id="cz-test",
        layout="cz_statute",
        url="https://example.test/cz",
        section_url="https://example.test/cz#p{n}",
    )


@pytest.fixture
def eu_chunks():
    text = (FIXTURES / "synthetic_eu_regulation.txt").read_text(encoding="utf-8")
    return chunk_law(text, source_id="eu-test", layout="eu_regulation", url="https://example.test/eu")


@pytest.fixture
def embedder():
    return HashEmbedder()
