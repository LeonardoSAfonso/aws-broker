import { Redis } from 'ioredis';
import { expect, it } from 'vitest';

it('reaches the Valkey of the compose file', async () => {
  const valkey = new Redis({ host: '127.0.0.1', port: 6379, lazyConnect: true });
  try {
    await valkey.connect();
    expect(await valkey.info('server')).toContain('server_name:valkey');
  } finally {
    valkey.disconnect();
  }
});
