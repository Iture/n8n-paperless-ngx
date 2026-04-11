# Development Plan: n8n Community Node for paperless-ngx

> Generated: 2026-04-11 | Status: draft
> Architecture: docs/paperless-node/architecture.md

## Capabilities Inventory

| Name | Type | Capability |
|------|------|------------|
| `typescript` | skill | TypeScript patterns, generics, type guards, strict typing |
| `implementation-patterns` | skill | API endpoints, CRUD, event handlers, logging, configuration |
| `test-driven-development` | skill | TDD workflow enforcement (Red-Green-Blue) |
| `core-patterns` | skill | Error handling, Result types, dependency injection |
| `self-review` | skill | 9-pillar quality gate, auto-fixes P0/P1 issues |
| `code-review-agent` | agent | Standard 9-gate review or adversarial execution trace |
| `development-engineer-agent` | agent | Autonomous task execution with TDD |
| `Validator` | agent | Build, typecheck, lint, test — reports pass/fail |

## Phases

### Phase 1: Foundation

| ID | Type | Description | Status | Assigned To | Context | Inputs | Outputs | Deps | AC |
|----|------|-------------|--------|-------------|---------|--------|---------|------|----|
| P1.T1 | config | Set up test infrastructure (jest.config.ts, test script in package.json, __tests__/ directory) | done | `development-engineer-agent` | `package.json`, `tsconfig.json` | — | `jest.config.ts`, updated `package.json` | — | — |
| P1.T2 | config | Create TypeScript interfaces for all API response shapes and shared constants | done | `development-engineer-agent` skill:`typescript` | `arch.md#Data Models` | — | `nodes/PaperlessNgx/interfaces.ts` | — | — |
| P1.T3 | config | Create icon SVG and all three codex JSON files | done | `development-engineer-agent` | `arch.md#File Structure`, `docs/n8n-node-dev/research-n8n-node.md#Codex JSON` | — | `nodes/PaperlessNgx/paperless-ngx.svg`, `PaperlessNgx.node.json`, `PaperlessNgxTrigger.node.json`, `PaperlessNgxWebhookTrigger.node.json` | — | — |
| P1.T4 | test | Write failing tests for PaperlessNgxApi credentials (properties, authenticate header, test endpoint) | done | `development-engineer-agent` skill:`typescript` | `arch.md#Components to Create` (Credentials row), `docs/n8n-node-dev/research-n8n-node.md#System Credentials` | P1.T1 | `__tests__/credentials/PaperlessNgxApi.credentials.test.ts` | P1.T1 | 1 |
| P1.T5 | impl | Implement PaperlessNgxApi credentials to pass tests | done | `development-engineer-agent` skill:`typescript` | `arch.md#Components to Create` (Credentials row), `docs/n8n-node-dev/research-n8n-node.md#System Credentials` | P1.T4 | `credentials/PaperlessNgxApi.credentials.ts` | P1.T4 | 1 |
| P1.T6 | test | Write failing tests for transport layer (paperlessApiRequest adds base URL + version header, paperlessApiRequestAllItems auto-paginates, DRF error mapping to NodeApiError) | done | `development-engineer-agent` skill:`typescript` | `arch.md#Components to Create` (Transport row), `arch.md#Integration Points`, `docs/paperless-ngx-api/research-paperless-api.md#Pagination`, `docs/paperless-ngx-api/research-paperless-api.md#Error Handling` | P1.T1, P1.T2 | `__tests__/nodes/PaperlessNgx/transport.test.ts` | P1.T1, P1.T2 | 22 |
| P1.T7 | impl | Implement transport layer (paperlessApiRequest, paperlessApiRequestAllItems, error mapping) | done | `development-engineer-agent` skill:`typescript` | `arch.md#Components to Create` (Transport row), `docs/paperless-ngx-api/research-paperless-api.md#Pagination`, `docs/paperless-ngx-api/research-paperless-api.md#Error Handling` | P1.T6, P1.T5 | `nodes/PaperlessNgx/transport.ts` | P1.T6, P1.T2, P1.T5 | 22 |

**Quality Gate:** PASSED — 37/37 tests, 100% coverage. Adversarial review: 10/15 findings fixed, 5 nits deferred. Lint: pre-existing ESLint v10 plugin incompatibility (not code issue).

---

### Phase 2: Resource Descriptions

All config tasks — pure `INodeProperties[]` data arrays defining UI fields. No behavioral logic, no tests required.

| ID | Type | Description | Status | Assigned To | Context | Inputs | Outputs | Deps | AC |
|----|------|-------------|--------|-------------|---------|--------|---------|------|----|
| P2.T1 | config | Create DocumentDescription.ts — resource/operation dropdowns, fields for all 10 Document operations, filter fields for List | done | `development-engineer-agent` skill:`typescript` | `arch.md#API Contracts > Document`, `arch.md#Document List Filters`, `docs/n8n-node-dev/research-n8n-node.md#Node types (programmatic)` | P1.T2 | `nodes/PaperlessNgx/descriptions/DocumentDescription.ts` | P1.T2 | — |
| P2.T2 | config | Create TagDescription.ts — resource/operation dropdowns, fields for Tag CRUD | done | `development-engineer-agent` skill:`typescript` | `arch.md#API Contracts > Tag`, `docs/paperless-ngx-api/research-paperless-api.md#CRUD tagów` | P1.T2 | `nodes/PaperlessNgx/descriptions/TagDescription.ts` | P1.T2 | — |
| P2.T3 | config | Create CorrespondentDescription.ts — fields for Correspondent CRUD | done | `development-engineer-agent` skill:`typescript` | `arch.md#API Contracts > Correspondent` | P1.T2 | `nodes/PaperlessNgx/descriptions/CorrespondentDescription.ts` | P1.T2 | — |
| P2.T4 | config | Create DocumentTypeDescription.ts — fields for Document Type CRUD | done | `development-engineer-agent` skill:`typescript` | `arch.md#API Contracts > Document Type` | P1.T2 | `nodes/PaperlessNgx/descriptions/DocumentTypeDescription.ts` | P1.T2 | — |
| P2.T5 | config | Create TaskDescription.ts — fields for Task Get Status operation | done | `development-engineer-agent` skill:`typescript` | `arch.md#API Contracts > Task` | P1.T2 | `nodes/PaperlessNgx/descriptions/TaskDescription.ts` | P1.T2 | — |

**Quality Gate:** PASSED — 37/37 tests, 100% coverage. Adversarial review: 7/11 findings fixed, 4 DESIGN nits deferred (tagIds single-value, matching algorithm duplication, option descriptions inconsistency, create operation naming).

---

### Phase 3: Document Actions

The most complex resource: CRUD + binary upload/download + async task polling.

| ID | Type | Description | Status | Assigned To | Context | Inputs | Outputs | Deps | AC |
|----|------|-------------|--------|-------------|---------|--------|---------|------|----|
| P3.T1 | test | Write failing tests for document CRUD actions (list with pagination + filters, get by ID, create/update via PATCH, delete) | pending | `development-engineer-agent` skill:`typescript` | `arch.md#API Contracts > Document` (List/Get/Create/Update/Delete rows), `arch.md#Document List Filters` | P1.T7 | `__tests__/nodes/PaperlessNgx/actions/document.test.ts` | P1.T7 | 2,3,4,5 |
| P3.T2 | impl | Implement document CRUD actions (list, get, create, update, delete) | pending | `development-engineer-agent` skill:`typescript` | `arch.md#API Contracts > Document`, `docs/paperless-ngx-api/research-paperless-api.md#CRUD dokumentów` | P3.T1 | `nodes/PaperlessNgx/actions/document.ts` | P3.T1, P1.T7 | 2,3,4,5 |
| P3.T3 | test | Write failing tests for document upload (multipart FormData construction, task UUID return) and upload-and-wait (poll loop: pending→success, failure, timeout) | pending | `development-engineer-agent` skill:`typescript` | `arch.md#API Contracts > Document` (Upload/Upload and Wait rows), `arch.md#Sequence Diagrams > Upload and Wait`, `docs/paperless-ngx-api/research-paperless-api.md#Upload dokumentów` | P3.T2 | `__tests__/nodes/PaperlessNgx/actions/document.upload.test.ts` | P3.T2 | 6,7,8 |
| P3.T4 | impl | Implement document upload and upload-and-wait actions (multipart, task polling loop) | pending | `development-engineer-agent` skill:`typescript` | `arch.md#API Contracts > Document` (Upload rows), `arch.md#Sequence Diagrams > Upload and Wait` | P3.T3 | updated `nodes/PaperlessNgx/actions/document.ts` | P3.T3 | 6,7,8 |
| P3.T5 | test | Write failing tests for document download (archived + original, arraybuffer → IBinaryData) and thumbnail (webp binary) | pending | `development-engineer-agent` skill:`typescript` | `arch.md#API Contracts > Document` (Download/Thumbnail rows), `arch.md#Data Flow Diagram > Binary data paths` | P3.T2 | `__tests__/nodes/PaperlessNgx/actions/document.download.test.ts` | P3.T2 | 9 |
| P3.T6 | impl | Implement document download and thumbnail actions (arraybuffer response, prepareBinaryData) | pending | `development-engineer-agent` skill:`typescript` | `arch.md#API Contracts > Document` (Download rows), `docs/n8n-node-dev/research-n8n-node.md#Binary data` | P3.T5 | updated `nodes/PaperlessNgx/actions/document.ts` | P3.T5 | 9 |

**Quality Gate:** `npm test` passes all document action tests, `npm run build` compiles, lint clean.

---

### Phase 4: Simple Resource Actions

Tag, Correspondent, DocumentType, and Task — all standard CRUD.

| ID | Type | Description | Status | Assigned To | Context | Inputs | Outputs | Deps | AC |
|----|------|-------------|--------|-------------|---------|--------|---------|------|----|
| P4.T1 | test | Write failing tests for tag CRUD actions (list, get, create with color/parent, update, delete) | pending | `development-engineer-agent` skill:`typescript` | `arch.md#API Contracts > Tag`, `docs/paperless-ngx-api/research-paperless-api.md#CRUD tagów` | P1.T7 | `__tests__/nodes/PaperlessNgx/actions/tag.test.ts` | P1.T7 | 10 |
| P4.T2 | impl | Implement tag CRUD actions | pending | `development-engineer-agent` skill:`typescript` | `arch.md#API Contracts > Tag` | P4.T1 | `nodes/PaperlessNgx/actions/tag.ts` | P4.T1, P1.T7 | 10 |
| P4.T3 | test | Write failing tests for correspondent and documentType CRUD actions | pending | `development-engineer-agent` skill:`typescript` | `arch.md#API Contracts > Correspondent`, `arch.md#API Contracts > Document Type` | P1.T7 | `__tests__/nodes/PaperlessNgx/actions/correspondent.test.ts`, `__tests__/nodes/PaperlessNgx/actions/documentType.test.ts` | P1.T7 | 10 |
| P4.T4 | impl | Implement correspondent and documentType CRUD actions | pending | `development-engineer-agent` skill:`typescript` | `arch.md#API Contracts > Correspondent`, `arch.md#API Contracts > Document Type` | P4.T3 | `nodes/PaperlessNgx/actions/correspondent.ts`, `nodes/PaperlessNgx/actions/documentType.ts` | P4.T3, P1.T7 | 10 |
| P4.T5 | test | Write failing tests for task getStatus action (query param construction, response mapping) | pending | `development-engineer-agent` skill:`typescript` | `arch.md#API Contracts > Task` | P1.T7 | `__tests__/nodes/PaperlessNgx/actions/task.test.ts` | P1.T7 | 11 |
| P4.T6 | impl | Implement task getStatus action | pending | `development-engineer-agent` skill:`typescript` | `arch.md#API Contracts > Task` | P4.T5 | `nodes/PaperlessNgx/actions/task.ts` | P4.T5, P1.T7 | 11 |

**Quality Gate:** `npm test` passes all resource action tests, `npm run build` compiles, lint clean.

---

### Phase 5: ListSearch Methods + Main Node

| ID | Type | Description | Status | Assigned To | Context | Inputs | Outputs | Deps | AC |
|----|------|-------------|--------|-------------|---------|--------|---------|------|----|
| P5.T1 | test | Write failing tests for listSearch methods (getTags, getCorrespondents, getDocumentTypes — mock API, verify name/value mapping) | pending | `development-engineer-agent` skill:`typescript` | `arch.md#Components to Create` (listSearch row), `docs/n8n-node-dev/research-n8n-node.md#Dynamic dropdown` | P1.T7 | `__tests__/nodes/PaperlessNgx/methods/listSearch.test.ts` | P1.T7 | 19 |
| P5.T2 | impl | Implement listSearch methods (getTags, getCorrespondents, getDocumentTypes) | pending | `development-engineer-agent` skill:`typescript` | `arch.md#Components to Create` (listSearch row), `docs/n8n-node-dev/research-n8n-node.md#Dynamic dropdown` | P5.T1 | `nodes/PaperlessNgx/methods/listSearch.ts` | P5.T1, P1.T7 | 19 |
| P5.T3 | test | Write failing tests for main node execute() router (dispatches to correct action by resource+operation, continueOnFail handling, pairedItem present) | pending | `development-engineer-agent` skill:`typescript` | `arch.md#Components to Create` (Main node row), `arch.md#Component Diagram`, `docs/n8n-node-dev/research-n8n-node.md#Programmatic node` | P3.T2, P4.T2, P4.T4, P4.T6, P5.T2 | `__tests__/nodes/PaperlessNgx/PaperlessNgx.node.test.ts` | P3.T2, P4.T2, P4.T4, P4.T6, P5.T2 | 17,18 |
| P5.T4 | impl | Implement main node PaperlessNgx.node.ts (description wiring, resource/operation router, methods registration) | pending | `development-engineer-agent` skill:`typescript` | `arch.md#Components to Create` (Main node row), `arch.md#Component Diagram`, `docs/n8n-node-dev/research-n8n-node.md#Programmatic node` | P5.T3, P2.T1-P2.T5, P3.T6, P4.T6, P5.T2 | `nodes/PaperlessNgx/PaperlessNgx.node.ts` | P5.T3, P2.T1, P2.T2, P2.T3, P2.T4, P2.T5, P3.T6, P4.T6, P5.T2 | 17,18 |

**Quality Gate:** `npm test` passes main node tests, `npm run build` compiles, lint clean.

---

### Phase 6: Trigger Nodes

| ID | Type | Description | Status | Assigned To | Context | Inputs | Outputs | Deps | AC |
|----|------|-------------|--------|-------------|---------|--------|---------|------|----|
| P6.T1 | test | Write failing tests for webhook trigger (receives POST, parses body, emits data; Fetch Full Document fetches by ID; returns workflowData for 200 OK) | pending | `development-engineer-agent` skill:`typescript` | `arch.md#Sequence Diagrams > Webhook Trigger`, `arch.md#Components to Create` (Webhook trigger row), `docs/n8n-node-dev/research-n8n-node.md#Webhook trigger node` | P1.T7 | `__tests__/nodes/PaperlessNgx/PaperlessNgxWebhookTrigger.node.test.ts` | P1.T7 | 12,13,14 |
| P6.T2 | impl | Implement PaperlessNgxWebhookTrigger.node.ts (webhooks array, webhook() method, optional full document fetch) | pending | `development-engineer-agent` skill:`typescript` | `arch.md#Sequence Diagrams > Webhook Trigger`, `docs/n8n-node-dev/research-n8n-node.md#Webhook trigger node`, `docs/paperless-ngx-api/research-paperless-api.md#Webhook-i` | P6.T1, P1.T7 | `nodes/PaperlessNgx/PaperlessNgxWebhookTrigger.node.ts` | P6.T1, P1.T7, P1.T3 | 12,13,14 |
| P6.T3 | test | Write failing tests for polling trigger (emits new docs since lastTimestamp, updates staticData, supports optional filters) | pending | `development-engineer-agent` skill:`typescript` | `arch.md#Sequence Diagrams > Trigger Polling`, `arch.md#Components to Create` (Polling trigger row), `docs/n8n-node-dev/research-n8n-node.md#Trigger node (polling)` | P1.T7 | `__tests__/nodes/PaperlessNgx/PaperlessNgxTrigger.node.test.ts` | P1.T7 | 15,16 |
| P6.T4 | impl | Implement PaperlessNgxTrigger.node.ts (trigger() with setInterval, staticData timestamp tracking, optional filters) | pending | `development-engineer-agent` skill:`typescript` | `arch.md#Sequence Diagrams > Trigger Polling`, `docs/n8n-node-dev/research-n8n-node.md#Trigger node (polling)` | P6.T3, P1.T7 | `nodes/PaperlessNgx/PaperlessNgxTrigger.node.ts` | P6.T3, P1.T7, P1.T3 | 15,16 |

**Quality Gate:** `npm test` passes all trigger tests, `npm run build` compiles, lint clean.

---

### Phase 7: Integration & Verification

| ID | Type | Description | Status | Assigned To | Context | Inputs | Outputs | Deps | AC |
|----|------|-------------|--------|-------------|---------|--------|---------|------|----|
| P7.T1 | config | Update package.json — register all credential and node dist paths in n8n.credentials[] and n8n.nodes[] | pending | `development-engineer-agent` | `arch.md#Components to Modify`, `arch.md#File Structure` | P5.T4, P6.T2, P6.T4 | updated `package.json` | P5.T4, P6.T2, P6.T4 | 23 |
| P7.T2 | config | Run `npm run build` — verify clean compilation to dist/ | pending | `Validator` | `package.json`, `tsconfig.json` | P7.T1 | `dist/` output | P7.T1 | 20 |
| P7.T3 | config | Run `npm run lint` — verify zero ESLint errors (continueOnFail, pairedItem, credential rules) | pending | `Validator` | `eslint.config.mjs` | P7.T2 | lint report | P7.T2 | 17,18,21 |

**Quality Gate:** Build produces valid dist, lint passes with zero errors, all tests pass.

---

### Final Phase: Quality & Summary

| ID | Type | Description | Status | Assigned To | Context | Inputs | Outputs | Deps | AC |
|----|------|-------------|--------|-------------|---------|--------|---------|------|----|
| PF.T1 | config | Verify all 23 acceptance criteria against Requirements Verification table — update Status and Evidence | pending | `development-engineer-agent` | Requirements Verification table below, all test outputs | all test + build + lint outputs | updated Requirements Verification table | P7.T3 | all |
| PF.T2 | config | Generate development summary | pending | `development-summary` | `docs/paperless-node/architecture.md`, `docs/paperless-node/plan.md`, quality gate outputs | all artifacts | `docs/paperless-node/readme.md` | PF.T1 | — |

**Gates:**
- PF.T1: All criteria in Requirements Verification table must have Status = `covered` with Evidence filled. Uncovered = BLOCK.

---

## Requirements Verification

| # | Criterion (from architecture) | Test Task | Impl Task | Status | Evidence |
|---|-------------------------------|-----------|-----------|--------|----------|
| 1 | Credential stores API token (masked) and base URL; test endpoint validates connectivity | P1.T4 | P1.T5 | covered | 13 passing credential tests |
| 2 | Document List returns paginated results with optional filters applied | P3.T1 | P3.T2 | pending | — |
| 3 | Document Get returns full document JSON by ID | P3.T1 | P3.T2 | pending | — |
| 4 | Document Create (PATCH) updates document metadata | P3.T1 | P3.T2 | pending | — |
| 5 | Document Delete sends DELETE and returns success | P3.T1 | P3.T2 | pending | — |
| 6 | Document Upload sends multipart form data and returns task UUID | P3.T3 | P3.T4 | pending | — |
| 7 | Document Upload and Wait polls task endpoint until SUCCESS, returns created document | P3.T3 | P3.T4 | pending | — |
| 8 | Document Upload and Wait throws on FAILURE or timeout | P3.T3 | P3.T4 | pending | — |
| 9 | Document Download returns IBinaryData with correct MIME type | P3.T5 | P3.T6 | pending | — |
| 10 | Tag/Correspondent/DocumentType CRUD operations function correctly | P4.T1, P4.T3, P4.T5 | P4.T2, P4.T4, P4.T6 | pending | — |
| 11 | Task Get Status returns task object by UUID | P4.T5 | P4.T6 | pending | — |
| 12 | Webhook trigger receives POST and emits parsed document data | P6.T1 | P6.T2 | pending | — |
| 13 | Webhook trigger with "Fetch Full Document" fetches complete document by ID | P6.T1 | P6.T2 | pending | — |
| 14 | Webhook trigger returns 200 OK to paperless-ngx | P6.T1 | P6.T2 | pending | — |
| 15 | Polling trigger emits new documents added since last poll | P6.T3 | P6.T4 | pending | — |
| 16 | Polling trigger supports optional filters (tag, doc type, correspondent) | P6.T3 | P6.T4 | pending | — |
| 17 | All operations implement `continueOnFail()` error handling pattern | P5.T3, P7.T3 | P5.T4 | pending | — |
| 18 | All output items include `pairedItem` | P5.T3, P7.T3 | P5.T4 | pending | — |
| 19 | Dynamic dropdowns (listSearch) return results from paperless API | P5.T1 | P5.T2 | pending | — |
| 20 | `npm run build` produces valid dist output | P7.T2 | — | pending | — |
| 21 | `npm run lint` passes with zero errors | P7.T3 | — | pending | — |
| 22 | All HTTP requests include `Accept: application/json; version=10` header | P1.T6 | P1.T7 | covered | 24 passing transport tests |
| 23 | `package.json` registers all credential and node dist paths | P7.T1 | — | pending | — |

---

## Documentation Updates

- [ ] `docs/paperless-node/readme.md` — development summary (PF.T2)
- [ ] `docs/ROADMAP.md` — feature description, status
- [ ] `docs/API_REFERENCE.md` — node operations reference
- [ ] `docs/DATA_FLOW.md` — system architecture and data patterns

---

## Commit Plan

Commits at quality gates (end of each phase):

| Phase | Message | Key Files |
|-------|---------|-----------|
| P1 | `feat(core): add credentials, interfaces, and transport layer` | `credentials/`, `nodes/PaperlessNgx/interfaces.ts`, `transport.ts`, `jest.config.ts` |
| P2 | `feat(descriptions): add UI field definitions for all resources` | `nodes/PaperlessNgx/descriptions/` |
| P3 | `feat(document): add document CRUD, upload, and download actions` | `nodes/PaperlessNgx/actions/document.ts`, tests |
| P4 | `feat(resources): add tag, correspondent, documentType, and task actions` | `nodes/PaperlessNgx/actions/tag.ts`, `correspondent.ts`, `documentType.ts`, `task.ts`, tests |
| P5 | `feat(node): add main node with resource router and listSearch methods` | `PaperlessNgx.node.ts`, `methods/listSearch.ts`, tests |
| P6 | `feat(triggers): add webhook and polling trigger nodes` | `PaperlessNgxWebhookTrigger.node.ts`, `PaperlessNgxTrigger.node.ts`, tests |
| P7 | `feat(release): register nodes in package.json, verify build and lint` | `package.json` |
