# LegisFlow MCP server

`services/retrieval/retrieval/mcp_server.py` exposes the law corpus to any
[Model Context Protocol](https://modelcontextprotocol.io) client, such as Claude Desktop,
over stdio. It is **read-only** and has two tools:

| Tool | Input | Returns |
| --- | --- | --- |
| `search_law` | `query` (2–1000 chars), `k` (1–20, default 5) | Paragraphs with law, section, heading, official URL and score; an empty list when nothing passes the relevance threshold |
| `get_section` | `source` (`cz-labour-code` or `eu-gdpr`), `section` (e.g. `§ 52`, `Article 6`) | Every paragraph of that section, in order |

It uses the same index as the HTTP retrieval service: hybrid search (local embeddings plus
full-text) over the committed law texts, or Postgres when `DATABASE_URL` is set.

> LegisFlow highlights possible legal risks for review by a qualified person. It does not give legal advice.

## Run it

```bash
cd services/retrieval
pip install -e '.[mcp]'
CORPUS_SOURCES="$(pwd)/../../data/sources.yaml" python -m retrieval.mcp_server
```

The first start downloads the embedding model (fastembed,
`paraphrase-multilingual-MiniLM-L12-v2`) and embeds the corpus; set `CORPUS_VECTORS` to a
`.npy` path to cache the vectors between starts.

## Connect Claude Desktop

Add this to `claude_desktop_config.json` (Settings → Developer → Edit config), with absolute
paths for your machine, then restart Claude Desktop:

```json
{
  "mcpServers": {
    "legisflow": {
      "command": "/absolute/path/to/python",
      "args": ["-m", "retrieval.mcp_server"],
      "cwd": "/absolute/path/to/legisflow/services/retrieval",
      "env": {
        "CORPUS_SOURCES": "/absolute/path/to/legisflow/data/sources.yaml",
        "CORPUS_VECTORS": "/absolute/path/to/legisflow/data/vectors.npy"
      }
    }
  }
}
```

Then ask, for example: *"Use legisflow to find what the Czech Labour Code says about the probation period."*

## Tests

`tests/test_mcp_server.py` starts the server in memory with the MCP client, checks that only
the two read-only tools are listed, that `search_law` returns cited paragraphs, and that bad
input and unknown sections return tool errors. They run in CI with the other Python tests.
