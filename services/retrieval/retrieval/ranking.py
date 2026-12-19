"""Lexical scoring (BM25), vector similarity and reciprocal rank fusion (RRF).

The in-memory implementation mirrors the Postgres one (tsvector 'simple' + unaccent, pgvector
cosine, RRF in SQL), so tests exercise the same ranking logic without a database.
"""

import math
import re
import unicodedata
from collections import Counter
from collections.abc import Sequence

RRF_K = 60  # standard constant from Cormack et al. (2009); damps the weight of top ranks

_WORD = re.compile(r"\w+")


def tokenize(text: str) -> list[str]:
    """Lowercase, strip diacritics (Czech queries are often typed without them), split words."""
    folded = unicodedata.normalize("NFKD", text.lower())
    folded = "".join(ch for ch in folded if not unicodedata.combining(ch))
    return [t for t in _WORD.findall(folded) if len(t) > 1]


class BM25:
    def __init__(self, docs: Sequence[str], k1: float = 1.5, b: float = 0.75):
        self.k1, self.b = k1, b
        self.tokens = [tokenize(d) for d in docs]
        self.tf = [Counter(t) for t in self.tokens]
        self.avgdl = sum(map(len, self.tokens)) / max(len(self.tokens), 1)
        df = Counter(term for toks in self.tokens for term in set(toks))
        n = len(self.tokens)
        self.idf = {t: math.log(1 + (n - f + 0.5) / (f + 0.5)) for t, f in df.items()}

    def scores(self, query: str) -> list[float]:
        terms = tokenize(query)
        out = []
        for tf, toks in zip(self.tf, self.tokens, strict=True):
            norm = self.k1 * (1 - self.b + self.b * len(toks) / (self.avgdl or 1))
            out.append(
                sum(self.idf.get(t, 0.0) * tf[t] * (self.k1 + 1) / (tf[t] + norm) for t in terms if t in tf)
            )
        return out


def cosine(a: Sequence[float], b: Sequence[float]) -> float:
    dot = sum(x * y for x, y in zip(a, b, strict=True))
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(y * y for y in b))
    return dot / (na * nb) if na and nb else 0.0


def rank(scores: Sequence[float], positive_only: bool = False) -> list[int]:
    """Indices ordered best first. With positive_only, items scoring 0 or less are left out."""
    idx = [i for i, s in enumerate(scores) if s > 0 or not positive_only]
    return sorted(idx, key=lambda i: (-scores[i], i))


def rrf(rankings: Sequence[Sequence[int]], k: int = RRF_K) -> dict[int, float]:
    """Reciprocal rank fusion: score(d) = sum over rankings of 1 / (k + rank of d), rank from 1."""
    fused: dict[int, float] = {}
    for ranking in rankings:
        for position, item in enumerate(ranking, start=1):
            fused[item] = fused.get(item, 0.0) + 1.0 / (k + position)
    return fused
