import { config } from '../../config.js';

const BASE = 'https://business-api.tiktok.com/open_api/v1.3';

/**
 * Make a request to the TikTok Marketing API.
 * GET requests use query params; POST/PUT use a JSON body.
 * The access token is always sent in the Access-Token header.
 */
export async function tiktokRequest(method, path, payload = null) {
  let url = `${BASE}${path}`;

  // For GET requests, merge payload into query string
  if (method === 'GET' && payload) {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(payload)) {
      qs.set(k, typeof v === 'object' ? JSON.stringify(v) : String(v));
    }
    url = `${url}?${qs.toString()}`;
  }

  const res = await fetch(url, {
    method,
    headers: {
      'Access-Token':  config.tiktok.accessToken,
      'Content-Type':  'application/json',
    },
    body: method !== 'GET' && payload ? JSON.stringify(payload) : undefined,
  });

  const data = await res.json();

  if (data.code !== 0) {
    throw new Error(
      `TikTok API error on ${method} ${path}: ${data.message} (code ${data.code})`
    );
  }

  return data.data;
}
