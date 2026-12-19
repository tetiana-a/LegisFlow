"""Run data/sample_questions.yaml against a running retrieval service and print the citations.

    python -m retrieval.sample_queries --url http://localhost:8000 --questions ../../data/sample_questions.yaml
"""

import argparse
import json
import urllib.request
from pathlib import Path

import yaml


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", default="http://localhost:8000")
    parser.add_argument("--questions", type=Path, required=True)
    parser.add_argument("-k", type=int, default=3)
    args = parser.parse_args(argv)

    questions = yaml.safe_load(args.questions.read_text(encoding="utf-8"))["questions"]
    cited = 0
    for q in questions:
        req = urllib.request.Request(
            f"{args.url}/search",
            data=json.dumps({"query": q["query"], "k": args.k}).encode(),
            headers={"Content-Type": "application/json"},
        )
        with urllib.request.urlopen(req, timeout=30) as resp:
            body = json.load(resp)
        sections = [f"{r['source']} {r['section']}" for r in body["results"]]
        cited += bool(sections)
        hit = any(r["section"] == q["expected_section"] for r in body["results"])
        print(f"{'HIT ' if hit else 'MISS'} {q['query']}\n     -> {', '.join(sections) or 'nothing found'}")
    print(f"\n{cited}/{len(questions)} questions returned cited sections")
    return 0 if cited == len(questions) else 1


if __name__ == "__main__":
    raise SystemExit(main())
