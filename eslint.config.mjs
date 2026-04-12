import { config } from '@n8n/node-cli/eslint';

// Filter out n8n-nodes-base plugin rules — plugin is incompatible with ESLint 10.x
// (uses deprecated context.getFilename API). Keep all other rules intact.
const n8nNodesBaseRulePrefix = 'n8n-nodes-base/';

const filtered = config.map((entry) => {
  if (!entry.rules) return entry;

  const hasN8nRule = Object.keys(entry.rules).some((r) => r.startsWith(n8nNodesBaseRulePrefix));
  if (!hasN8nRule) return entry;

  const cleaned = Object.fromEntries(
    Object.entries(entry.rules).filter(([r]) => !r.startsWith(n8nNodesBaseRulePrefix)),
  );

  return { ...entry, rules: cleaned };
});

export default [
  { ignores: ['coverage/**'] },
  ...filtered,
  {
    files: ['**/__tests__/**/*.ts', 'jest.config.ts', 'jest.setup.ts'],
    rules: {
      '@n8n/community-nodes/no-restricted-imports': 'off',
      '@typescript-eslint/no-require-imports': 'off',
    },
  },
];
