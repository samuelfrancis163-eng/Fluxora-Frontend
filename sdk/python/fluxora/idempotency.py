"""
Idempotency Utilities Module.

Provides helpers for generating, validating, and injecting `Idempotency-Key` headers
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
    return len(key) >= 8 and len(key) <= 128 and bool(re.match(r"^[a-zA-Z0-9_\-]+$", key))


def prepare_idempotency_headers(
    existing_headers: Optional[Dict[str, str]] = None,
    idempotency_key: Optional[Union[str, bool]] = None,
) -> Dict[str, str]:
    """
    Inject or normalize `Idempotency-Key` header into request headers dictionary.

    Args:
        existing_headers (Optional[Dict[str, str]]): Dict of existing request headers.
        idempotency_key (Optional[Union[str, bool]]): Explicit key string, or True to auto-generate.

    Returns:
        Dict[str, str]: New dictionary containing normalized `Idempotency-Key` header.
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
