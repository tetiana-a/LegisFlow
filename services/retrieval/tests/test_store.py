from retrieval.store import InMemoryIndex


def make_index(chunks, embedder, **kw):
    return InMemoryIndex(chunks, embedder, source_titles={"cz-test": "Test Act"}, **kw)


def test_hybrid_search_returns_cited_section(cz_chunks, eu_chunks, embedder):
    index = make_index(cz_chunks + eu_chunks, embedder, min_similarity=0.1)
    results = index.search("jak dlouhá může být zkušební doba?", k=3)
    top = results[0]
    assert (top.source, top.section) == ("cz-test", "§ 35")
    assert top.source_title == "Test Act"
    assert top.url == "https://example.test/cz#p35"
    assert top.score > 0
    assert [r.score for r in results] == sorted((r.score for r in results), reverse=True)


def test_search_matches_without_diacritics(cz_chunks, embedder):
    results = make_index(cz_chunks, embedder, min_similarity=0.1).search("zkusebni doba", k=1)
    assert results[0].section == "§ 35"


def test_irrelevant_query_finds_nothing(cz_chunks, eu_chunks, embedder):
    index = make_index(cz_chunks + eu_chunks, embedder, min_similarity=0.2)
    assert index.search("recipe for chocolate cake", k=5) == []


def test_get_section_returns_all_paragraphs_in_order(eu_chunks, embedder):
    paragraphs = make_index(eu_chunks, embedder).get_section("eu-test", "Article 6")
    assert [p.paragraph for p in paragraphs] == ["1", "2"]


def test_empty_index(embedder):
    assert make_index([], embedder).search("anything") == []
