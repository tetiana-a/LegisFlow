import pytest
from fastapi.testclient import TestClient

from retrieval.api import DISCLAIMER, app, get_index
from retrieval.store import InMemoryIndex


@pytest.fixture
def client(cz_chunks, eu_chunks, embedder):
    index = InMemoryIndex(cz_chunks + eu_chunks, embedder, min_similarity=0.1)
    app.dependency_overrides[get_index] = lambda: index
    yield TestClient(app)
    app.dependency_overrides.clear()


def test_health(client):
    assert client.get("/health").json() == {"status": "ok"}


def test_search_returns_citations_and_disclaimer(client):
    body = client.post("/search", json={"query": "right to erasure of personal data", "k": 2}).json()
    assert body["found"] is True
    assert body["disclaimer"] == DISCLAIMER
    top = body["results"][0]
    assert {"source", "section", "url", "score"} <= top.keys()
    assert (top["source"], top["section"]) == ("eu-test", "Article 17")


def test_search_reports_not_found(client):
    body = client.post("/search", json={"query": "zzzz qqqq"}).json()
    assert body == {"query": "zzzz qqqq", "found": False, "results": [], "disclaimer": DISCLAIMER}


@pytest.mark.parametrize("payload", [{"query": ""}, {"query": "ok", "k": 0}, {"query": "ok", "k": 99}])
def test_search_validates_input(client, payload):
    assert client.post("/search", json=payload).status_code == 422


def test_get_section(client):
    body = client.get("/sections/cz-test/§ 35").json()
    assert body["heading"] == "Zkušební doba"
    assert [p["paragraph"] for p in body["paragraphs"]] == ["1", "2"]
    assert client.get("/sections/cz-test/§ 999").status_code == 404


def test_load_corpus_index_from_sources_yaml(tmp_path, embedder):
    from pathlib import Path

    from retrieval.api import load_corpus_index

    raw = Path(__file__).parent / "fixtures" / "synthetic_eu_regulation.txt"
    (tmp_path / "data").mkdir()
    sources = tmp_path / "data" / "sources.yaml"
    sources.write_text(
        "sources:\n  - {id: eu-test, title: Test Reg, layout: eu_regulation, url: 'https://example.test/eu',"
        f" licence_verified: true, raw_file: '{raw}'}}\n",
        encoding="utf-8",
    )
    index = load_corpus_index(sources, embedder)
    index.min_similarity = 0.1
    top = index.search("right to erasure", k=1)[0]
    assert (top.section, top.source_title) == ("Article 17", "Test Reg")

    # vectors written once, then reused without calling the embedder
    vec = tmp_path / "vectors.npy"
    load_corpus_index(sources, embedder, vec)
    assert vec.exists()

    class NoEmbed:
        def embed(self, texts):
            raise AssertionError("corpus should not be re-embedded")

    cached = load_corpus_index(sources, NoEmbed(), vec)
    assert len(cached.vectors) == len(index.vectors)
