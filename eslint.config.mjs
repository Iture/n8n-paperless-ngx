import { config } from '@n8n/node-cli/eslint';

export default [
  ...config,
  {
    // Test, config, and setup files can import dev dependencies freely
    files: ['**/__tests__/**/*.ts', 'jest.config.ts', 'jest.setup.ts'],
    rules: {
      '@n8n/community-nodes/no-restricted-imports': 'off',
      '@typescript-eslint/no-require-imports': 'off',
    },
  },
];
