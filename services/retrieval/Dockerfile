# Retrieval service with the public law corpus held in memory (no database needed).
# Build from the repository root:  docker build -f services/retrieval/Dockerfile .
FROM python:3.12-slim

RUN useradd -m -u 1000 app
WORKDIR /srv
ENV PYTHONUNBUFFERED=1 \
    FASTEMBED_CACHE_PATH=/srv/models \
    CORPUS_SOURCES=/srv/data/sources.yaml \
    WARM_INDEX=1 \
    PORT=7860

COPY services/retrieval/pyproject.toml services/retrieval/
COPY services/retrieval/retrieval services/retrieval/retrieval
RUN pip install --no-cache-dir ./services/retrieval \
 && python -c "from fastembed import TextEmbedding; from retrieval.embeddings import DEFAULT_MODEL; TextEmbedding(DEFAULT_MODEL)" \
 && chown -R app /srv/models

COPY data/sources.yaml data/sources.yaml
COPY data/raw data/raw

USER app
EXPOSE 7860
CMD ["sh", "-c", "uvicorn retrieval.api:app --host 0.0.0.0 --port ${PORT}"]
