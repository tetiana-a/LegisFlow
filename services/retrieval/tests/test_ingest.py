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


def test_exported_chunks_json_is_up_to_date(tmp_path):
    """data/chunks.json feeds the web app's keyword search; it must match the current chunker."""
    from pathlib import Path

    from retrieval.ingest import main

    repo = Path(__file__).resolve().parents[3]
    out = tmp_path / "chunks.json"
    assert main(["--sources", str(repo / "data" / "sources.yaml"), "--export-json", str(out)]) == 0
    assert out.read_text(encoding="utf-8") == (repo / "data" / "chunks.json").read_text(encoding="utf-8"), (
        "out of date: regenerate with retrieval.ingest --export-json ../../data/chunks.json"
    )
