import re
from concurrent.futures import ThreadPoolExecutor, TimeoutError as FuturesTimeoutError

SEARCH_TIMEOUT_SECONDS = 25


def run_web_search(query: str, max_results: int = 5) -> str:
    """Search the web using DuckDuckGo and return formatted results."""
    search_query = _clean_query(query)
    if not search_query:
        return "Web search error: No valid search query provided."

    results, error = _fetch_results(search_query, max_results)
    if error:
        return error

    if not results:
        return (
            f"No web results found for: {search_query}\n\n"
            "Try rephrasing the query or check your internet connection."
        )

    lines = [f"Search results for: {search_query}\n"]
    for idx, item in enumerate(results, start=1):
        title = item.get("title", "Untitled")
        snippet = item.get("body", item.get("snippet", "No description available."))
        url = item.get("href", item.get("url", ""))
        lines.append(f"{idx}. {title}")
        lines.append(f"   {snippet}")
        if url:
            lines.append(f"   Source: {url}")
        lines.append("")

    return "\n".join(lines).strip()


def _fetch_results(search_query: str, max_results: int) -> tuple[list[dict], str | None]:
    """Try multiple DuckDuckGo client libraries for reliability."""
    fetchers = [_search_with_ddgs, _search_with_duckduckgo_search]
    errors: list[str] = []

    for fetch in fetchers:
        try:
            with ThreadPoolExecutor(max_workers=1) as pool:
                future = pool.submit(fetch, search_query, max_results)
                results = future.result(timeout=SEARCH_TIMEOUT_SECONDS)
            if results:
                return results, None
        except FuturesTimeoutError:
            return [], "Web search error: Request timed out. Please try again."
        except ImportError as exc:
            errors.append(str(exc))
        except Exception as exc:
            errors.append(str(exc))

    if errors:
        return [], f"Web search error: Unable to fetch results ({errors[-1]})."
    return [], None


def _search_with_ddgs(search_query: str, max_results: int) -> list[dict]:
    from ddgs import DDGS

    with DDGS() as ddgs:
        return list(ddgs.text(search_query, max_results=max_results))


def _search_with_duckduckgo_search(search_query: str, max_results: int) -> list[dict]:
    from duckduckgo_search import DDGS

    with DDGS() as ddgs:
        return list(ddgs.text(search_query, max_results=max_results))


def _clean_query(text: str) -> str:
    prefixes = [
        "search the web for",
        "search for",
        "find online",
        "look up",
        "web search for",
        "web search",
        "search",
        "find",
        "latest",
    ]
    query = text.strip()
    lower = query.lower()

    for prefix in prefixes:
        if lower.startswith(prefix):
            query = query[len(prefix):].strip()
            lower = query.lower()

    query = query.strip("?.! ")
    return query if len(query) >= 3 else text.strip()


def summarize_search_output(search_output: str) -> str:
    """Build a readable summary from raw web search output."""
    if search_output.startswith("Web search error") or search_output.startswith("No web results"):
        return search_output

    lines = [line.rstrip() for line in search_output.split("\n")]
    title = next((line.strip() for line in lines if line.strip()), "Web Search Summary")

    points: list[str] = []
    current_title = ""

    for line in lines:
        stripped = line.strip()
        if not stripped or stripped == title:
            continue

        if re.match(r"^\d+\.\s+", stripped):
            current_title = re.sub(r"^\d+\.\s+", "", stripped).strip()
            continue

        if stripped.startswith("Source:"):
            continue

        snippet = stripped
        if len(snippet) > 30:
            point = f"{current_title}: {snippet}" if current_title else snippet
            if point not in points:
                points.append(point[:220])

    if not points:
        return search_output

    bullet_text = "\n".join(f"- {point}" for point in points[:5])
    return f"{title}\n\nKey findings:\n{bullet_text}"
