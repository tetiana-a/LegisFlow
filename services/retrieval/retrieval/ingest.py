"""Chunk and index the law corpus described in data/sources.yaml.

python -m retrieval.ingest --sources ../../data/sources.yaml   (needs DATABASE_URL)
"""

import argparse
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
    args = parser.parse_args(argv)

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
        if index:
            meta = {k: source[k] for k in ("id", "title", "url", "version_date", "licence", "pack")}
            index.upsert(meta, chunks)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
