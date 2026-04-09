/**
 * Shopify Admin API client — uses OAuth client credentials grant (2026+).
 *
 * Shopify deprecated static shpat_ tokens on Jan 1, 2026.
 * We now exchange SHOPIFY_CLIENT_ID + SHOPIFY_CLIENT_SECRET for a token
 * automatically. The token is cached for the process lifetime.
 */
import { config } from '../config.js';

const BASE = `https://${config.shopify.storeUrl}/admin/api/${config.shopify.apiVersion}`;

let _token    = null;
let _tokenExp = 0;

async function getAccessToken() {
  if (_token && Date.now() < _tokenExp) return _token;

  const res = await fetch(
    `https://${config.shopify.storeUrl}/admin/oauth/access_token`,
    {
      method:  'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id:     config.shopify.clientId,
        client_secret: config.shopify.clientSecret,
        grant_type:    'client_credentials',
      }),
    }
  );

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Shopify token exchange failed (${res.status}): ${err}`);
  }

  const data  = await res.json();
  _token      = data.access_token;
  // Shopify tokens are long-lived; refresh 10 min before reported expiry (or 23h default)
  const expiresIn = data.expires_in ?? 86400;
  _tokenExp   = Date.now() + (expiresIn - 600) * 1000;
  return _token;
}

async function request(method, path, body = null) {
  const token = await getAccessToken();

  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      'X-Shopify-Access-Token': token,
      'Content-Type':           'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Shopify ${method} ${path} failed (${res.status}): ${err}`);
  }

  return res.json();
}

export const shopify = {
  get:    (path)       => request('GET',    path),
  post:   (path, body) => request('POST',   path, body),
  put:    (path, body) => request('PUT',    path, body),
  delete: (path)       => request('DELETE', path),
};
