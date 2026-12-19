import math

import pytest

from retrieval.ranking import BM25, cosine, rank, rrf, tokenize


def test_tokenize_folds_case_and_czech_diacritics():
    assert tokenize("Zkušební DOBA, § 35!") == ["zkusebni", "doba", "35"]


def test_bm25_prefers_documents_with_rarer_matching_terms():
    bm = BM25(["zkusebni doba tri mesice", "doba doba doba", "dovolena"])
    scores = bm.scores("zkušební doba")
    assert scores[0] > scores[1] > scores[2] == 0


def test_rank_orders_best_first_and_can_drop_non_positive():
    assert rank([0.1, 0.9, 0.0]) == [1, 0, 2]
    assert rank([0.1, 0.9, 0.0], positive_only=True) == [1, 0]


def test_rrf_matches_formula():
    fused = rrf([[2, 0], [0]], k=60)
    assert fused[0] == pytest.approx(1 / 62 + 1 / 61)
    assert fused[2] == pytest.approx(1 / 61)
    assert max(fused, key=fused.get) == 0  # found by both retrievers beats a single top hit


def test_cosine():
    assert cosine([1, 0], [1, 0]) == 1
    assert cosine([1, 0], [0, 1]) == 0
    assert cosine([0, 0], [1, 1]) == 0
    assert cosine([1, 1], [1, 0]) == pytest.approx(1 / math.sqrt(2))
