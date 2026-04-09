import { config } from '../../config.js';

const GRAPH_BASE = 'https://graph.facebook.com/v21.0';

/**
 * Make a request to the Meta Graph API.
 * GET params and POST fields are both sent as query/form params with the access token.
 */
export async function metaRequest(method, path, params = {}) {
  const token = config.meta.accessToken;

  let url;
  let body;

  if (method === 'GET') {
    url = new URL(`${GRAPH_BASE}${path}`);
    url.searchParams.set('access_token', token);
    for (const [k, v] of Object.entries(params)) {
      url.searchParams.set(k, typeof v === 'object' ? JSON.stringify(v) : String(v));
    }
    body = undefined;
  } else {
    url = new URL(`${GRAPH_BASE}${path}`);
    const form = new URLSearchParams({ access_token: token });
    for (const [k, v] of Object.entries(params)) {
      form.set(k, typeof v === 'object' ? JSON.stringify(v) : String(v));
    }
    body = form;
  }

  const res = await fetch(url.toString(), { method, body });
  const data = await res.json();

  if (data.error) {
    throw new Error(
      `Meta API error on ${method} ${path}: ${data.error.message} (code ${data.error.code}, subcode ${data.error.error_subcode ?? 'none'})`
    );
  }

  return data;
}
