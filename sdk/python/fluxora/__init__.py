"""
Fluxora Python SDK.

A typed client library for interacting with the Fluxora Stream and Webhook backend API.
"""

from fluxora.client import FluxoraClient
from fluxora.models import (
    Stream,
    CreateStreamRequest,
    StreamListResponse,
    Webhook,
    CreateWebhookRequest,
    WebhookListResponse,
    PaginationMeta,
    VerifyWebhookRequest,
    VerifyWebhookResponse,
)
from fluxora.pagination import Page, CursorPaginator
from fluxora.idempotency import (
    generate_idempotency_key,
    validate_idempotency_key,
    prepare_idempotency_headers,
)
from fluxora.exceptions import (
    FluxoraError,
    APIError,
    NotFoundError,
    ValidationError,
    AuthenticationError,
    RateLimitError,
)

__version__ = "0.1.0"
__all__ = [
    "FluxoraClient",
    "Stream",
    "CreateStreamRequest",
    "StreamListResponse",
    "Webhook",
    "CreateWebhookRequest",
    "WebhookListResponse",
    "PaginationMeta",
    "VerifyWebhookRequest",
    "VerifyWebhookResponse",
    "Page",
    "CursorPaginator",
    "generate_idempotency_key",
    "validate_idempotency_key",
    "prepare_idempotency_headers",
    "FluxoraError",
    "APIError",
    "NotFoundError",
    "ValidationError",
    "AuthenticationError",
    "RateLimitError",
]
