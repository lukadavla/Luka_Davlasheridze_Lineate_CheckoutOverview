import { http } from 'msw/http';
import { describe, expect, it } from 'vitest';
import { api } from '../src/api/client.js';
import { server } from './fake-api.js';

describe('a request the store never answers', () => {
  it('gives up and reports no answer', async () => {
    server.use(http.get('/api/products', () => new Promise(() => {})));

    await expect(api.get('/products', { timeoutMs: 50 })).rejects.toMatchObject({
      code: 'NO_ANSWER',
    });
  });
});
