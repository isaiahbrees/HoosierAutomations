/**
 * Shopify Admin API client.
 *
 * Uses SHOPIFY_ACCESS_TOKEN from .env — obtained by running:
 *   node commands/authenticate.js
 *
 * This is a permanent token (no expiry) obtained via OAuth authorization
 * code grant. Run authenticate.js once and you're done.
 */
import { config } from '../config.js';

const BASE = `https://${config.shopify.storeUrl}/admin/api/${config.shopify.apiVersion}`;

function getToken() {
  const token = config.shopify.accessToken;
  if (!token) {
    console.error('\nShopify access token not found.');
    console.error('Run this first: node commands/authenticate.js\n');
    process.exit(1);
  }
  return token;
}

async function request(method, path, body = null) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      'X-Shopify-Access-Token': getToken(),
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
