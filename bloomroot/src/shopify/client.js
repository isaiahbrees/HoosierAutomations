import { config } from '../config.js';

const BASE = `https://${config.shopify.storeUrl}/admin/api/${config.shopify.apiVersion}`;

async function request(method, path, body = null) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      'X-Shopify-Access-Token': config.shopify.accessToken,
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
