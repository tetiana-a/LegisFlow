import pytest

pytest.importorskip("mcp")

from mcp.client import Client  # noqa: E402

from retrieval.mcp_server import create_server  # noqa: E402
from retrieval.store import InMemoryIndex  # noqa: E402

pytestmark = pytest.mark.anyio


@pytest.fixture
def anyio_backend():
    return "asyncio"


@pytest.fixture
def server(cz_chunks, eu_chunks, embedder):
    index = InMemoryIndex(cz_chunks + eu_chunks, embedder, min_similarity=0.1)
    return create_server(lambda: index)


async def test_lists_read_only_tools(server):
    async with Client(server) as client:
        names = sorted(t.name for t in (await client.list_tools()).tools)
    assert names == ["get_section", "search_law"]


async def test_search_law_returns_cited_paragraphs(server):
    async with Client(server) as client:
        result = await client.call_tool("search_law", {"query": "right to erasure of personal data", "k": 2})
    assert not result.is_error
    top = result.structured_content["result"][0]
    assert (top["source"], top["section"]) == ("eu-test", "Article 17")
    assert top["url"].startswith("https://")


async def test_get_section_and_errors(server):
    async with Client(server) as client:
        section = await client.call_tool("get_section", {"source": "cz-test", "section": "§ 35"})
        missing = await client.call_tool("get_section", {"source": "cz-test", "section": "§ 9999"})
        bad = await client.call_tool("search_law", {"query": "x"})
    assert {p["section"] for p in section.structured_content["result"]} == {"§ 35"}
    assert missing.is_error and bad.is_error
