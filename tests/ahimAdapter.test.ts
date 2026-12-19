import { test } from 'node:test';
import assert from 'node:assert/strict';
import { signAhimAdapterRequest, verifyAhimAdapterRequest } from '../api/ahim';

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
