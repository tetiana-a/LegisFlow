from pathlib import Path

import pytest

from retrieval.ingest import LicenceNotVerified, chunk_source, load_sources

REPO = Path(__file__).resolve().parents[3]


def test_refuses_sources_with_unverified_licence(tmp_path):
    with pytest.raises(LicenceNotVerified):
        chunk_source({"id": "x", "licence_verified": False}, tmp_path)


def test_chunks_verified_source(tmp_path):
    raw = Path(__file__).parent / "fixtures" / "synthetic_eu_regulation.txt"
    source = {
        "id": "eu-test",
        "licence_verified": True,
        "raw_file": str(raw),
        "layout": "eu_regulation",
        "url": "https://example.test/eu",
    }
    assert len(chunk_source(source, tmp_path)) == 5


def test_sources_yaml_records_url_version_and_licence_fields():
    for s in load_sources(REPO / "data" / "sources.yaml"):
        assert {
            "id",
            "url",
            "version_date",
            "licence",
            "licence_verified",
            "layout",
            "raw_file",
        } <= s.keys()
        assert s["url"].startswith(
            ("https://eur-lex.europa.eu/", "https://e-sbirka.gov.cz/", "https://www.e-sbirka.gov.cz/")
        )
