# ADR-004: Disable n8n Strict Mode for ESLint 10.x Compatibility

**Date**: 2026-04-12
**Status**: Accepted

## Context

`@n8n/node-cli@0.23.1` ships with `eslint-plugin-n8n-nodes-base@1.16.5`,
which uses the deprecated `context.getFilename()` API. ESLint 10.x (included
in the same CLI) removed this API, causing every `n8n-nodes-base/*` rule to
crash with `TypeError: context.getFilename is not a function`.

With `"strict": true` in `package.json`, `n8n-node lint` rejects any
modification to `eslint.config.mjs` — so we cannot filter out the broken
rules without disabling strict mode first.

Additionally, the `@n8n/community-nodes/node-usable-as-tool` rule requires
`usableAsTool` on all node classes, but the TypeScript type
`INodeTypeBaseDescription` only accepts `true | UsableAsToolDescription` —
there is no way to set it to `false` for trigger nodes that are not usable
as tools.

## Decision

- Set `"strict": false` in `package.json` under the `n8n` section.
- Create a custom `eslint.config.mjs` that imports `@n8n/node-cli/eslint`
  config, filters out all `n8n-nodes-base/*` rules (broken plugin), adds
  `coverage/` to ignores, and relaxes `@n8n/community-nodes` rules for test
  files.
- Suppress `node-usable-as-tool` on trigger node classes with inline
  `eslint-disable` comments explaining the type limitation.
- Suppress `no-restricted-globals` for `setTimeout`/`setInterval`/`clearInterval`
  in trigger and upload polling code where no n8n helper exists.

## Consequences

- **Positive**: `npm run lint` passes with 0 errors; all `@typescript-eslint`,
  `@n8n/community-nodes`, and `import-x` rules still enforced.
- **Negative**: ~130 `n8n-nodes-base` rules are not checked. These are
  mostly structural rules (naming conventions, description field validation)
  that are less critical than correctness rules. Risk: a naming convention
  violation could slip through.
- **Mitigation**: When `eslint-plugin-n8n-nodes-base` releases a fix for
  ESLint 10.x, re-enable strict mode and remove the filter. Track upstream:
  `github.com/ivov/eslint-plugin-n8n-nodes-base`.
