import type { APIContext, MiddlewareHandler } from 'astro';
import { describe, expect, it, vi } from 'vitest';

const prepare = vi.hoisted(() => vi.fn());
vi.mock('astro:middleware', () => ({ defineMiddleware: (handler: MiddlewareHandler) => handler }));
vi.mock('cloudflare:workers', () => ({
  env: { LIVE_CATALOGUE_DB: { prepare }, SITE_URL: 'https://varaahiproperties.com' },
}));

import { db } from '../../src/backend/db/data';
import { onRequest } from '../../src/middleware';

async function request(path: string, method = 'GET', routePattern = path) {
  const url = new URL(path, 'http://127.0.0.1:4323');
  const context = { url, routePattern, request: new Request(url, { method }) } as APIContext;
  const next = vi.fn(async () => new Response('Public listing'));
  const response = await onRequest(context, next);
  if (!response) throw new Error('Missing middleware response');
  return { response, next };
}

describe('live catalogue preview', () => {
  it('allows public reads without using a cached page', async () => {
    const { response, next } = await request('/properties');
    expect(response.status).toBe(200);
    expect(next).toHaveBeenCalledOnce();
  });

  it.each([
    ['/admin/setup', 'GET', '/admin/setup', 403],
    ['/%61dmin/enquiries', 'GET', '/admin/enquiries', 403],
    ['/api/admin/enquiries.csv', 'GET', '/api/admin/enquiries.csv', 403],
    ['/api/enquiries', 'POST', '/api/enquiries', 405],
  ])('blocks %s (%s) before the route handler', async (path, method, route, status) => {
    const { response, next } = await request(path, method, route);
    expect(response.status).toBe(status);
    expect(next).not.toHaveBeenCalled();
  });

  it('forwards individual reads and blocks write statements and batches', () => {
    const connection = db();
    connection.prepare('SELECT title FROM properties WHERE id=?');
    expect(prepare).toHaveBeenCalledOnce();
    expect(() => connection.prepare('UPDATE properties SET published=0')).toThrow(/SELECT/);
    expect(() => connection.prepare('SELECT 1; UPDATE properties SET published=0')).toThrow(/SELECT/);
    expect(() => connection.batch([])).toThrow(/batches/);
    expect(prepare).toHaveBeenCalledOnce();
  });
});
