"""Chunk and index the law corpus described in data/sources.yaml.

python -m retrieval.ingest --sources ../../data/sources.yaml   (needs DATABASE_URL)
python -m retrieval.ingest --sources ../../data/sources.yaml --export-json ../../data/chunks.json
"""

import argparse
import json
import os
import sys
from pathlib import Path

import yaml

from .chunker import chunk_law
from .models import Chunk


class LicenceNotVerified(Exception):
    pass


def load_sources(path: Path) -> list[dict]:
    return yaml.safe_load(path.read_text(encoding="utf-8"))["sources"]


def chunk_source(source: dict, repo_root: Path) -> list[Chunk]:
    if not source.get("licence_verified"):
        raise LicenceNotVerified(f"{source['id']}: licence not verified in sources.yaml; refusing to ingest")
    text = (repo_root / source["raw_file"]).read_text(encoding="utf-8")
    return chunk_law(
        text,
        source_id=source["id"],
        layout=source["layout"],
        url=source["url"],
        section_url=source.get("section_url"),
    )


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--sources", type=Path, required=True)
    parser.add_argument("--dry-run", action="store_true", help="chunk only, print counts")
    parser.add_argument(
        "--export-json", type=Path, help="write chunks to JSON for the web app's lexical search (no DB)"
    )
    args = parser.parse_args(argv)
    if args.export_json:
        args.dry_run = True
    exported: list[dict] = []

    repo_root = args.sources.resolve().parent.parent
    index = None
    if not args.dry_run:
        from .embeddings import FastEmbedEmbedder
        from .store import PostgresIndex

        index = PostgresIndex(os.environ["DATABASE_URL"], FastEmbedEmbedder())

    for source in load_sources(args.sources):
        try:
            chunks = chunk_source(source, repo_root)
        except LicenceNotVerified as e:
            print(e, file=sys.stderr)
            return 1
        sections = len({c.section for c in chunks})
        print(f"{source['id']}: {sections} sections, {len(chunks)} chunks")
        exported += [
            {
                "chunk_id": c.id,
                "source": c.source_id,
                "source_title": source["title"],
                "section": c.section,
                "paragraph": c.paragraph,
                "heading": c.heading,
                "text": c.text,
                "url": c.url,
                "search_text": c.embedding_text(),
            }
            for c in chunks
        ]
        if index:
            meta = {k: source[k] for k in ("id", "title", "url", "version_date", "licence", "pack")}
            index.upsert(meta, chunks)
    if args.export_json:
        args.export_json.write_text(json.dumps(exported, ensure_ascii=False), encoding="utf-8")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
