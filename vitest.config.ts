import { defineConfig } from 'vitest/config';

// The rules, the server and the demo. The interface has its own tests: `ng test`.
export default defineConfig({
  test: {
    include: ['rules/tests/**/*.test.ts', 'server/tests/**/*.test.ts', 'demo/tests/**/*.test.ts'],
    // The copies made by the tests go to a folder of their own, deleted at the end.
    env: { BACKUPS: 'backups/tests', DB_BACKUPS: '/backups/tests' },
  },
});
