"""
Main Fluxora API Client Module.

Provides the primary `FluxoraClient` entrypoint, encapsulating API authentication,
base URL management, request dispatch, idempotency header handling, error translation,
and resource accessors (`.streams`, `.webhooks`).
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
