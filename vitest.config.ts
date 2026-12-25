import { defineConfig } from 'vitest/config';

// The rules and the server. The interface has its own tests: `ng test`.
export default defineConfig({
  test: {
    include: ['rules/tests/**/*.test.ts', 'server/tests/**/*.test.ts'],
    // The copies made by the tests go to a folder of their own, deleted at the end.
    env: { BACKUPS: 'backups/tests', DB_BACKUPS: '/backups/tests' },
  },
});
