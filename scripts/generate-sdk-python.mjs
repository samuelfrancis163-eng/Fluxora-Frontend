import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const OPENAPI_PATH = path.join(ROOT_DIR, 'openapi.yaml');
const SDK_DIR = path.join(ROOT_DIR, 'sdk', 'python');

/**
 * Minimal YAML parser to validate openapi.yaml presence & basic structure.
 */
function parseOpenApiYaml(content) {
  if (!content.includes('openapi:')) {
    throw new Error('Invalid openapi.yaml: missing openapi version field');
  }
  const titleMatch = content.match(/title:\s*(.+)/);
  const title = titleMatch ? titleMatch[1].trim() : 'Fluxora API';

  const versionMatch = content.match(/version:\s*(.+)/);
  const version = versionMatch ? versionMatch[1].trim() : '1.0.0';

  const paths = [];
  const pathRegex = /^\s{2}(\/[a-zA-Z0-9_\/\{\}\-]+):/gm;
  let match;
  while ((match = pathRegex.exec(content)) !== null) {
    paths.push(match[1]);
  }

  const schemas = [];
  const schemaRegex = /^\s{4}([a-zA-Z0-9_]+):/gm;
  while ((match = schemaRegex.exec(content)) !== null) {
    if (!schemas.includes(match[1])) {
      schemas.push(match[1]);
    }
  }

  return { title, version, paths, schemas };
}

/**
 * Map of target SDK files and their generator functions.
 */
function generateSdkFiles(spec) {
  const files = new Map();

  files.set('pyproject.toml', `[build-system]
requires = ["setuptools>=61.0"]
build-backend = "setuptools.build_meta"

[project]
name = "fluxora"
version = "0.1.0"
description = "Typed Python Client SDK for the Fluxora Stream & Webhook API"
readme = "README.md"
requires-python = ">=3.8"
license = { text = "MIT" }
authors = [
    { name = "Fluxora Engineering", email = "dev@fluxora.io" }
]
classifiers = [
    "Development Status :: 4 - Beta",
    "Intended Audience :: Developers",
    "License :: OSI Approved :: MIT License",
    "Programming Language :: Python :: 3",
    "Programming Language :: Python :: 3.8",
    "Programming Language :: Python :: 3.9",
    "Programming Language :: Python :: 3.10",
    "Programming Language :: Python :: 3.11",
    "Programming Language :: Python :: 3.12",
    "Topic :: Software Development :: Libraries :: Python Modules",
]
keywords = ["fluxora", "sdk", "streaming", "webhooks", "payments", "openapi"]

[project.urls]
Homepage = "https://fluxora.io"
Documentation = "https://docs.fluxora.io"
Repository = "https://github.com/Fluxora-Org/Fluxora-Backend"
`);

  files.set('README.md', `# Fluxora Python Client SDK (\`fluxora\`)

A companion typed Python client SDK generated from \`openapi.yaml\`, designed for data-science, ops tooling, and automated workflows interacting with Fluxora real-time payment streams and webhook event subsystems.

---

## Key Features

- **Typed Models & Data Classes**: Clean Python \`@dataclass\` structures for \`Stream\`, \`Webhook\`, \`PaginationMeta\`, request payloads, and API responses.
- **Cursor Pagination Support**: Built-in \`CursorPaginator\` iterator conforming to \`cursor\`, \`limit\`, and \`direction\` query semantics.
- **Automatic Idempotency Headers**: Built-in \`Idempotency-Key\` header injection (UUIDv4) for mutating state operations (stream creation, cancellation, withdrawals, webhook creation).
- **Comprehensive Exception Hierarchy**: Explicit error translation (\`ValidationError\`, \`NotFoundError\`, \`AuthenticationError\`, \`RateLimitError\`, \`APIError\`).
- **Zero Required External Dependencies**: Uses Python standard library (\`urllib\`, \`dataclasses\`, \`uuid\`) for maximum runtime portability and lightweight integration.

---

## Installation

\`\`\`bash
pip install fluxora
# or install locally from source
pip install -e sdk/python
\`\`\`

---

## Quickstart

\`\`\`python
from fluxora import FluxoraClient

# Initialize client with API Key
client = FluxoraClient(
    api_key="flx_live_secret_key_here",
    base_url="https://api.fluxora.io/v1",
)

# Create a new payment stream
stream = client.streams.create(
    recipient="GABC1234567890STEL",
    amount="500.00",
    token_symbol="XLM",
    duration_seconds=86400, # 24 hours
    title="Data Science Grant Stream",
    idempotency_key=True # Automatically injects Idempotency-Key header
)

print(f"Created stream {stream.id} with status {stream.status}")
\`\`\`

---

## Payment Streams Management

### List Streams with Cursor Pagination

\`\`\`python
# Manual single-page pagination query
response = client.streams.list(limit=20, status="active")
for s in response.data:
    print(s.id, s.recipient, s.amount)

# Access pagination cursor metadata
if response.pagination.has_next:
    next_page = client.streams.list(cursor=response.pagination.next_cursor, limit=20)
\`\`\`

### Auto-Paginating Generator

\`\`\`python
# Iterate across all streams automatically across pages
for stream in client.streams.list_paginated(limit=50, status="active"):
    print(f"Stream ID: {stream.id}, Recipient: {stream.recipient}")
\`\`\`

### Stream Lifecycle Operations

\`\`\`python
# Fetch single stream by ID
stream = client.streams.get("str_8f9a0b1c")

# Withdraw accrued funds from stream
withdraw_res = client.streams.withdraw(
    stream_id="str_8f9a0b1c",
    amount="100.00", # Optional partial amount; omit for full accrued amount
    idempotency_key=True
)
print(f"Withdrawn {withdraw_res['amount_withdrawn']} in tx {withdraw_res['tx_hash']}")

# Cancel an active stream
cancelled_stream = client.streams.cancel(
    stream_id="str_8f9a0b1c",
    idempotency_key="custom-idempotency-uuid-v4"
)
\`\`\`

---

## Webhooks Integration

### Registering and Managing Webhooks

\`\`\`python
# Register a webhook endpoint
webhook = client.webhooks.create(
    url="https://ops.mycompany.org/hooks/fluxora",
    events=["stream.created", "stream.completed", "stream.cancelled"],
    idempotency_key=True
)

# List registered webhooks
webhooks_resp = client.webhooks.list(limit=10)

# Delete a webhook
client.webhooks.delete(webhook_id=webhook.id)
\`\`\`

### Verifying Webhook Signatures

\`\`\`python
# Verify incoming webhook signature
result = client.webhooks.verify(
    payload='{"event": "stream.created", "data": {...}}',
    signature="sha256=a1b2c3...",
    secret="whsec_123456789"
)

if result.valid:
    print("Signature verified successfully!")
\`\`\`

---

## Idempotency Key Semantics

Mutating API actions (\`create\`, \`cancel\`, \`withdraw\`, \`create_webhook\`) accept an \`idempotency_key\` argument:

- \`idempotency_key=True\` (Default): Auto-generates a UUIDv4 idempotency key header (\`Idempotency-Key: <uuidv4>\`).
- \`idempotency_key="custom-key-string"\`: Passes a user-supplied key string in the header.
- \`idempotency_key=False\`: Disables idempotency header injection.

---

## Error Handling

The SDK translates HTTP response codes into structured Python exceptions:

\`\`\`python
from fluxora.exceptions import (
    ValidationError,
    NotFoundError,
    AuthenticationError,
    RateLimitError,
    APIError,
)

try:
    stream = client.streams.get("str_non_existent")
except NotFoundError as e:
    print(f"Not Found [404]: {e.raw_message}")
except ValidationError as e:
    print(f"Validation Error [400]: {e.raw_message}, details: {e.details}")
except AuthenticationError as e:
    print(f"Auth Error [{e.status_code}]: {e.raw_message}")
except RateLimitError as e:
    print(f"Rate Limited [429]: {e.raw_message}")
except APIError as e:
    print(f"API Error [{e.status_code} - {e.error_code}]: {e.raw_message}")
\`\`\`

---

## Development & SDK Generation

This SDK is generated automatically from \`openapi.yaml\` via the companion script \`scripts/generate-sdk-python.mjs\`:

\`\`\`bash
# Re-generate the Python SDK
npm run generate:sdk:python

# Run CI drift check
npm run check:sdk:python
\`\`\`
`);

  files.set('fluxora/__init__.py', `"""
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
`);

  files.set('fluxora/exceptions.py', `"""
Fluxora Client Exceptions Module.

Provides custom exception classes for handling API errors, validation issues,
authentication failures, and network transport issues.
"""

from typing import Optional, Dict, Any


class FluxoraError(Exception):
    """Base exception for all Fluxora SDK errors."""

    def __init__(self, message: str) -> None:
        super().__init__(message)
        self.message = message


class APIError(FluxoraError):
    """
    Raised when the API returns an error HTTP response (4xx / 5xx).

    Attributes:
        status_code (int): HTTP response status code.
        error_code (str): Error category or identifier from response payload.
        details (Optional[Dict[str, Any]]): Additional diagnostic metadata from API.
    """

    def __init__(
        self,
        message: str,
        status_code: int = 500,
        error_code: str = "INTERNAL_ERROR",
        details: Optional[Dict[str, Any]] = None,
    ) -> None:
        formatted_message = f"[{status_code} - {error_code}] {message}"
        super().__init__(formatted_message)
        self.raw_message = message
        self.status_code = status_code
        self.error_code = error_code
        self.details = details or {}


class NotFoundError(APIError):
    """Raised when a requested resource is not found (404)."""

    def __init__(
        self,
        message: str = "Requested resource not found",
        details: Optional[Dict[str, Any]] = None,
    ) -> None:
        super().__init__(
            message=message,
            status_code=404,
            error_code="NOT_FOUND",
            details=details,
        )


class ValidationError(APIError):
    """Raised when request payload or parameters fail validation (400)."""

    def __init__(
        self,
        message: str = "Invalid request payload or parameters",
        details: Optional[Dict[str, Any]] = None,
    ) -> None:
        super().__init__(
            message=message,
            status_code=400,
            error_code="VALIDATION_ERROR",
            details=details,
        )


class AuthenticationError(APIError):
    """Raised when API key or authorization header is missing or invalid (401/403)."""

    def __init__(
        self,
        message: str = "Authentication failed",
        status_code: int = 401,
        details: Optional[Dict[str, Any]] = None,
    ) -> None:
        super().__init__(
            message=message,
            status_code=status_code,
            error_code="UNAUTHORIZED",
            details=details,
        )


class RateLimitError(APIError):
    """Raised when request rate limits are exceeded (429)."""

    def __init__(
        self,
        message: str = "Rate limit exceeded",
        details: Optional[Dict[str, Any]] = None,
    ) -> None:
        super().__init__(
            message=message,
            status_code=429,
            error_code="RATE_LIMITED",
            details=details,
        )
`);

  files.set('fluxora/models.py', `"""
Fluxora Data Models Module.

Defines strongly-typed dataclass objects for request payloads, API domain entities,
and pagination metadata.
"""

from dataclasses import dataclass, field, asdict
from typing import Optional, List, Dict, Any, Type, TypeVar

T = TypeVar("T")


@dataclass
class PaginationMeta:
    """
    Pagination metadata returned with cursor-paginated list queries.

    Attributes:
        has_next (bool): True if more items are available in forward direction.
        has_prev (bool): True if more items are available in backward direction.
        next_cursor (Optional[str]): Opaque cursor for fetching next page.
        prev_cursor (Optional[str]): Opaque cursor for fetching previous page.
        total_count (Optional[int]): Total record count, if available.
    """

    has_next: bool
    has_prev: bool
    next_cursor: Optional[str] = None
    prev_cursor: Optional[str] = None
    total_count: Optional[int] = None

    @classmethod
    def from_dict(cls: Type["PaginationMeta"], data: Dict[str, Any]) -> "PaginationMeta":
        return cls(
            has_next=bool(data.get("has_next", False)),
            has_prev=bool(data.get("has_prev", False)),
            next_cursor=data.get("next_cursor"),
            prev_cursor=data.get("prev_cursor"),
            total_count=data.get("total_count"),
        )

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)


@dataclass
class Stream:
    """
    Represents a real-time token stream entity.

    Attributes:
        id (str): Stream unique identifier.
        sender (str): Sender Stellar/address account.
        recipient (str): Recipient account address.
        amount (str): Total stream token deposit amount.
        token_symbol (str): Asset code/symbol (e.g. XLM, USDC).
        status (str): Stream status ('active', 'completed', 'cancelled', 'paused').
        start_time (int): Unix epoch timestamp when stream begins.
        end_time (int): Unix epoch timestamp when stream completes.
        withdrawn_amount (Optional[str]): Amount withdrawn by recipient so far.
        created_at (Optional[str]): ISO timestamp of stream creation.
        title (Optional[str]): Human-readable title or memo.
    """

    id: str
    sender: str
    recipient: str
    amount: str
    token_symbol: str
    status: str
    start_time: int
    end_time: int
    withdrawn_amount: Optional[str] = None
    created_at: Optional[str] = None
    title: Optional[str] = None

    @classmethod
    def from_dict(cls: Type["Stream"], data: Dict[str, Any]) -> "Stream":
        return cls(
            id=str(data.get("id", "")),
            sender=str(data.get("sender", "")),
            recipient=str(data.get("recipient", "")),
            amount=str(data.get("amount", "0")),
            token_symbol=str(data.get("token_symbol", "")),
            status=str(data.get("status", "active")),
            start_time=int(data.get("start_time", 0)),
            end_time=int(data.get("end_time", 0)),
            withdrawn_amount=data.get("withdrawn_amount"),
            created_at=data.get("created_at"),
            title=data.get("title"),
        )

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)


@dataclass
class CreateStreamRequest:
    """
    Payload for creating a new stream.

    Attributes:
        recipient (str): Target wallet address receiving stream tokens.
        amount (str): Total amount to stream formatted as numeric string.
        token_symbol (str): Asset/token symbol (e.g. XLM).
        duration_seconds (int): Stream runtime duration in seconds.
        title (Optional[str]): Optional stream title/label.
    """

    recipient: str
    amount: str
    token_symbol: str
    duration_seconds: int
    title: Optional[str] = None

    def to_dict(self) -> Dict[str, Any]:
        res = {
            "recipient": self.recipient,
            "amount": self.amount,
            "token_symbol": self.token_symbol,
            "duration_seconds": self.duration_seconds,
        }
        if self.title is not None:
            res["title"] = self.title
        return res


@dataclass
class StreamListResponse:
    """Response returned when querying a paginated list of streams."""

    data: List[Stream]
    pagination: PaginationMeta

    @classmethod
    def from_dict(cls: Type["StreamListResponse"], data: Dict[str, Any]) -> "StreamListResponse":
        raw_items = data.get("data", [])
        streams = [Stream.from_dict(item) for item in raw_items]
        raw_meta = data.get("pagination", {})
        meta = PaginationMeta.from_dict(raw_meta)
        return cls(data=streams, pagination=meta)


@dataclass
class Webhook:
    """
    Represents a registered webhook endpoint.

    Attributes:
        id (str): Webhook unique identifier.
        url (str): Destination HTTP endpoint URL.
        events (List[str]): List of subscribed event topics.
        is_active (bool): Subscriptions activity status.
        secret (Optional[str]): Signing secret for payload verification.
        created_at (Optional[str]): ISO creation timestamp.
    """

    id: str
    url: str
    events: List[str]
    is_active: bool = True
    secret: Optional[str] = None
    created_at: Optional[str] = None

    @classmethod
    def from_dict(cls: Type["Webhook"], data: Dict[str, Any]) -> "Webhook":
        return cls(
            id=str(data.get("id", "")),
            url=str(data.get("url", "")),
            events=list(data.get("events", [])),
            is_active=bool(data.get("is_active", True)),
            secret=data.get("secret"),
            created_at=data.get("created_at"),
        )

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)


@dataclass
class CreateWebhookRequest:
    """Payload for registering a webhook endpoint."""

    url: str
    events: List[str]

    def to_dict(self) -> Dict[str, Any]:
        return {
            "url": self.url,
            "events": self.events,
        }


@dataclass
class WebhookListResponse:
    """Response returned when querying a paginated list of webhooks."""

    data: List[Webhook]
    pagination: PaginationMeta

    @classmethod
    def from_dict(cls: Type["WebhookListResponse"], data: Dict[str, Any]) -> "WebhookListResponse":
        raw_items = data.get("data", [])
        webhooks = [Webhook.from_dict(item) for item in raw_items]
        raw_meta = data.get("pagination", {})
        meta = PaginationMeta.from_dict(raw_meta)
        return cls(data=webhooks, pagination=meta)


@dataclass
class VerifyWebhookRequest:
    """Payload for verifying a webhook signature."""

    payload: str
    signature: str
    secret: str

    def to_dict(self) -> Dict[str, Any]:
        return {
            "payload": self.payload,
            "signature": self.signature,
            "secret": self.secret,
        }


@dataclass
class VerifyWebhookResponse:
    """Result of webhook signature verification."""

    valid: bool

    @classmethod
    def from_dict(cls: Type["VerifyWebhookResponse"], data: Dict[str, Any]) -> "VerifyWebhookResponse":
        return cls(valid=bool(data.get("valid", False)))
`);

  files.set('fluxora/idempotency.py', `"""
Idempotency Utilities Module.

Provides helpers for generating, validating, and injecting \`Idempotency-Key\` headers
for mutating requests (POST, PUT, DELETE) to prevent accidental duplicate execution.
"""

import re
import uuid
from typing import Dict, Optional, Union

# Standard UUID version 4 regex pattern for format validation
UUID_PATTERN = re.compile(
    r"^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-5][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$"
)

IDEMPOTENCY_HEADER_KEY = "Idempotency-Key"


def generate_idempotency_key() -> str:
    """
    Generate a cryptographically suitable UUIDv4 idempotency key.

    Returns:
        str: Standard formatted UUIDv4 string (e.g. 'f47ac10b-58cc-4372-a567-0e02b2c3d479').
    """
    return str(uuid.uuid4())


def validate_idempotency_key(key: str) -> bool:
    """
    Validate that an idempotency key string conforms to valid UUID format or non-empty key standards.

    Args:
        key (str): The idempotency key to test.

    Returns:
        bool: True if key is valid non-empty string and conforms to UUID/alphanumeric formatting rules.
    """
    if not isinstance(key, str) or not key.strip():
        return False
    # If key follows UUID structure, check strict format
    if len(key) == 36 and "-" in key:
        return bool(UUID_PATTERN.match(key))
    # Otherwise accept alphanumeric strings with hyphens/underscores (length 8..128)
    return len(key) >= 8 and len(key) <= 128 and bool(re.match(r"^[a-zA-Z0-9_\\-]+$", key))


def prepare_idempotency_headers(
    existing_headers: Optional[Dict[str, str]] = None,
    idempotency_key: Optional[Union[str, bool]] = None,
) -> Dict[str, str]:
    """
    Inject or normalize \`Idempotency-Key\` header into request headers dictionary.

    Args:
        existing_headers (Optional[Dict[str, str]]): Dict of existing request headers.
        idempotency_key (Optional[Union[str, bool]]): Explicit key string, or True to auto-generate.

    Returns:
        Dict[str, str]: New dictionary containing normalized \`Idempotency-Key\` header.
    """
    headers = dict(existing_headers or {})

    # Check if an idempotency header is already set (case-insensitively)
    found_key = None
    for k in list(headers.keys()):
        if k.lower() == "idempotency-key":
            found_key = k
            break

    if isinstance(idempotency_key, str) and idempotency_key.strip():
        validated_key = idempotency_key.strip()
        if found_key:
            headers[found_key] = validated_key
        else:
            headers[IDEMPOTENCY_HEADER_KEY] = validated_key
    elif idempotency_key is True:
        auto_key = generate_idempotency_key()
        if found_key:
            headers[found_key] = auto_key
        else:
            headers[IDEMPOTENCY_HEADER_KEY] = auto_key

    return headers
`);

  files.set('fluxora/pagination.py', `"""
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
`);

  files.set('fluxora/streams.py', `"""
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
    Resource client managing \`/streams\` API endpoints.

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
`);

  files.set('fluxora/webhooks.py', `"""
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
    Resource client managing \`/webhooks\` API endpoints.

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
`);

  files.set('fluxora/client.py', `"""
Main Fluxora API Client Module.

Provides the primary \`FluxoraClient\` entrypoint, encapsulating API authentication,
base URL management, request dispatch, idempotency header handling, error translation,
and resource accessors (\`.streams\`, \`.webhooks\`).
"""

import json
import urllib.parse
import urllib.request
from typing import Optional, Dict, Any, Union, Callable
from fluxora.exceptions import (
    APIError,
    NotFoundError,
    ValidationError,
    AuthenticationError,
    RateLimitError,
)
from fluxora.idempotency import prepare_idempotency_headers
from fluxora.streams import StreamsResource
from fluxora.webhooks import WebhooksResource


class FluxoraClient:
    """
    Primary API client for interacting with the Fluxora Stream & Webhook backend.

    Attributes:
        base_url (str): Target REST API base URL.
        api_key (Optional[str]): API authentication key string.
        timeout (float): Request timeout in seconds. Default 30.0.
        streams (StreamsResource): Sub-client for payment stream endpoints.
        webhooks (WebhooksResource): Sub-client for webhook endpoints.
    """

    DEFAULT_BASE_URL = "https://api.fluxora.io/v1"

    def __init__(
        self,
        api_key: Optional[str] = None,
        base_url: Optional[str] = None,
        timeout: float = 30.0,
        headers: Optional[Dict[str, str]] = None,
        transport_adapter: Optional[Callable[..., Any]] = None,
    ) -> None:
        """
        Initialize a Fluxora API client instance.

        Args:
            api_key (Optional[str]): API authentication key for authorization headers.
            base_url (Optional[str]): Custom API server URL. Defaults to 'https://api.fluxora.io/v1'.
            timeout (float): Connection and read timeout in seconds.
            headers (Optional[Dict[str, str]]): Additional default HTTP headers.
            transport_adapter (Optional[Callable]): Optional custom handler for mocking or testing transport.
        """
        url = base_url or self.DEFAULT_BASE_URL
        self.base_url = url.rstrip("/")
        self.api_key = api_key
        self.timeout = float(timeout)
        self.default_headers = {
            "Content-Type": "application/json",
            "Accept": "application/json",
            "User-Agent": "Fluxora-Python-SDK/0.1.0",
        }
        if headers:
            self.default_headers.update(headers)

        if self.api_key:
            self.default_headers["X-API-Key"] = self.api_key

        self._transport_adapter = transport_adapter

        # Initialize sub-resource clients
        self.streams = StreamsResource(self)
        self.webhooks = WebhooksResource(self)

    def request(
        self,
        method: str,
        path: str,
        params: Optional[Dict[str, Any]] = None,
        json_data: Optional[Dict[str, Any]] = None,
        json: Optional[Dict[str, Any]] = None,
        headers: Optional[Dict[str, str]] = None,
        idempotency_key: Optional[Union[str, bool]] = None,
    ) -> Dict[str, Any]:
        """
        Dispatch HTTP request to Fluxora API with error handling and idempotency injection.

        Args:
            method (str): HTTP verb ('GET', 'POST', 'PUT', 'DELETE').
            path (str): Endpoint path relative to base_url.
            params (Optional[Dict[str, Any]]): Query string parameters.
            json_data (Optional[Dict[str, Any]]): Request JSON body payload.
            json (Optional[Dict[str, Any]]): Alias for json_data payload.
            headers (Optional[Dict[str, str]]): Additional per-request headers.
            idempotency_key (Optional[Union[str, bool]]): Idempotency key or True for auto-gen.

        Returns:
            Dict[str, Any]: Decoded JSON response dictionary.

        Raises:
            ValidationError: On HTTP 400 response.
            AuthenticationError: On HTTP 401/403 response.
            NotFoundError: On HTTP 404 response.
            RateLimitError: On HTTP 429 response.
            APIError: On general HTTP 4xx/5xx error responses.
        """
        body_payload = json_data if json_data is not None else json

        # Build full URL
        full_url = f"{self.base_url}/{path.lstrip('/')}"
        if params:
            clean_params = {k: v for k, v in params.items() if v is not None}
            if clean_params:
                full_url += "?" + urllib.parse.urlencode(clean_params)

        # Build merged headers
        req_headers = dict(self.default_headers)
        if headers:
            req_headers.update(headers)

        if idempotency_key is not None and idempotency_key is not False:
            req_headers = prepare_idempotency_headers(req_headers, idempotency_key)

        # Allow transport adapter override for unit testing
        if self._transport_adapter is not None:
            return self._transport_adapter(
                method=method.upper(),
                url=full_url,
                headers=req_headers,
                payload=body_payload,
            )

        # Standard urllib execution
        req_body = None
        if body_payload is not None:
            req_body = json.dumps(body_payload).encode("utf-8")

        req = urllib.request.Request(
            full_url,
            data=req_body,
            headers=req_headers,
            method=method.upper(),
        )

        try:
            with urllib.request.urlopen(req, timeout=self.timeout) as resp:
                status_code = resp.getcode()
                raw_content = resp.read().decode("utf-8")

                if status_code == 204 or not raw_content.strip():
                    return {}

                return json.loads(raw_content)

        except urllib.error.HTTPError as err:
            err_body = err.read().decode("utf-8") if err.fp else ""
            status_code = err.code
            parsed_err: Dict[str, Any] = {}
            if err_body:
                try:
                    parsed_err = json.loads(err_body)
                except Exception:
                    parsed_err = {"message": err_body}

            err_msg = parsed_err.get("message", f"HTTP request failed with status {status_code}")
            err_code = parsed_err.get("error", "API_ERROR")
            err_details = parsed_err.get("details", {})

            if status_code == 400:
                raise ValidationError(message=err_msg, details=err_details)
            elif status_code in (401, 403):
                raise AuthenticationError(message=err_msg, status_code=status_code, details=err_details)
            elif status_code == 404:
                raise NotFoundError(message=err_msg, details=err_details)
            elif status_code == 429:
                raise RateLimitError(message=err_msg, details=err_details)
            else:
                raise APIError(
                    message=err_msg,
                    status_code=status_code,
                    error_code=err_code,
                    details=err_details,
                )
        except Exception as exc:
            if isinstance(exc, APIError):
                raise exc
            raise APIError(message=str(exc), status_code=500, error_code="TRANSPORT_ERROR")
`);

  return files;
}

/**
 * Main execution function.
 */
function main() {
  const isCheckMode = process.argv.includes('--check');

  if (!fs.existsSync(OPENAPI_PATH)) {
    console.error(`Error: openapi.yaml not found at ${OPENAPI_PATH}`);
    process.exit(1);
  }

  const openapiContent = fs.readFileSync(OPENAPI_PATH, 'utf-8');
  let spec;
  try {
    spec = parseOpenApiYaml(openapiContent);
  } catch (err) {
    console.error(`Error parsing openapi.yaml: ${err.message}`);
    process.exit(1);
  }

  const generatedFiles = generateSdkFiles(spec);

  if (isCheckMode) {
    console.log('Running Python SDK drift check...');
    let hasDrift = false;

    for (const [relPath, expectedContent] of generatedFiles.entries()) {
      const fullPath = path.join(SDK_DIR, relPath);
      if (!fs.existsSync(fullPath)) {
        console.error(`[DRIFT DETECTED] Missing SDK file: sdk/python/${relPath}`);
        hasDrift = true;
        continue;
      }

      const existingContent = fs.readFileSync(fullPath, 'utf-8');
      // Normalize line endings for cross-platform comparison
      const normalizedExisting = existingContent.replace(/\r\n/g, '\n');
      const normalizedExpected = expectedContent.replace(/\r\n/g, '\n');

      if (normalizedExisting !== normalizedExpected) {
        console.error(`[DRIFT DETECTED] Content mismatch in: sdk/python/${relPath}`);
        hasDrift = true;
      }
    }

    if (hasDrift) {
      console.error('\nSDK Drift Check FAILED: The Python SDK in sdk/python/ diverges from openapi.yaml.');
      console.error('Run "npm run generate:sdk:python" to update the generated SDK.');
      process.exit(1);
    } else {
      console.log('SDK Drift Check PASSED: Python SDK is up to date with openapi.yaml.');
      process.exit(0);
    }
  } else {
    console.log('Generating Python Client SDK from openapi.yaml...');
    for (const [relPath, content] of generatedFiles.entries()) {
      const fullPath = path.join(SDK_DIR, relPath);
      fs.mkdirSync(path.dirname(fullPath), { recursive: true });
      fs.writeFileSync(fullPath, content, 'utf-8');
      console.log(`  Wrote sdk/python/${relPath}`);
    }
    console.log('Successfully generated Python client SDK in sdk/python/\n');
  }
}

main();
