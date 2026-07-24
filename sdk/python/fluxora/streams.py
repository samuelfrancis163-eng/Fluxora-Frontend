"""
Streams Sub-Client Module.

Provides API client methods for creating, retrieving, listing, cancelling,
and performing withdrawals on Fluxora real-time payment streams.
"""

from typing import TYPE_CHECKING, Optional, Dict, Any, Union
from fluxora.models import Stream, CreateStreamRequest, StreamListResponse
from fluxora.pagination import CursorPaginator, Page

if TYPE_CHECKING:
    from fluxora.client import FluxoraClient


class StreamsResource:
    """
    Resource client managing `/streams` API endpoints.

    Args:
        client (FluxoraClient): Reference to initialized parent Fluxora client.
    """

    def __init__(self, client: "FluxoraClient") -> None:
        self._client = client

    def list(
        self,
        cursor: Optional[str] = None,
        limit: int = 20,
        direction: str = "next",
        status: Optional[str] = None,
    ) -> StreamListResponse:
        """
        List payment streams with optional pagination filters.

        Args:
            cursor (Optional[str]): Opaque pagination cursor string.
            limit (int): Items per page (1..100). Default 20.
            direction (str): 'next' or 'prev'. Default 'next'.
            status (Optional[str]): Filter by stream status ('active', 'completed', 'cancelled', 'paused').

        Returns:
            StreamListResponse: Response object containing list of Stream objects and PaginationMeta.

        Raises:
            APIError: If the server returns an HTTP error status code.
        """
        params: Dict[str, Any] = {
            "limit": max(1, min(100, limit)),
            "direction": direction,
        }
        if cursor:
            params["cursor"] = cursor
        if status:
            params["status"] = status

        data = self._client.request("GET", "/streams", params=params)
        return StreamListResponse.from_dict(data)

    def list_paginated(
        self,
        limit: int = 20,
        status: Optional[str] = None,
        max_pages: Optional[int] = None,
    ) -> CursorPaginator[Stream]:
        """
        Create a CursorPaginator for auto-paginating through streams.

        Args:
            limit (int): Page batch limit (1..100). Default 20.
            status (Optional[str]): Optional status filter.
            max_pages (Optional[int]): Maximum number of pages to fetch.

        Returns:
            CursorPaginator[Stream]: Auto-paginating iterator over Stream objects.
        """
        def fetch_page(cursor: Optional[str] = None, limit: int = 20) -> Page[Stream]:
            resp = self.list(cursor=cursor, limit=limit, status=status)
            return Page(items=resp.data, pagination=resp.pagination)

        return CursorPaginator(fetch_fn=fetch_page, limit=limit, max_pages=max_pages)

    def get(self, stream_id: str) -> Stream:
        """
        Retrieve details for a single stream by ID.

        Args:
            stream_id (str): Unique stream identifier.

        Returns:
            Stream: Strongly-typed stream entity.

        Raises:
            NotFoundError: If the stream is not found.
            APIError: On general HTTP failures.
        """
        if not stream_id or not isinstance(stream_id, str):
            raise ValueError("stream_id must be a non-empty string")

        data = self._client.request("GET", f"/streams/{stream_id}")
        return Stream.from_dict(data)

    def create(
        self,
        recipient: str,
        amount: str,
        token_symbol: str,
        duration_seconds: int,
        title: Optional[str] = None,
        idempotency_key: Union[str, bool] = True,
    ) -> Stream:
        """
        Create a new payment stream.

        Args:
            recipient (str): Recipient wallet address.
            amount (str): Token amount formatted as string.
            token_symbol (str): Asset symbol (e.g., 'XLM').
            duration_seconds (int): Stream runtime duration in seconds.
            title (Optional[str]): Optional stream title.
            idempotency_key (Union[str, bool]): Custom key string, or True (default) to auto-generate UUID.

        Returns:
            Stream: Created stream object.

        Raises:
            ValidationError: If inputs fail schema requirements.
            APIError: On duplicate key execution or server failure.
        """
        payload = CreateStreamRequest(
            recipient=recipient,
            amount=amount,
            token_symbol=token_symbol,
            duration_seconds=duration_seconds,
            title=title,
        ).to_dict()

        data = self._client.request(
            "POST",
            "/streams",
            json=payload,
            idempotency_key=idempotency_key,
        )
        return Stream.from_dict(data)

    def cancel(
        self,
        stream_id: str,
        idempotency_key: Union[str, bool] = True,
    ) -> Stream:
        """
        Cancel an active stream and refund remaining unaccrued balance.

        Args:
            stream_id (str): Stream identifier to cancel.
            idempotency_key (Union[str, bool]): Idempotency key or True for auto-generation.

        Returns:
            Stream: Updated stream record.
        """
        if not stream_id or not isinstance(stream_id, str):
            raise ValueError("stream_id must be a non-empty string")

        data = self._client.request(
            "POST",
            f"/streams/{stream_id}/cancel",
            idempotency_key=idempotency_key,
        )
        return Stream.from_dict(data)

    def withdraw(
        self,
        stream_id: str,
        amount: Optional[str] = None,
        idempotency_key: Union[str, bool] = True,
    ) -> Dict[str, Any]:
        """
        Withdraw accrued tokens from a payment stream.

        Args:
            stream_id (str): Target stream identifier.
            amount (Optional[str]): Partial withdrawal amount, or None to withdraw full accrued balance.
            idempotency_key (Union[str, bool]): Idempotency key string or True.

        Returns:
            Dict[str, Any]: Dictionary containing stream_id, amount_withdrawn, and tx_hash.
        """
        if not stream_id or not isinstance(stream_id, str):
            raise ValueError("stream_id must be a non-empty string")

        payload = {"amount": amount} if amount is not None else None
        return self._client.request(
            "POST",
            f"/streams/{stream_id}/withdraw",
            json=payload,
            idempotency_key=idempotency_key,
        )
