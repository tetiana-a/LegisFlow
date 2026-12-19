"""Retrieval eval: does law search put the right section near the top?

Runs the same keyword (BM25) search the live demo uses, over data/chunks.json, against the
hand-labelled questions in evals/retrieval.jsonl. Deterministic, no API key, runs in CI.

    python evals/run_retrieval.py            # print the table, write evals/results/retrieval-<date>.json
    python evals/run_retrieval.py --check    # also fail if a metric is below evals/thresholds.yaml
"""

import argparse
import datetime as dt
import json
import sys
from collections import defaultdict
from pathlib import Path

import yaml

from retrieval.ranking import BM25

ROOT = Path(__file__).resolve().parent.parent
KS = (1, 3, 5)


def section_id(chunk: dict) -> str:
    return f"{chunk['source']}:{chunk['section']}"


def ranked_sections(bm25: BM25, chunks: list[dict], query: str, depth: int = 10) -> list[str]:
    """Sections in rank order (a section counts once, at its best paragraph)."""
    scores = bm25.scores(query)
    order = sorted((i for i, s in enumerate(scores) if s > 0), key=lambda i: (-scores[i], i))
    seen: list[str] = []
    for i in order:
        sid = section_id(chunks[i])
        if sid not in seen:
            seen.append(sid)
        if len(seen) == depth:
            break
    return seen


def score(ranked: list[str], expected: list[str]) -> dict[str, float]:
    rank = next((r for r, sid in enumerate(ranked, start=1) if sid in expected), None)
    out = {f"recall@{k}": float(rank is not None and rank <= k) for k in KS}
    out["mrr"] = 1 / rank if rank else 0.0
    return out


def mean(rows: list[dict[str, float]]) -> dict[str, float]:
    return {m: round(sum(r[m] for r in rows) / len(rows), 3) for m in rows[0]}


def evaluate(cases: list[dict], chunks: list[dict]) -> dict:
    bm25 = BM25([c["search_text"] for c in chunks])
    per_case, scores, groups = [], [], defaultdict(list)
    for case in cases:
        ranked = ranked_sections(bm25, chunks, case["query"])
        s = score(ranked, case["expected"])
        per_case.append({"id": case["id"], "lang": case["lang"], "top3": ranked[:3], **s})
        scores.append(s)
        groups[case["lang"]].append(s)
    return {
        "overall": mean(scores),
        "by_language": {lang: {"n": len(rows), **mean(rows)} for lang, rows in sorted(groups.items())},
        "cases": per_case,
    }


def table(result: dict) -> str:
    cols = [f"recall@{k}" for k in KS] + ["mrr"]
    lines = ["| Questions | n | " + " | ".join(cols) + " |", "|---|---|" + "---|" * len(cols)]
    lines.append(
        f"| all | {len(result['cases'])} | " + " | ".join(f"{result['overall'][c]:.2f}" for c in cols) + " |"
    )
    for lang, m in result["by_language"].items():
        lines.append(f"| {lang} | {m['n']} | " + " | ".join(f"{m[c]:.2f}" for c in cols) + " |")
    return "\n".join(lines)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--check", action="store_true", help="exit 1 if below thresholds")
    args = ap.parse_args()

    cases = [
        json.loads(line) for line in (ROOT / "evals/retrieval.jsonl").read_text().splitlines() if line.strip()
    ]
    chunks = json.loads((ROOT / "data/chunks.json").read_text())
    result = evaluate(cases, chunks)
    result["run_at"] = dt.date.today().isoformat()
    result["search"] = "BM25 over data/chunks.json (same as the live demo)"

    out = ROOT / f"evals/results/retrieval-{result['run_at']}.json"
    out.parent.mkdir(exist_ok=True)
    out.write_text(json.dumps(result, ensure_ascii=False, indent=1) + "\n")
    print(table(result))
    misses = [c["id"] for c in result["cases"] if c["recall@3"] == 0]
    print(f"\nMissed in top 3: {', '.join(misses) or 'none'}")

    if args.check:
        limits = yaml.safe_load((ROOT / "evals/thresholds.yaml").read_text())["retrieval"]
        failed = {m: (result["overall"][m], lim) for m, lim in limits.items() if result["overall"][m] < lim}
        for m, (got, lim) in failed.items():
            print(f"FAIL {m}: {got:.3f} < {lim}", file=sys.stderr)
        return 1 if failed else 0
    return 0


if __name__ == "__main__":
    sys.exit(main())
