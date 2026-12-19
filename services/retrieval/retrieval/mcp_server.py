"""Read-only MCP server over the LegisFlow law corpus (Czech Labour Code, GDPR).

Run over stdio, e.g. from Claude Desktop (see docs/mcp.md):
    CORPUS_SOURCES=/path/to/legisflow/data/sources.yaml python -m retrieval.mcp_server
"""

from collections.abc import Callable

from mcp.server import MCPServer
from mcp.server.mcpserver.exceptions import ToolError

from .api import DISCLAIMER, get_index
from .models import Chunk, SearchResult
from .store import Index


def create_server(index: Callable[[], Index] = get_index) -> MCPServer:
    server = MCPServer(
        "LegisFlow law search",
        instructions=f"Search Czech labour law and the GDPR and read whole sections. {DISCLAIMER}",
    )

    @server.tool()
    def search_law(query: str, k: int = 5) -> list[SearchResult]:
        """Search the Czech Labour Code (Czech) and the GDPR (English) for relevant paragraphs.

        Each result carries the section number, heading and the official URL.
        An empty list means nothing passed the relevance threshold.
        """
        query = query.strip()
        if not 2 <= len(query) <= 1000:
            raise ToolError("query must be 2 to 1000 characters")
        return index().search(query, k=max(1, min(k, 20)))

    @server.tool()
    def get_section(source: str, section: str) -> list[Chunk]:
        """Return every paragraph of one section, e.g. source="cz-labour-code", section="§ 52"."""
        paragraphs = index().get_section(source, section)
        if not paragraphs:
            raise ToolError(f"No section {section!r} in source {source!r}")
        return paragraphs

    return server


mcp = create_server()

if __name__ == "__main__":
    mcp.run()
