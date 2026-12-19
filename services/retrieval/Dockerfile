# Retrieval service with the public law corpus held in memory (no database needed).
# Build from the repository root:  docker build -f services/retrieval/Dockerfile .
FROM python:3.12-slim

RUN useradd -m -u 1000 app
WORKDIR /srv
ENV PYTHONUNBUFFERED=1 \
    FASTEMBED_CACHE_PATH=/srv/models \
    CORPUS_SOURCES=/srv/data/sources.yaml \
    CORPUS_VECTORS=/srv/data/vectors.npy \
    OMP_NUM_THREADS=1 \
    WARM_INDEX=1 \
    PORT=7860

COPY services/retrieval/pyproject.toml services/retrieval/
COPY services/retrieval/retrieval services/retrieval/retrieval
RUN pip install --no-cache-dir ./services/retrieval \
 && python -c "from fastembed import TextEmbedding; from retrieval.embeddings import DEFAULT_MODEL; TextEmbedding(DEFAULT_MODEL)" \
 && chown -R app /srv/models

COPY data/sources.yaml data/sources.yaml
COPY data/raw data/raw
# Embed the corpus at build time: free hosts have ~0.1 CPU, too slow to embed on every start.
RUN python -c "import os; from pathlib import Path; from retrieval.api import load_corpus_index; \
from retrieval.embeddings import FastEmbedEmbedder; \
load_corpus_index(Path(os.environ['CORPUS_SOURCES']), FastEmbedEmbedder(), Path(os.environ['CORPUS_VECTORS']))"

USER app
EXPOSE 7860
CMD ["sh", "-c", "uvicorn retrieval.api:app --host 0.0.0.0 --port ${PORT}"]
