"""
Cursor Pagination Module.

Provides cursor pagination helpers and auto-paginating generators conforming to
Fluxora API cursor pagination semantics (cursor, limit, direction, next_cursor).
"""

from typing import Generic, TypeVar, List, Callable, Generator, Optional, Any, Dict
from fluxora.models import PaginationMeta

T = TypeVar("T")


class Page(Generic[T]):
    """
    Container representing a single paginated page of results.

    Attributes:
        items (List[T]): List of items on current page.
        pagination (PaginationMeta): Metadata for pagination state.
    """

    def __init__(self, items: List[T], pagination: PaginationMeta) -> None:
        self.items = items
        self.pagination = pagination

    def __len__(self) -> int:
        return len(self.items)

    def __getitem__(self, index: int) -> T:
        return self.items[index]


class CursorPaginator(Generic[T]):
    """
    Generator wrapper that automates fetching consecutive cursor-paginated pages.

    Args:
        fetch_fn (Callable[[Optional[str], int], Page[T]]): Callable that receives (cursor, limit)
            and returns a Page[T] instance.
        limit (int): Maximum items per page requested (1 to 100). Default 20.
        initial_cursor (Optional[str]): Starting cursor string.
        max_pages (Optional[int]): Cap on total pages to fetch.
    """

    def __init__(
        self,
        fetch_fn: Callable[..., Any],
        limit: int = 20,
        initial_cursor: Optional[str] = None,
        max_pages: Optional[int] = None,
    ) -> None:
        self.fetch_fn = fetch_fn
        self.limit = max(1, min(100, limit))
        self.cursor = initial_cursor
        self.max_pages = max_pages

    def pages(self) -> Generator[Page[T], None, None]:
        """
        Yield consecutive Page[T] objects until no more pages remain or max_pages limit is reached.

        Yields:
            Page[T]: Next page container object.
        """
        page_count = 0
        current_cursor = self.cursor

        while True:
            if self.max_pages is not None and page_count >= self.max_pages:
                break

            page: Page[T] = self.fetch_fn(cursor=current_cursor, limit=self.limit)
            page_count += 1
            yield page

            meta = page.pagination
            if not meta.has_next or not meta.next_cursor:
                break

            # Avoid infinite loop if cursor doesn't advance
            if meta.next_cursor == current_cursor:
                break

            current_cursor = meta.next_cursor

    def items(self) -> Generator[T, None, None]:
        """
        Yield individual items across all paginated pages.

        Yields:
            T: Next domain entity item.
        """
        for page in self.pages():
            for item in page.items:
                yield item

    def __iter__(self) -> Generator[T, None, None]:
        """Default iteration yields individual items across pages."""
        return self.items()
