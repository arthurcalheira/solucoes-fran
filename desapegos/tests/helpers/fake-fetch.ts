export type Call = { url: string; method: string; headers: Record<string, string>; body: any };

/** fetch que estoura o tempo: rejeita com o mesmo `TimeoutError` que `AbortSignal.timeout` produz. */
export function timeoutFetch() {
  const error = new DOMException('The operation was aborted due to timeout', 'TimeoutError');
  const signals: (AbortSignal | null | undefined)[] = [];
  const fn = (async (_input: RequestInfo | URL, init?: RequestInit) => {
    signals.push(init?.signal);
    throw error;
  }) as typeof fetch;
  return { fetch: fn, error, signals };
}
type Handler = (call: Call) => { status?: number; body?: unknown };

export function fakeFetch(routes: Record<string, Handler>) {
  const calls: Call[] = [];
  const fn = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? 'GET';
    const headers = Object.fromEntries(
      Object.entries((init?.headers ?? {}) as Record<string, string>).map(([k, v]) => [k.toLowerCase(), v]),
    );
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    const call: Call = { url, method, headers, body };
    calls.push(call);
    const path = new URL(url).pathname;
    const handler = routes[`${method} ${path}`];
    if (!handler) return new Response(JSON.stringify({ message: 'rota não mapeada no teste' }), { status: 404 });
    const r = handler(call);
    const status = r.status ?? 200;
    const noBody = status === 204 || status === 205 || status === 304;
    return new Response(noBody ? null : r.body === undefined ? '' : JSON.stringify(r.body), {
      status,
      headers: { 'content-type': 'application/json' },
    });
  }) as typeof fetch;
  return { fetch: fn, calls };
}
