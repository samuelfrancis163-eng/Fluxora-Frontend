"""
Webhooks Sub-Client Module.

Provides API client methods for creating, managing, listing, deleting,
and verifying signature authenticity of Fluxora webhooks.
"""

from typing import TYPE_CHECKING, Optional, List, Dict, Any, Union
from fluxora.models import (
    Webhook,
    CreateWebhookRequest,
    WebhookListResponse,
    VerifyWebhookRequest,
    VerifyWebhookResponse,
)
from fluxora.pagination import CursorPaginator, Page

if TYPE_CHECKING:
    from fluxora.client import FluxoraClient


class WebhooksResource:
    """
    Resource client managing `/webhooks` API endpoints.

    Args:
        client (FluxoraClient): Reference to parent Fluxora client instance.
    """

    def __init__(self, client: "FluxoraClient") -> None:
        self._client = client

    def list(
        self,
        cursor: Optional[str] = None,
        limit: int = 20,
    ) -> WebhookListResponse:
        """
        List registered webhooks.

        Args:
            cursor (Optional[str]): Pagination cursor string.
            limit (int): Items per page (1..100). Default 20.

        Returns:
            WebhookListResponse: List of webhooks and pagination metadata.
        """
        params: Dict[str, Any] = {"limit": max(1, min(100, limit))}
        if cursor:
            params["cursor"] = cursor

        data = self._client.request("GET", "/webhooks", params=params)
        return WebhookListResponse.from_dict(data)

    def list_paginated(
        self,
        limit: int = 20,
        max_pages: Optional[int] = None,
    ) -> CursorPaginator[Webhook]:
        """
        Create a CursorPaginator for auto-paginating through webhooks.

        Args:
            limit (int): Page batch size limit.
            max_pages (Optional[int]): Cap on pages fetched.

        Returns:
            CursorPaginator[Webhook]: Iterator over Webhook objects.
        """
        def fetch_page(cursor: Optional[str] = None, limit: int = 20) -> Page[Webhook]:
            resp = self.list(cursor=cursor, limit=limit)
            return Page(items=resp.data, pagination=resp.pagination)

        return CursorPaginator(fetch_fn=fetch_page, limit=limit, max_pages=max_pages)

    def get(self, webhook_id: str) -> Webhook:
        """
        Get details for a registered webhook endpoint.

        Args:
            webhook_id (str): Webhook unique identifier.

        Returns:
            Webhook: Webhook record.
        """
        if not webhook_id or not isinstance(webhook_id, str):
            raise ValueError("webhook_id must be a non-empty string")

        data = self._client.request("GET", f"/webhooks/{webhook_id}")
        return Webhook.from_dict(data)

    def create(
        self,
        url: str,
        events: List[str],
        idempotency_key: Union[str, bool] = True,
    ) -> Webhook:
        """
        Register a new webhook HTTP endpoint.

        Args:
            url (str): Destination HTTPS URL.
            events (List[str]): Subscribed event names.
            idempotency_key (Union[str, bool]): Idempotency key or True for auto-generation.

        Returns:
            Webhook: Created webhook entity.
        """
        payload = CreateWebhookRequest(url=url, events=events).to_dict()
        data = self._client.request(
            "POST",
            "/webhooks",
            json=payload,
            idempotency_key=idempotency_key,
        )
        return Webhook.from_dict(data)

    def delete(self, webhook_id: str) -> bool:
        """
        Delete a registered webhook endpoint.

        Args:
            webhook_id (str): Unique webhook identifier.

        Returns:
            bool: True if deletion was successful.
        """
        if not webhook_id or not isinstance(webhook_id, str):
            raise ValueError("webhook_id must be a non-empty string")

        self._client.request("DELETE", f"/webhooks/{webhook_id}")
        return True

    def verify(
        self,
        payload: str,
        signature: str,
        secret: str,
    ) -> VerifyWebhookResponse:
        """
        Verify the authenticity of a received webhook payload signature.

        Args:
            payload (str): Raw HTTP request body string.
            signature (str): Signature string from request header.
            secret (str): Webhook secret key.

        Returns:
            VerifyWebhookResponse: Verification result object.
        """
        req_payload = VerifyWebhookRequest(
            payload=payload,
            signature=signature,
            secret=secret,
        ).to_dict()

        data = self._client.request("POST", "/webhooks/verify", json=req_payload)
        return VerifyWebhookResponse.from_dict(data)
