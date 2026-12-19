"""Split law texts by legal structure (part -> section -> paragraph), never by character count.

Two layouts are supported, chosen per source in data/sources.yaml:
  cz_statute     Czech acts: ČÁST / HLAVA / Díl headings, "§ 52" sections, "(1)" paragraphs
  eu_regulation  EU acts: CHAPTER / Section headings, "Article 6" sections, "1." paragraphs
Text before the first section (title, recitals) is skipped.
"""

import re
from dataclasses import dataclass, field

from .models import Chunk


@dataclass(frozen=True)
class Layout:
    section: re.Pattern[str]
    section_label: str  # format string taking the section number
    paragraph: re.Pattern[str]
    headings: tuple[tuple[int, re.Pattern[str]], ...]  # (level, pattern); lower level = higher up


LAYOUTS: dict[str, Layout] = {
    "cz_statute": Layout(
        section=re.compile(r"^§\s*(\d+[a-z]*)\s*$"),
        section_label="§ {}",
        paragraph=re.compile(r"^\((\d+[a-z]*)\)\s+"),
        headings=(
            (0, re.compile(r"^ČÁST\s+\S+")),
            (1, re.compile(r"^HLAVA\s+[IVXLC]+\b")),
            (2, re.compile(r"^Díl\s+\d+\b")),
            (3, re.compile(r"^Oddíl\s+\d+\b")),
        ),
    ),
    "eu_regulation": Layout(
        section=re.compile(r"^Article\s+(\d+[a-z]*)\s*$"),
        section_label="Article {}",
        paragraph=re.compile(r"^(\d+)\.\s+"),
        headings=(
            (0, re.compile(r"^CHAPTER\s+[IVXLC]+\b")),
            (1, re.compile(r"^Section\s+\d+\b")),
        ),
    ),
}


@dataclass
class _Section:
    number: str
    path: list[str]
    heading: str | None = None
    paragraphs: list[tuple[str | None, list[str]]] = field(default_factory=list)


def chunk_law(
    text: str, *, source_id: str, layout: str, url: str, section_url: str | None = None
) -> list[Chunk]:
    """Chunk one law text. `section_url` may contain {n} for the section number (deep link)."""
    rules = LAYOUTS[layout]
    path: dict[int, str] = {}
    sections: list[_Section] = []
    current: _Section | None = None
    expect_heading = False

    for raw in text.splitlines():
        line = raw.strip()
        if not line:
            continue

        level = next((lvl for lvl, pat in rules.headings if pat.match(line)), None)
        if level is not None:
            path = {k: v for k, v in path.items() if k < level}
            path[level] = line
            current, expect_heading = None, False
            continue

        m = rules.section.match(line)
        if m:
            current = _Section(number=m.group(1), path=[path[k] for k in sorted(path)])
            sections.append(current)
            expect_heading = True
            continue

        if current is None:
            # Title line of a heading ("HLAVA I" + "VZNIK PRACOVNÍHO POMĚRU"); preamble is skipped.
            if path and len(path[max(path)].split()) <= 2:
                path[max(path)] += f" {line}"
            continue

        p = rules.paragraph.match(line)
        if expect_heading and not p and not current.paragraphs and _looks_like_heading(line):
            current.heading = line
            expect_heading = False
            continue
        expect_heading = False

        if p:
            current.paragraphs.append((p.group(1), [line[p.end() :]]))
        elif current.paragraphs:
            current.paragraphs[-1][1].append(line)
        else:
            current.paragraphs.append((None, [line]))

    chunks: list[Chunk] = []
    for sec in sections:
        label = rules.section_label.format(sec.number)
        link = section_url.format(n=sec.number) if section_url else url
        for number, lines in sec.paragraphs or [(None, [])]:
            body = " ".join(lines).strip()
            if not body and not sec.heading:
                continue
            chunk_id = f"{source_id}:{label}" + (f"({number})" if number else "")
            chunks.append(
                Chunk(
                    id=chunk_id,
                    source_id=source_id,
                    section=label,
                    paragraph=number,
                    heading=sec.heading,
                    path=sec.path,
                    text=body or (sec.heading or ""),
                    url=link,
                )
            )
    return _dedupe_ids(chunks)


def _looks_like_heading(line: str) -> bool:
    # Headings are short and unpunctuated ("Zkušební doba"); a first body sentence ends in . : ;
    return len(line) <= 150 and not line.endswith((".", ":", ";", ","))


def _dedupe_ids(chunks: list[Chunk]) -> list[Chunk]:
    # Repealed-and-reinserted sections can repeat a label; keep ids unique and stable.
    seen: dict[str, int] = {}
    for c in chunks:
        n = seen.get(c.id, 0)
        seen[c.id] = n + 1
        if n:
            c.id = f"{c.id}#{n + 1}"
    return chunks
