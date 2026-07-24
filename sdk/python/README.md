# Fluxora Python Client SDK (`fluxora`)

A companion typed Python client SDK generated from `openapi.yaml`, designed for data-science, ops tooling, and automated workflows interacting with Fluxora real-time payment streams and webhook event subsystems.

---

## Key Features

- **Typed Models & Data Classes**: Clean Python `@dataclass` structures for `Stream`, `Webhook`, `PaginationMeta`, request payloads, and API responses.
- **Cursor Pagination Support**: Built-in `CursorPaginator` iterator conforming to `cursor`, `limit`, and `direction` query semantics.
- **Automatic Idempotency Headers**: Built-in `Idempotency-Key` header injection (UUIDv4) for mutating state operations (stream creation, cancellation, withdrawals, webhook creation).
- **Comprehensive Exception Hierarchy**: Explicit error translation (`ValidationError`, `NotFoundError`, `AuthenticationError`, `RateLimitError`, `APIError`).
- **Zero Required External Dependencies**: Uses Python standard library (`urllib`, `dataclasses`, `uuid`) for maximum runtime portability and lightweight integration.

---

## Installation

```bash
pip install fluxora
# or install locally from source
pip install -e sdk/python
```

---

## Quickstart

```python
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
```

---

## Payment Streams Management

### List Streams with Cursor Pagination

```python
# Manual single-page pagination query
response = client.streams.list(limit=20, status="active")
for s in response.data:
    print(s.id, s.recipient, s.amount)

# Access pagination cursor metadata
if response.pagination.has_next:
    next_page = client.streams.list(cursor=response.pagination.next_cursor, limit=20)
```

### Auto-Paginating Generator

```python
# Iterate across all streams automatically across pages
for stream in client.streams.list_paginated(limit=50, status="active"):
    print(f"Stream ID: {stream.id}, Recipient: {stream.recipient}")
```

### Stream Lifecycle Operations

```python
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
```

---

## Webhooks Integration

### Registering and Managing Webhooks

```python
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
```

### Verifying Webhook Signatures

```python
# Verify incoming webhook signature
result = client.webhooks.verify(
    payload='{"event": "stream.created", "data": {...}}',
    signature="sha256=a1b2c3...",
    secret="whsec_123456789"
)

if result.valid:
    print("Signature verified successfully!")
```

---

## Idempotency Key Semantics

Mutating API actions (`create`, `cancel`, `withdraw`, `create_webhook`) accept an `idempotency_key` argument:

- `idempotency_key=True` (Default): Auto-generates a UUIDv4 idempotency key header (`Idempotency-Key: <uuidv4>`).
- `idempotency_key="custom-key-string"`: Passes a user-supplied key string in the header.
- `idempotency_key=False`: Disables idempotency header injection.

---

## Error Handling

The SDK translates HTTP response codes into structured Python exceptions:

```python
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
```

---

## Development & SDK Generation

This SDK is generated automatically from `openapi.yaml` via the companion script `scripts/generate-sdk-python.mjs`:

```bash
# Re-generate the Python SDK
npm run generate:sdk:python

# Run CI drift check
npm run check:sdk:python
```
