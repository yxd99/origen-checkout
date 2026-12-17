import { jest } from '@jest/globals';

type Reply = { status?: number; body?: unknown };
type Handler = (request: Request) => Reply | Promise<Reply>;

export const API_URL = 'http://api.test/api';

export function mockApi(handlers: Record<string, Handler>) {
  return jest.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const request = input instanceof Request ? input : new Request(input, init);
    const path = new URL(request.url).pathname.replace(new URL(API_URL).pathname, '');
    const handler = handlers[`${request.method} ${path}`];
    if (!handler) throw new Error(`Unexpected request ${request.method} ${path}`);
    const { status = 200, body = null } = await handler(request);
    return new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    });
  });
}
