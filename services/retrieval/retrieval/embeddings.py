from collections.abc import Sequence
from typing import Protocol

# Multilingual (Czech + English), 384 dimensions, ~0.22 GB, Apache-2.0. Small enough for a free host.
DEFAULT_MODEL = "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2"
DIMENSIONS = 384


class Embedder(Protocol):
    def embed(self, texts: Sequence[str]) -> list[list[float]]: ...


class FastEmbedEmbedder:
    """Local ONNX embeddings via fastembed: no API key, no per-call cost. Loads the model lazily."""

    def __init__(self, model: str = DEFAULT_MODEL):
        self.model_name = model
        self._model = None

    def embed(self, texts: Sequence[str]) -> list[list[float]]:
        if self._model is None:
            from fastembed import TextEmbedding

            self._model = TextEmbedding(self.model_name)
        return [v.tolist() for v in self._model.embed(list(texts))]
