"""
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
