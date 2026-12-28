import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// Node reads this variable only when a process starts, so it is set here, before Vitest forks its workers.
process.env.NODE_EXTRA_CA_CERTS = fileURLToPath(new URL('.aws-emulator/9297/ca.pem', import.meta.url));

export default defineConfig({
  test: {
    pool: 'forks',
    projects: [
      { extends: true, test: { name: 'unit', include: ['test/unit/**/*.spec.ts'] } },
      { extends: true, test: { name: 'secrets', include: ['test/secrets/**/*.spec.ts'] } },
      {
        extends: true,
        test: {
          name: 'package',
          include: ['test/package/**/*.spec.ts'],
          testTimeout: 180_000,
          hookTimeout: 60_000,
        },
      },
      {
        extends: true,
        test: {
          name: 'integration',
          include: ['test/integration/**/*.spec.ts'],
          testTimeout: 30_000,
          hookTimeout: 30_000,
        },
      },
    ],
  },
});
