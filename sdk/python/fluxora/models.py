"""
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
