# Architecture: n8n Community Node for paperless-ngx

**Date**: 2026-04-11 (updated 2026-04-12)
**Status**: Implemented

---

## Executive Summary

Community node package (`n8n-nodes-paperless-ngx`) providing Document CRUD,
Tag/Correspondent/DocumentType management, DocumentTag operations (add/remove/set),
binary file upload/download, and two trigger modes (webhook + polling) for new
documents against the paperless-ngx REST API. Uses programmatic node style with
a shared transport layer, modular resource handlers, and token-based authentication.

---

## Context

### Current State

Greenfield npm package. Scaffolding exists: `package.json` (with n8n metadata),
`tsconfig.json`, `eslint.config.mjs`, devcontainer, empty `nodes/PaperlessNgx/`
and `credentials/` directories. No existing code to modify.

### Problem / Need

No n8n integration exists for paperless-ngx (37k+ GitHub stars). Users resort to
generic HTTP Request nodes requiring manual per-operation configuration. A
dedicated node provides type-safe UI, searchable dropdowns, binary data passthrough,
and two trigger modes: webhook (instant, requires paperless-ngx Workflow config)
and polling (zero-config fallback).

### Constraints

- **Technical**: Programmatic style required — multipart uploads, binary downloads,
  and async task polling cannot be expressed declaratively. CJS output
  (`target: es2019`, `module: commonjs`). Zero runtime npm dependencies (n8n Cloud
  verification requirement).
- **Performance**: Binary data held in memory by n8n runtime; large files may cause
  memory pressure. Polling trigger interval configurable (default 60s).
- **Security**: Token auth only (v1). Tokens are long-lived; credential field uses
  `typeOptions: { password: true }`. Base URL validated before requests.
- **Infrastructure**: Package runs inside n8n host process. No standalone deployment.
  No API version pin — uses plain `Accept: application/json` for broad
  compatibility across paperless-ngx versions (see ADR-003).

---

## Architecture

### System Context Diagram

```mermaid
flowchart TB
    user["n8n User"]
    n8n["n8n Runtime"]
    node["n8n-nodes-paperless-ngx"]
    pngx["paperless-ngx Instance"]

    user -->|"configures workflow"| n8n
    n8n -->|"loads & executes"| node
    node -->|"REST API<br/>Token Auth"| pngx
    pngx -->|"JSON / binary responses"| node
    pngx -->|"webhook POST<br/>(document events)"| n8n
    node -->|"INodeExecutionData"| n8n
    n8n -->|"workflow output"| user
```

**Rationale**: The node is a plugin loaded by n8n at runtime. It communicates
with paperless-ngx over HTTP REST (outbound) and receives webhook POSTs
(inbound) for real-time document events. Polling trigger available as
zero-config fallback.

### Component Diagram

```mermaid
flowchart TB
    subgraph pkg["n8n-nodes-paperless-ngx"]
        cred["PaperlessNgxApi<br/><i>credentials</i>"]

        subgraph mainNode["PaperlessNgx Node"]
            router["execute()<br/><i>resource/operation router</i>"]
            descriptions["Description modules<br/><i>INodeProperties[]</i>"]
            methods["listSearch methods<br/><i>dynamic dropdowns</i>"]
        end

        subgraph webhookTrigger["PaperlessNgxWebhookTrigger Node"]
            webhook["webhook()<br/><i>receives POST from paperless</i>"]
        end

        subgraph pollingTrigger["PaperlessNgxTrigger Node"]
            trigger["trigger()<br/><i>polling loop</i>"]
        end

        subgraph actions["Action Handlers"]
            docAct["document actions"]
            docTagAct["documentTag actions"]
            tagAct["tag actions"]
            corrAct["correspondent actions"]
            dtAct["documentType actions"]
            taskAct["task actions"]
        end

        transport["Transport Layer<br/><i>paperlessApiRequest()</i>"]
        ifaces["Interfaces<br/><i>TypeScript types</i>"]
    end

    router --> descriptions
    router --> actions
    webhook --> transport
    trigger --> transport
    actions --> transport
    methods --> transport
    transport --> cred
    actions --> ifaces
    transport --> ifaces
```

**Rationale**: Separation into descriptions (UI field definitions), actions
(execute logic per resource), and transport (shared HTTP helpers) keeps each
file focused and independently testable. The main node's `execute()` is a
thin router delegating to action handlers by resource+operation. Two trigger
nodes offer complementary trade-offs: webhook (instant, requires server
config) and polling (delayed, zero-config).

### Data Flow Diagram

```mermaid
flowchart LR
    subgraph n8n["n8n Runtime"]
        input["Input Items<br/>(JSON + binary)"]
        output["Output Items<br/>(JSON + binary)"]
    end

    subgraph node["Node"]
        router["Router"]
        act["Action Handler"]
        txp["Transport"]
    end

    pngx["paperless-ngx API"]

    input -->|"getInputData()"| router
    router -->|"resource + operation"| act
    act -->|"build request"| txp
    txp -->|"httpRequest<br/>+ Token header"| pngx
    pngx -->|"JSON or arraybuffer"| txp
    txp -->|"response"| act
    act -->|"map to INodeExecutionData<br/>+ pairedItem"| output
```

**Binary data paths**:
- **Download**: `GET /api/documents/{id}/download/` → `arraybuffer` →
  `prepareBinaryData()` → `IBinaryData` on output item
- **Upload**: input `IBinaryData` → `getBinaryDataBuffer()` → `FormData` with
  `Blob` → `POST /api/documents/post_document/` (multipart)

### Sequence Diagrams

#### Standard CRUD (e.g. Document Get)

```mermaid
sequenceDiagram
    actor U as n8n Workflow
    participant N as PaperlessNgx Node
    participant T as Transport
    participant P as paperless-ngx API

    U->>N: execute() with items
    loop each item
        N->>N: getNodeParameter(resource, operation, id)
        N->>T: paperlessApiRequest(GET, /api/documents/{id}/)
        T->>P: GET with Token + Accept headers
        P-->>T: 200 JSON document
        T-->>N: parsed response
        N->>N: push {json: document, pairedItem: i}
    end
    N-->>U: [results]
```

#### Upload and Wait (async with task polling)

```mermaid
sequenceDiagram
    actor U as n8n Workflow
    participant N as PaperlessNgx Node
    participant T as Transport
    participant P as paperless-ngx API

    U->>N: execute() with binary item
    N->>N: getBinaryDataBuffer()
    N->>N: build FormData (document + metadata)
    N->>T: paperlessApiRequest(POST, /post_document/)
    T->>P: POST multipart/form-data
    P-->>T: 200 "task-uuid"
    T-->>N: taskId

    loop poll every 2s, max 60s
        N->>T: paperlessApiRequest(GET, /api/tasks/?task_id=uuid)
        T->>P: GET
        P-->>T: Task object
        alt status == SUCCESS
            T-->>N: {related_document: 123}
            N->>T: paperlessApiRequest(GET, /api/documents/123/)
            T->>P: GET
            P-->>T: document JSON
            T-->>N: document
        else status == FAILURE
            T-->>N: error result
            N->>N: throw NodeApiError
        else still pending
            N->>N: wait 2s, continue loop
        end
    end
    N-->>U: [{json: document, pairedItem: i}]
```

#### Webhook Trigger (instant)

```mermaid
sequenceDiagram
    participant P as paperless-ngx
    participant N as n8n Webhook Endpoint
    participant W as PaperlessNgxWebhookTrigger
    participant T as Transport
    participant PA as paperless-ngx API

    Note over P: Document Added/Updated event fires
    P->>N: POST /webhook/paperless-ngx<br/>{id, title, correspondent, ...}
    N->>W: webhook() invoked
    W->>W: parse & validate body

    alt Fetch Full Document enabled
        W->>T: paperlessApiRequest(GET, /api/documents/{id}/)
        T->>PA: GET with Token + Accept headers
        PA-->>T: full document JSON
        T-->>W: document
        W->>W: emit([{json: document}])
    else Payload only
        W->>W: emit([{json: webhookBody}])
    end

    W-->>N: 200 OK
```

**Design notes**:
- paperless-ngx Workflow webhook sends a POST with placeholder data
  (`{{id}}`, `{{title}}`, `{{correspondent}}`, etc.) — this is a
  lightweight payload, not the full document object
- Optional "Fetch Full Document" toggle: when enabled, the trigger
  uses the received `{{id}}` to fetch the complete document from
  `/api/documents/{id}/`, providing the same rich output as the
  polling trigger
- The user configures a paperless-ngx Workflow (trigger: Document Added
  or Document Updated; action: webhook pointing to the n8n webhook URL)
- Webhook node parameters: Event type filter (informational), Fetch
  Full Document toggle

#### Trigger Polling (fallback)

```mermaid
sequenceDiagram
    participant S as n8n Scheduler
    participant TR as PaperlessNgxTrigger
    participant T as Transport
    participant P as paperless-ngx API

    S->>TR: trigger()
    TR->>TR: read lastTimestamp from staticData
    TR->>T: paperlessApiRequest(GET, /api/documents/?ordering=-added&added__gte=ts)
    T->>P: GET with filters
    P-->>T: paginated results
    T-->>TR: documents[]

    alt new documents found
        TR->>TR: update lastTimestamp = max(added)
        TR->>TR: emit([returnJsonArray(documents)])
    end

    TR-->>S: ITriggerResponse with closeFunction
    Note over S,TR: setInterval repeats at configured poll interval
```

### Deployment Diagram

```mermaid
flowchart LR
    subgraph host["n8n Host (Docker / bare metal)"]
        n8n["n8n Server<br/>:5678"]
        subgraph modules["node_modules"]
            pkg["n8n-nodes-paperless-ngx<br/>(dist/)"]
        end
        n8n -->|"loads at startup"| pkg
    end

    subgraph external["External"]
        pngx["paperless-ngx<br/>:8000"]
    end

    pkg -->|"HTTP REST"| pngx
```

**Rationale**: The package is an npm dependency installed into n8n's
`node_modules`. No separate process, container, or infrastructure. During
development, `npm run dev` runs a local n8n instance that auto-loads the package.

---

## Key Design Decisions

- [ADR-001: Lean devcontainer](../devcontainer/adr-001-lean-devcontainer.md)
- [ADR-002: Modular resource handler pattern](adr-002-modular-resource-handlers.md)
- [ADR-003: Drop API version pin, use direct httpRequest](adr-003-drop-api-version-pin.md)
- [ADR-004: Disable n8n strict mode for ESLint 10.x compat](adr-004-disable-strict-mode.md)

---

## Non-Functional Requirements

| NFR | Target | Approach |
|-----|--------|----------|
| Compatibility | n8n Cloud verification | Zero runtime deps; MIT license; npm provenance via GitHub Actions |
| Performance | Handle documents up to ~50 MB | Use n8n binary helpers (in-memory); document size limit in README |
| Security | No credential leakage | `password: true` on token field; direct `Authorization: Token` header via `httpRequest`; base URL validation with `/api` suffix stripping |
| Reliability | Graceful per-item errors | `continueOnFail()` pattern on every item; `NodeApiError` for HTTP failures |
| Maintainability | Easy to add resources/operations | Modular file structure; each resource is self-contained directory |
| Testability | 90%+ coverage | Mock `IExecuteFunctions`; each action testable in isolation |

---

## Integration Points

| System / Service | Direction | Protocol | Notes |
|-----------------|-----------|----------|-------|
| paperless-ngx REST API | Out | HTTP REST (JSON) | Token auth; no version pin; endpoints under `/api/` |
| paperless-ngx binary endpoints | Out | HTTP (arraybuffer) | `/download/`, `/thumb/`; returns binary file data |
| n8n credential system | In | `IAuthenticateGeneric` | Credential defines `authenticate` block; transport injects token directly via `httpRequest` for JSON ops, `httpRequestWithAuthentication` for binary downloads |
| n8n binary data system | Both | `IBinaryData` / `Buffer` | Download → `prepareBinaryData`; Upload → `getBinaryDataBuffer` |
| n8n resource locator | In | `ILoadOptionsFunctions` | `listSearch` methods for resource locator dropdowns; `loadOptions` methods for `multiOptions` tag assignment |
| n8n webhook system | In | HTTP POST | n8n exposes webhook URL; paperless-ngx Workflow sends document events to it |
| n8n static data | In | `getWorkflowStaticData` | Polling trigger stores `lastTimestamp` between intervals |

---

## Implementation Scope

### Data Models (TypeScript Interfaces)

No database models — these are API response/request shape interfaces.

| Interface | Location | Purpose | Key Fields |
|-----------|----------|---------|------------|
| `PaperlessDocument` | `nodes/PaperlessNgx/interfaces.ts` | Document API response shape | `id`, `title`, `correspondent`, `document_type`, `tags: number[]`, `content`, `created`, `modified`, `added`, `archive_serial_number`, `original_file_name`, `custom_fields`, `owner`, `notes` |
| `PaperlessTag` | `nodes/PaperlessNgx/interfaces.ts` | Tag API response shape | `id`, `name`, `slug`, `color`, `is_inbox_tag`, `parent`, `document_count` |
| `PaperlessCorrespondent` | `nodes/PaperlessNgx/interfaces.ts` | Correspondent response | `id`, `name`, `slug`, `match`, `matching_algorithm`, `document_count` |
| `PaperlessDocumentType` | `nodes/PaperlessNgx/interfaces.ts` | Document type response | `id`, `name`, `slug`, `match`, `matching_algorithm`, `document_count` |
| `PaperlessTask` | `nodes/PaperlessNgx/interfaces.ts` | Task status response | `id`, `task_id`, `task_file_name`, `status`, `result`, `related_document`, `date_done` |
| `PaperlessPaginatedResponse<T>` | `nodes/PaperlessNgx/interfaces.ts` | Paginated list wrapper | `count`, `next`, `previous`, `results: T[]` |

### API Contracts (paperless-ngx endpoints consumed)

#### Document

| Operation | Method | Endpoint | Request | Response | Notes |
|-----------|--------|----------|---------|----------|-------|
| List | GET | `/api/documents/` | Query: `page`, `page_size`, filters (see below) | `PaperlessPaginatedResponse<PaperlessDocument>` | Supports Return All (auto-paginate) or Limit |
| Get | GET | `/api/documents/{id}/` | — | `PaperlessDocument` | |
| Create | PATCH | `/api/documents/{id}/` | JSON: `title`, `correspondent?`, `document_type?`, `tags?`, `custom_fields?` | `PaperlessDocument` | Only metadata; file via Upload |
| Update | PATCH | `/api/documents/{id}/` | JSON: partial fields | `PaperlessDocument` | |
| Delete | DELETE | `/api/documents/{id}/` | — | 204 | Soft-delete (trash) |
| Upload | POST | `/api/documents/post_document/` | multipart: `document` (file), `title?`, `correspondent?`, `document_type?`, `tags?`, `created?` | 200 plain text task UUID | Async — returns immediately |
| Upload and Wait | POST + GET | `/post_document/` then poll `/api/tasks/` | Same as Upload | `PaperlessDocument` (after task completes) | Poll every 2s, max 60s timeout |
| Download | GET | `/api/documents/{id}/download/` | Query: `original?=true` | Binary (arraybuffer) | Returns IBinaryData output |
| Download Original | GET | `/api/documents/{id}/download/?original=true` | — | Binary (arraybuffer) | Original uploaded file |
| Get Thumbnail | GET | `/api/documents/{id}/thumb/` | — | Binary (image/webp) | |

**Document List Filters** (exposed as optional node parameters):

| Parameter | API Query | Type |
|-----------|-----------|------|
| Full-Text Search | `query` | string |
| Title Contains | `title__icontains` | string |
| Tag IDs | `tags__id__all` | number[] |
| Correspondent | `correspondent__id` | number |
| Document Type | `document_type__id` | number |
| Created After | `created__gte` | date |
| Created Before | `created__lte` | date |
| Is In Inbox | `is_in_inbox` | boolean |
| Ordering | `ordering` | string |

#### DocumentTag

| Operation | Method | Endpoint | Request | Response | Notes |
|-----------|--------|----------|---------|----------|-------|
| Add | PATCH | `/api/documents/{id}/` | JSON: `tags` (existing + new) | `PaperlessDocument` | Fetches current tags, merges, sends PATCH |
| Remove | PATCH | `/api/documents/{id}/` | JSON: `tags` (existing - removed) | `PaperlessDocument` | Fetches current tags, filters, sends PATCH |
| Set | PATCH | `/api/documents/{id}/` | JSON: `tags` (exact list) | `PaperlessDocument` | Replaces all tags |

#### Tag

| Operation | Method | Endpoint | Request | Response |
|-----------|--------|----------|---------|----------|
| List | GET | `/api/tags/` | `page`, `page_size` | `PaperlessPaginatedResponse<PaperlessTag>` |
| Get | GET | `/api/tags/{id}/` | — | `PaperlessTag` |
| Create | POST | `/api/tags/` | JSON: `name`, `color?`, `is_inbox_tag?`, `match?`, `matching_algorithm?`, `parent?` | `PaperlessTag` |
| Update | PATCH | `/api/tags/{id}/` | JSON: partial fields | `PaperlessTag` |
| Delete | DELETE | `/api/tags/{id}/` | — | 204 |

#### Correspondent

| Operation | Method | Endpoint | Request | Response |
|-----------|--------|----------|---------|----------|
| List | GET | `/api/correspondents/` | `page`, `page_size` | Paginated |
| Get | GET | `/api/correspondents/{id}/` | — | Correspondent |
| Create | POST | `/api/correspondents/` | JSON: `name`, `match?`, `matching_algorithm?` | Correspondent |
| Update | PATCH | `/api/correspondents/{id}/` | JSON: partial | Correspondent |
| Delete | DELETE | `/api/correspondents/{id}/` | — | 204 |

#### Document Type

| Operation | Method | Endpoint | Request | Response |
|-----------|--------|----------|---------|----------|
| List | GET | `/api/document_types/` | `page`, `page_size` | Paginated |
| Get | GET | `/api/document_types/{id}/` | — | DocumentType |
| Create | POST | `/api/document_types/` | JSON: `name`, `match?`, `matching_algorithm?` | DocumentType |
| Update | PATCH | `/api/document_types/{id}/` | JSON: partial | DocumentType |
| Delete | DELETE | `/api/document_types/{id}/` | — | 204 |

#### Task

| Operation | Method | Endpoint | Request | Response |
|-----------|--------|----------|---------|----------|
| Get Status | GET | `/api/tasks/?task_id={uuid}` | — | `PaperlessTask[]` (filtered) |

### Components to Create

| Component | Location | Responsibility | Depends On |
|-----------|----------|---------------|------------|
| `PaperlessNgxApi` | `credentials/PaperlessNgxApi.credentials.ts` | Token auth credential with base URL (default includes `/api`); test endpoint (`/documents/?page_size=1`); `IAuthenticateGeneric` block defines header template; icon reference | — |
| Interfaces | `nodes/PaperlessNgx/interfaces.ts` | TypeScript types for API responses, shared constants | — |
| Transport | `nodes/PaperlessNgx/transport.ts` | `paperlessApiRequest()` — resolves credentials, builds base URL (strips trailing `/` and `/api` suffix), injects `Authorization: Token` + `Accept: application/json` headers directly via `httpRequest`; `paperlessApiRequestAllItems()` — auto-paginating variant; DRF error → `NodeApiError` mapping; FormData-aware (skips `json: true` for multipart) | Interfaces |
| Document descriptions | `nodes/PaperlessNgx/descriptions/DocumentDescription.ts` | `INodeProperties[]` for Document resource operations and their fields | — |
| Tag descriptions | `nodes/PaperlessNgx/descriptions/TagDescription.ts` | `INodeProperties[]` for Tag resource operations | — |
| Correspondent descriptions | `nodes/PaperlessNgx/descriptions/CorrespondentDescription.ts` | `INodeProperties[]` for Correspondent operations | — |
| DocumentType descriptions | `nodes/PaperlessNgx/descriptions/DocumentTypeDescription.ts` | `INodeProperties[]` for Document Type operations | — |
| Task descriptions | `nodes/PaperlessNgx/descriptions/TaskDescription.ts` | `INodeProperties[]` for Task operations | — |
| Document actions | `nodes/PaperlessNgx/actions/document.ts` | Execute logic for all Document operations (CRUD, upload, download) | Transport, Interfaces |
| DocumentTag actions | `nodes/PaperlessNgx/actions/documentTag.ts` | Execute logic for DocumentTag operations (add, remove, set tags on a document) | Transport |
| DocumentTag descriptions | `nodes/PaperlessNgx/descriptions/DocumentTagDescription.ts` | `INodeProperties[]` for DocumentTag resource operations | — |
| Tag actions | `nodes/PaperlessNgx/actions/tag.ts` | Execute logic for Tag CRUD | Transport, Interfaces |
| Correspondent actions | `nodes/PaperlessNgx/actions/correspondent.ts` | Execute logic for Correspondent CRUD | Transport, Interfaces |
| DocumentType actions | `nodes/PaperlessNgx/actions/documentType.ts` | Execute logic for Document Type CRUD | Transport, Interfaces |
| Task actions | `nodes/PaperlessNgx/actions/task.ts` | Execute logic for Task status query | Transport, Interfaces |
| listSearch methods | `nodes/PaperlessNgx/methods/listSearch.ts` | `getTags()`, `getCorrespondents()`, `getDocumentTypes()` for dynamic dropdowns | Transport |
| Main node | `nodes/PaperlessNgx/PaperlessNgx.node.ts` | `INodeType` with `execute()` — routes by resource+operation to action handlers; wires descriptions and methods | Descriptions, Actions, Methods |
| Webhook trigger node | `nodes/PaperlessNgx/PaperlessNgxWebhookTrigger.node.ts` | `INodeType` with `webhook()` — receives POST from paperless-ngx Workflow webhook; optional full document fetch via API | Transport, Interfaces |
| Polling trigger node | `nodes/PaperlessNgx/PaperlessNgxTrigger.node.ts` | `INodeType` with `trigger()` — polls for new documents, tracks last-seen timestamp in static data | Transport, Interfaces |
| Main codex | `nodes/PaperlessNgx/PaperlessNgx.node.json` | Codex metadata: categories, documentation links | — |
| Webhook trigger codex | `nodes/PaperlessNgx/PaperlessNgxWebhookTrigger.node.json` | Codex metadata for webhook trigger | — |
| Polling trigger codex | `nodes/PaperlessNgx/PaperlessNgxTrigger.node.json` | Codex metadata for polling trigger | — |
| Icon | `nodes/PaperlessNgx/paperless-ngx.svg` | Node icon (light variant) | — |

### Components to Modify

| Component | Location | Change | Reason |
|-----------|----------|--------|--------|
| `package.json` | `package.json` | Add credential and node paths to `n8n.credentials[]` and `n8n.nodes[]` | n8n discovers nodes/credentials via these arrays |

### Dependency Graph

Build order — components that must exist before others can be implemented.

```mermaid
flowchart TD
    interfaces["Interfaces"]
    cred["Credentials"]
    transport["Transport"]
    icon["Icon + Codex files"]

    docDesc["Document Descriptions"]
    tagDesc["Tag Descriptions"]
    corrDesc["Correspondent Descriptions"]
    dtDesc["DocumentType Descriptions"]
    taskDesc["Task Descriptions"]

    docAct["Document Actions"]
    docTagAct["DocumentTag Actions"]
    tagAct["Tag Actions"]
    corrAct["Correspondent Actions"]
    dtAct["DocumentType Actions"]
    taskAct["Task Actions"]

    listSearch["listSearch Methods"]

    mainNode["PaperlessNgx Node"]
    webhookTrigger["PaperlessNgxWebhookTrigger Node"]
    pollingTrigger["PaperlessNgxTrigger Node"]

    pkgjson["package.json Registration"]

    interfaces --> transport
    cred --> transport
    transport --> docAct & docTagAct & tagAct & corrAct & dtAct & taskAct & listSearch

    docDesc --> mainNode
    tagDesc --> mainNode
    corrDesc --> mainNode
    dtDesc --> mainNode
    taskDesc --> mainNode

    docAct --> mainNode
    docTagAct --> mainNode
    tagAct --> mainNode
    corrAct --> mainNode
    dtAct --> mainNode
    taskAct --> mainNode
    listSearch --> mainNode

    transport --> webhookTrigger
    transport --> pollingTrigger
    icon --> mainNode & webhookTrigger & pollingTrigger

    mainNode --> pkgjson
    webhookTrigger --> pkgjson
    pollingTrigger --> pkgjson
```

**Parallel work zones**:
- All 5 description modules can be built in parallel
- All 5 action modules can be built in parallel (after transport)
- Main node, webhook trigger, and polling trigger can be built in parallel (after their deps)

---

## Acceptance Criteria

| # | Criterion | Verifiable By |
|---|-----------|--------------|
| 1 | Credential stores API token (masked) and base URL; test endpoint validates connectivity | Unit test: credential properties; manual: "Test" button in n8n UI returns success |
| 2 | Document List returns paginated results with optional filters applied | Unit test: mock HTTP, verify query params; manual: list with tag filter in n8n |
| 3 | Document Get returns full document JSON by ID | Unit test: mock response mapping |
| 4 | Document Create (PATCH) updates document metadata | Unit test: verify PATCH body construction |
| 5 | Document Delete sends DELETE and returns success | Unit test: verify HTTP method + path |
| 6 | Document Upload sends multipart form data and returns task UUID | Unit test: verify FormData construction with Blob |
| 7 | Document Upload and Wait polls task endpoint until SUCCESS, returns created document | Unit test: mock sequential task responses (pending → success); verify poll loop |
| 8 | Document Upload and Wait throws on FAILURE or timeout | Unit test: mock failed task / exceed max polls |
| 9 | Document Download returns IBinaryData with correct MIME type | Unit test: mock arraybuffer → prepareBinaryData call |
| 10 | Tag/Correspondent/DocumentType CRUD operations function correctly | Unit test per resource: create, read, update, delete |
| 11 | Task Get Status returns task object by UUID | Unit test: verify query param construction |
| 12 | Webhook trigger receives POST and emits parsed document data | Unit test: mock `getBodyData()`; verify emit with parsed payload |
| 13 | Webhook trigger with "Fetch Full Document" fetches complete document by ID from payload | Unit test: mock body with `id` field + API response; verify GET call and full document in output |
| 14 | Webhook trigger returns 200 OK to paperless-ngx | Unit test: verify `workflowData` returned from `webhook()` |
| 15 | Polling trigger emits new documents added since last poll | Unit test: mock static data + API response; verify emit and timestamp update |
| 16 | Polling trigger supports optional filters (tag, doc type, correspondent) | Unit test: verify filter query params appended |
| 17 | All operations implement `continueOnFail()` error handling pattern | ESLint `require-continue-on-fail` rule passes |
| 18 | All output items include `pairedItem` | ESLint `missing-paired-item` rule passes |
| 19 | Dynamic dropdowns (listSearch) return results from paperless API | Unit test: mock API response, verify name/value mapping |
| 20 | `npm run build` produces valid dist output | Build succeeds with zero errors |
| 21 | `npm run lint` passes with zero errors | Lint check in CI |
| 22 | All HTTP requests include `Accept: application/json` header | Unit test: verify transport adds header |
| 23 | `package.json` registers all credential and node dist paths | Manual: n8n discovers all 3 nodes on `npm run dev` |

---

## Risks & Mitigations

| Risk | Probability | Impact | Mitigation |
|------|------------|--------|------------|
| Async upload complicates UX | High | Medium | "Upload and Wait" operation polls task endpoint with configurable timeout |
| Large file uploads cause memory pressure | Low | High | Document size limit in README; n8n binary helpers are in-memory by design |
| paperless-ngx API version changes | Low | Low | No version pin — plain `Accept: application/json` for broad compatibility (see ADR-003) |
| No official test harness for community nodes | Medium | Low | jest + jest-mock-extended with mocked `IExecuteFunctions` |
| DRF error response format varies | Low | Low | Transport layer maps common patterns; fallback to raw message |

---

## Technology Recommendations

| Concern | Recommendation | Rationale |
|---------|---------------|-----------|
| Node style | Programmatic (`execute()`) | Required for multipart upload, binary download, async task polling |
| Auth | `IAuthenticateGeneric` + direct Token header | Maps to paperless-ngx token auth; transport injects `Authorization: Token` directly to avoid n8n overwriting `Accept` header (see ADR-003) |
| Testing | jest + jest-mock-extended | Matches n8n monorepo patterns; `ts-jest` already in devDeps |
| HTTP | `this.helpers.httpRequest` (JSON), `httpRequestWithAuthentication` (binary) | `httpRequest` for JSON ops gives full header control; `httpRequestWithAuthentication` for binary downloads where `Accept` overwrite is harmless |
| Binary | `prepareBinaryData` / `getBinaryDataBuffer` | n8n standard helpers; zero external deps |
| Dropdowns | `resourceLocator` + `listSearch` (filters), `multiOptions` + `loadOptions` (tag assignment) | `resourceLocator` for single-select filters; `multiOptions` for multi-tag assignment on create/update/upload |

---

## File Structure

```
credentials/
  PaperlessNgxApi.credentials.ts
nodes/
  PaperlessNgx/
    PaperlessNgx.node.ts
    PaperlessNgx.node.json
    PaperlessNgxTrigger.node.ts
    PaperlessNgxTrigger.node.json
    PaperlessNgxWebhookTrigger.node.ts
    PaperlessNgxWebhookTrigger.node.json
    paperless-ngx.svg
    interfaces.ts
    transport.ts
    descriptions/
      DocumentDescription.ts
      DocumentTagDescription.ts
      TagDescription.ts
      CorrespondentDescription.ts
      DocumentTypeDescription.ts
      TaskDescription.ts
    actions/
      document.ts
      documentTag.ts
      tag.ts
      correspondent.ts
      documentType.ts
      task.ts
    methods/
      listSearch.ts
jest.setup.ts
```

---

## Open Questions

None — implementation complete. All architectural decisions documented in ADRs.
