import { createHmac, timingSafeEqual } from 'node:crypto';
import { validProxyKey } from '../server/proxyClient.js';

const privateHeaders = {
  'Cache-Control': 'private, no-store',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'Content-Type': 'application/json; charset=utf-8'
};

function json(value: unknown, status = 200) {
  return new Response(JSON.stringify(value), { status, headers: privateHeaders });
}

function safeHexEqual(expected: string, supplied: string): boolean {
  if (!/^[a-f0-9]{64}$/.test(supplied) || !/^[a-f0-9]{64}$/.test(expected)) return false;
  const left = Buffer.from(expected, 'hex');
  const right = Buffer.from(supplied, 'hex');
  return left.length === right.length && timingSafeEqual(left, right);
}

export function signAhimAdapterRequest(method: string, pathAndQuery: string, timestamp: string, secret: string): string {
  return createHmac('sha256', secret)
    .update([method.toUpperCase(), pathAndQuery, timestamp].join('\n'), 'utf8')
    .digest('hex');
}

export function verifyAhimAdapterRequest(request: Request, secret: unknown, now = Date.now()): boolean {
  if (typeof secret !== 'string' || !/^[a-f0-9]{64}$/.test(secret)) return false;
  if (request.method !== 'GET' || request.headers.has('origin') || request.headers.has('cookie')) return false;
  const url = new URL(request.url);
  if (url.pathname !== '/api/ahim' || url.searchParams.get('action') !== 'status' || [...url.searchParams.keys()].some(key => key !== 'action')) return false;
  const timestamp = request.headers.get('x-ahim-timestamp') ?? '';
  const signature = request.headers.get('x-ahim-signature') ?? '';
  if (!/^\d{13}$/.test(timestamp) || Math.abs(now - Number(timestamp)) > 30_000) return false;
  const expected = signAhimAdapterRequest('GET', url.pathname + url.search, timestamp, secret);
  return safeHexEqual(expected, signature);
}

async function handler(request: Request): Promise<Response> {
  if (request.method !== 'GET') return json({ error: 'Method not allowed.' }, 405);

  const url = new URL(request.url);
  if (url.pathname !== '/api/ahim' || url.searchParams.get('action') !== 'status') {
    return json({ error: 'Operation not available.' }, 404);
  }

  const secret = process.env.AHIM_MCP_ADAPTER_SECRET;
  if (!verifyAhimAdapterRequest(request, secret)) {
    return json({ error: 'Unauthorized.' }, 401);
  }

  const dataBridgeConfigured = validProxyKey(process.env.RAPORT_PROXY_KEY);
  const ownerAuthConfigured = Boolean(
    process.env.RAPORT_OWNER_VAULT_URL &&
    process.env.RAPORT_OWNER_PRIVATE_KEY &&
    process.env.RAPORT_OWNER_SESSION_KEY
  );

  return json({
    service: 'Raport Integrasi 2026',
    adapter: 'ahim-v1',
    status: dataBridgeConfigured ? 'ready' : 'partial',
    checkedAt: new Date().toISOString(),
    authentication: 'verified',
    capabilities: ['status'],
    backend: {
      dataBridgeConfigured,
      ownerAuthConfigured
    },
    dataAccess: 'No student identities, PINs, grades, or report contents are exposed by this endpoint.'
  });
}

export const GET = handler;
