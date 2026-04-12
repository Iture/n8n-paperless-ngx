# ADR-002: Modular Resource Handler Pattern

**Date**: 2026-04-11
**Status**: Accepted

## Context

The node implements ~25 operations across 6 resources (Document, DocumentTag,
Tag, Correspondent, Document Type, Task). The code needs a file organization
strategy that balances discoverability, testability, and n8n conventions.

## Options Considered

### Option A: Single file per node

All operations inline in `PaperlessNgx.node.ts`. Descriptions and execute
logic colocated.

- **Pros**: Simplest structure; single file to read; matches minimal community
  node examples
- **Cons**: File grows to 1500+ lines; hard to navigate; impossible to test
  operations in isolation; merge conflicts on parallel work

### Option B: Descriptions + actions split by resource (chosen)

Separate directories for UI field definitions (`descriptions/`) and execute
logic (`actions/`), one file per resource. Shared transport layer in
`transport.ts` and types in `interfaces.ts`.

- **Pros**: Each resource is self-contained (~100-200 lines per file);
  actions testable without loading UI definitions; parallel development
  across resources; adding a new resource = adding two files + wiring
- **Cons**: More files (~20 vs 3); requires a router in the main node;
  slightly more indirection

### Option C: Per-operation files

One file per operation (e.g. `document/list.ts`, `document/get.ts`).

- **Pros**: Maximum granularity; each file very short
- **Cons**: ~25 files for operations alone; excessive fragmentation for
  simple CRUD operations (get/create/update/delete are typically 10-30
  lines each); import overhead in the main node

## Decision

Option B — split by resource with descriptions/actions separation and a
shared transport layer.

The key insight: CRUD operations within a single resource are tightly
coupled (same endpoint base, same interfaces), so grouping them per resource
is the natural boundary. Splitting further per operation would fragment
related code without meaningful benefit.

## Consequences

- **Positive**: Clean separation of concerns; files stay under 200 lines;
  each resource can be developed and tested independently; transport layer
  tested once, reused everywhere. Adding DocumentTag resource required only
  two new files + wiring in the main node router — pattern validated.
- **Negative**: The main node `execute()` method is a router with a
  lookup-table dispatch (`ACTIONS[resource][operation]`) — minor indirection.
  Developers must check two files (description + action) per resource.
- **Neutral**: Pattern is consistent with how `n8n-nodes-base` organizes
  larger nodes internally (though not required for community nodes)
