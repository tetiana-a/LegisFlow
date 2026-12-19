"""Download the official law texts and write data/raw/<id>.txt in the layouts chunker.py reads.

python -m retrieval.fetch --sources ../../data/sources.yaml

Each source in sources.yaml names a `fetch` block:
  esbirka_sparql  e-Sbírka open data SPARQL endpoint; `zneni` is the version IRI (…/sb/2006/262/2026-11-01)
  cellar_xhtml    EU Publications Office repository (the store behind EUR-Lex); `celex` is the CELEX number
"""

import argparse
import csv
import html
import io
import re
import urllib.parse
import urllib.request
from html.parser import HTMLParser
from pathlib import Path

import yaml

ESBIRKA_SPARQL = "https://opendata.eselpoint.cz/sparql"
CELLAR = "https://publications.europa.eu/resource/celex/"

# Fragment types that open a structural heading line; their Nadpis_pod child is the heading's title.
_CZ_HEADINGS = {"Cast", "Hlava", "Dil", "Oddil"}


def _get(url: str, headers: dict[str, str]) -> str:
    req = urllib.request.Request(url, headers=headers)
    with urllib.request.urlopen(req, timeout=600) as r:  # noqa: S310 - fixed official hosts
        return r.read().decode("utf-8")


def _strip_tags(fragment: str) -> str:
    fragment = re.sub(r"<sup>.*?</sup>\)?", "", fragment)  # footnote markers like ⁶)
    fragment = re.sub(r"</t[dh]>", " | ", fragment)
    fragment = re.sub(r"</tr>", "\n", fragment)
    text = html.unescape(re.sub(r"<[^>]+>", "", fragment))
    return "\n".join(" ".join(line.split()) for line in text.splitlines() if line.strip())


# --- e-Sbírka --------------------------------------------------------------------------------------


def esbirka_rows(zneni: str) -> list[dict[str, str]]:
    # One line, GET: the endpoint's firewall rejects POST and multi-line queries.
    query = (
        "PREFIX s: <https://slovník.gov.cz/datový/sbírka/pojem/> "
        "SELECT ?h ?typ ?text WHERE { "
        f"?z s:má-předka+ <{zneni}/dokument/norma> ; "
        "s:hierarchie-fragmentu-znění-právního-aktu ?h ; s:obsahuje-fragment ?f . "
        "?f s:má-typ-fragmentu ?typ . OPTIONAL { ?f s:text-fragmentu ?text } }"
    )
    url = ESBIRKA_SPARQL + "?" + urllib.parse.urlencode({"query": query})
    rows = list(csv.DictReader(io.StringIO(_get(url, {"Accept": "text/csv"}))))
    if not rows:
        raise RuntimeError(f"e-Sbírka returned no fragments for {zneni}")
    return rows


def render_esbirka(rows: list[dict[str, str]]) -> str:
    """Order fragments by their hierarchy path and emit one line per fragment (cz_statute layout)."""
    rows = sorted(rows, key=lambda r: [int(x) for x in r["h"].strip("/").split("/")])
    lines: list[str] = []
    prev_type = None
    group_heading = None  # Nadpis_nad: heading over the next section, used if it has none of its own
    for r in rows:
        typ = r["typ"].rsplit("/", 1)[-1]
        text = _strip_tags(r.get("text") or "")
        if typ == "Nadpis_nad":
            group_heading = text
        elif typ == "Nadpis_pod" and prev_type in _CZ_HEADINGS | {"Paragraf"}:
            lines.append(text)  # title of a part/chapter, or the section's own heading
            group_heading = None
        else:
            if prev_type == "Paragraf" and group_heading:
                lines.append(group_heading)
                group_heading = None
            if text:
                lines.append(text)
        prev_type = typ
    return "\n".join(lines) + "\n"


# --- EU Publications Office (Cellar) ---------------------------------------------------------------


class _OJParser(HTMLParser):
    """Flatten Official Journal XHTML to one line per block; a points table row becomes "(a) text"."""

    def __init__(self) -> None:
        super().__init__()
        self.lines: list[str] = []
        self._buf: list[str] = []
        self._row: list[str] | None = None
        self._skip = 0  # depth inside footnotes / note markers
        self._stop = False

    def handle_starttag(self, tag, attrs):
        cls = dict(attrs).get("class") or ""
        if "oj-final" in cls or "oj-signatory" in cls:
            self._stop = True
        if self._skip or "oj-note" in cls:
            self._skip += 1
        elif tag == "tr":
            self._row = []

    def handle_endtag(self, tag):
        if self._skip:
            self._skip -= 1
            return
        if tag == "p":
            text = " ".join("".join(self._buf).split())
            self._buf = []
            if text and not self._stop:
                (self._row.append(text) if self._row is not None else self.lines.append(text))
        elif tag == "tr" and self._row is not None:
            if self._row and not self._stop:
                self.lines.append(" ".join(self._row))
            self._row = None

    def handle_data(self, data):
        if not self._skip:
            self._buf.append(data)


def render_oj_xhtml(xhtml: str) -> str:
    p = _OJParser()
    p.feed(xhtml)
    return "\n".join(p.lines) + "\n"


def cellar_xhtml(celex: str) -> str:
    return _get(CELLAR + celex, {"Accept": "application/xhtml+xml", "Accept-Language": "eng"})


# --- CLI -------------------------------------------------------------------------------------------


def fetch_text(spec: dict) -> str:
    if spec["kind"] == "esbirka_sparql":
        return render_esbirka(esbirka_rows(spec["zneni"]))
    if spec["kind"] == "cellar_xhtml":
        return render_oj_xhtml(cellar_xhtml(spec["celex"]))
    raise ValueError(f"unknown fetch kind {spec['kind']!r}")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--sources", type=Path, required=True)
    args = parser.parse_args(argv)
    repo_root = args.sources.resolve().parent.parent
    for source in yaml.safe_load(args.sources.read_text(encoding="utf-8"))["sources"]:
        text = fetch_text(source["fetch"])
        out = repo_root / source["raw_file"]
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(text, encoding="utf-8")
        print(f"{source['id']}: {len(text.splitlines())} lines -> {source['raw_file']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
