# ADR-003: Drop API Version Pin, Use Direct httpRequest

**Date**: 2026-04-12
**Status**: Accepted

## Context

The original architecture pinned `Accept: application/json; version=10` on
all requests and used `httpRequestWithAuthentication` for HTTP calls. During
implementation two problems surfaced:

1. **Accept header overwrite**: n8n's `httpRequestWithAuthentication` helper
   can overwrite the `Accept` header with its own value during credential
   injection. This caused the version pin to be silently dropped on some
   requests, leading to inconsistent API behavior.

2. **Version pin unnecessary**: paperless-ngx's REST API is stable across
   versions. The `version=10` pin was a defensive measure against hypothetical
   breaking changes, but in practice it caused compatibility issues with older
   paperless-ngx instances that don't recognize the version parameter.

## Decision

- Replace `httpRequestWithAuthentication` with `httpRequest` in the transport
  layer. The transport resolves credentials via `getCredentials()` and injects
  `Authorization: Token <token>` directly.
- Use plain `Accept: application/json` without a version pin.
- Keep `httpRequestWithAuthentication` only for binary download operations
  (download, thumbnail) where the `Accept` overwrite is harmless since
  `responseType: 'arraybuffer'` controls the response format.
- Credential `baseUrl` default changed from `http://localhost:8000` to
  `http://localhost:8000/api`. Transport strips trailing `/` and `/api` suffix
  to normalize the base URL before constructing endpoint paths.

## Consequences

- **Positive**: Full control over request headers; works with any
  paperless-ngx version; simpler credential test request (`/documents/?page_size=1`
  instead of `/api/documents/`).
- **Negative**: Transport must manually resolve credentials and build the
  `Authorization` header instead of relying on n8n's auto-injection. Slightly
  more code in `resolveCredentials()` helper.
- **Neutral**: The `IAuthenticateGeneric` block remains on the credential class
  for n8n's built-in credential test button and for binary download operations.
