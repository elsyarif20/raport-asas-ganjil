import { test } from 'node:test';
import assert from 'node:assert/strict';
import { signAhimAdapterRequest, verifyAhimAdapterRequest, checkLegacyDataBridge } from '../api/ahim';
import { verifiedProxyRequest } from '../server/proxyClient';

const secret = 'b2'.repeat(32);
const url = 'https://raport-asas-ganjil.vercel.app/api/ahim?action=status';

function signedRequest(timestamp = String(Date.now()), overrides: Record<string, string> = {}) {
  const signature = signAhimAdapterRequest('GET', '/api/ahim?action=status', timestamp, secret);
  return new Request(url, {
    method: 'GET',
    headers: {
      'x-ahim-timestamp': timestamp,
      'x-ahim-signature': signature,
      ...overrides
    }
  });
}

test('AHIM adapter accepts a fresh HMAC-signed status request', () => {
  assert.equal(verifyAhimAdapterRequest(signedRequest(), secret), true);
});

test('AHIM adapter rejects missing, incorrect, or expired credentials', () => {
  assert.equal(verifyAhimAdapterRequest(signedRequest(), undefined), false);
  assert.equal(verifyAhimAdapterRequest(signedRequest(), 'invalid'), false);
  assert.equal(verifyAhimAdapterRequest(signedRequest(String(Date.now() - 60000)), secret), false);
  assert.equal(verifyAhimAdapterRequest(signedRequest(Date.now().toString(), {
    'x-ahim-signature': '0'.repeat(64)
  }), secret), false);
});

test('AHIM adapter rejects browser-origin and cookie-bearing requests', () => {
  assert.equal(verifyAhimAdapterRequest(signedRequest(Date.now().toString(), { origin: 'https://example.com' }), secret), false);
  assert.equal(verifyAhimAdapterRequest(signedRequest(Date.now().toString(), { cookie: 'raport_pin_session=' + 'a'.repeat(64) }), secret), false);
});

test('AHIM adapter only signs the read-only status route', () => {
  const signature = signAhimAdapterRequest('GET', '/api/ahim?action=status', Date.now().toString(), secret);
  const otherAction = new Request('https://raport-asas-ganjil.vercel.app/api/ahim?action=students', {
    method: 'GET',
    headers: {
      'x-ahim-timestamp': String(Date.now()),
      'x-ahim-signature': signature
    }
  });
  assert.equal(verifyAhimAdapterRequest(otherAction, secret), false);
});

test('Sites bridge is only marked verified after a matching HMAC health response', async () => {
  const check = await checkLegacyDataBridge(secret, async (input, init) => {
    const incoming = new Request(input, init);
    assert.equal(new URL(incoming.url).pathname, '/api/bridge-health');
    assert.equal(new URL(incoming.url).hostname, 'raport-pondok.abumumtaz.chatgpt.site');
    return Response.json({ ok: await verifiedProxyRequest(incoming, secret), protocol: 1 });
  });

  assert.deepEqual(check, { configured: true, verified: true, status: 'verified', httpStatus: 200 });
});

test('Sites bridge rejects a mismatched runtime key', async () => {
  const otherSecret = 'c3'.repeat(32);
  const check = await checkLegacyDataBridge(secret, async (input, init) => {
    const incoming = new Request(input, init);
    const ok = await verifiedProxyRequest(incoming, otherSecret);
    return Response.json({ ok, protocol: 1 }, { status: ok ? 200 : 403 });
  });

  assert.deepEqual(check, { configured: true, verified: false, status: 'signature_rejected', httpStatus: 403 });
});

test('Sites bridge does not call the worker when RAPORT_PROXY_KEY is absent', async () => {
  let called = false;
  const check = await checkLegacyDataBridge(undefined, async () => {
    called = true;
    throw new Error('Network call must not happen');
  });

  assert.equal(called, false);
  assert.deepEqual(check, { configured: false, verified: false, status: 'not_configured', httpStatus: null });
});

test('Sites bridge reports network failure without exposing secrets', async () => {
  const check = await checkLegacyDataBridge(secret, async () => {
    throw new Error('Sensitive transport details must not escape');
  });

  assert.deepEqual(check, { configured: true, verified: false, status: 'unreachable', httpStatus: null });
});
