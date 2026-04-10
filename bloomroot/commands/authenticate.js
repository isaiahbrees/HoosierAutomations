#!/usr/bin/env node
/**
 * One-time Shopify OAuth authentication.
 *
 * Run this ONCE to get a permanent access token and save it to .env.
 * After this, all other commands (setup-store, sync-orders, etc.) work without re-authing.
 *
 * Usage:
 *   node commands/authenticate.js
 *
 * What it does:
 *   1. Starts a local server on port 3000 to receive the OAuth callback
 *   2. Prints a URL — open it in your browser
 *   3. You click "Install" in Shopify
 *   4. Shopify redirects back to localhost with an auth code
 *   5. We exchange the code for a permanent access token
 *   6. Token is saved to your .env file automatically
 */
import 'dotenv/config';
import { createServer } from 'http';
import { readFileSync, writeFileSync } from 'fs';
import { join } from 'path';
import { createHmac } from 'crypto';

import { requireEnv } from '../src/config.js';
import { log } from '../src/logger.js';

requireEnv(['SHOPIFY_STORE_URL', 'SHOPIFY_CLIENT_ID', 'SHOPIFY_CLIENT_SECRET']);

const CLIENT_ID     = process.env.SHOPIFY_CLIENT_ID;
const CLIENT_SECRET = process.env.SHOPIFY_CLIENT_SECRET;
const STORE_URL     = process.env.SHOPIFY_STORE_URL;
const REDIRECT_URI  = 'http://localhost:3000/callback';
const SCOPES        = 'read_products,write_products,read_orders,write_orders,read_fulfillments,write_fulfillments';
const ENV_PATH      = join(process.cwd(), '.env');

function buildAuthUrl() {
  const params = new URLSearchParams({
    client_id:    CLIENT_ID,
    scope:        SCOPES,
    redirect_uri: REDIRECT_URI,
  });
  return `https://${STORE_URL}/admin/oauth/authorize?${params.toString()}`;
}

async function exchangeCodeForToken(code) {
  const res = await fetch(`https://${STORE_URL}/admin/oauth/access_token`, {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      client_id:     CLIENT_ID,
      client_secret: CLIENT_SECRET,
      code,
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Token exchange failed (${res.status}): ${err}`);
  }

  const data = await res.json();
  return data.access_token;
}

function saveTokenToEnv(token) {
  let env = readFileSync(ENV_PATH, 'utf8');

  if (env.includes('SHOPIFY_ACCESS_TOKEN=')) {
    // Replace existing line
    env = env.replace(/^SHOPIFY_ACCESS_TOKEN=.*$/m, `SHOPIFY_ACCESS_TOKEN=${token}`);
  } else {
    // Add after SHOPIFY_CLIENT_SECRET line
    env = env.replace(
      /^(SHOPIFY_CLIENT_SECRET=.*)$/m,
      `$1\nSHOPIFY_ACCESS_TOKEN=${token}`
    );
  }

  writeFileSync(ENV_PATH, env);
}

// ── Main ──────────────────────────────────────────────────────────────────────

log.bold('\nBloomRoot Shopify Authentication\n');

const authUrl = buildAuthUrl();

log.info('Starting local OAuth callback server on port 3000...');
log.bold('\nOpen this URL in your browser:\n');
console.log(`  ${authUrl}\n`);
log.info('Waiting for you to click "Install" in Shopify...\n');

const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost:3000');

  if (url.pathname !== '/callback') {
    res.writeHead(404);
    res.end('Not found');
    return;
  }

  const code  = url.searchParams.get('code');
  const hmac  = url.searchParams.get('hmac');
  const shop  = url.searchParams.get('shop');

  if (!code) {
    res.writeHead(400);
    res.end('Missing code parameter');
    log.error('OAuth callback missing code parameter');
    server.close();
    return;
  }

  // Verify HMAC to ensure the callback is from Shopify
  const params = Object.fromEntries(url.searchParams.entries());
  delete params.hmac;
  const message   = Object.keys(params).sort().map(k => `${k}=${params[k]}`).join('&');
  const digest    = createHmac('sha256', CLIENT_SECRET).update(message).digest('hex');
  const verified  = digest === hmac;

  if (!verified) {
    res.writeHead(403);
    res.end('HMAC verification failed');
    log.error('HMAC verification failed — possible security issue');
    server.close();
    return;
  }

  try {
    log.info('Authorization code received. Exchanging for access token...');
    const token = await exchangeCodeForToken(code);

    saveTokenToEnv(token);

    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end(`
      <html><body style="font-family:sans-serif;padding:40px;text-align:center">
        <h2>✅ Authentication successful!</h2>
        <p>Your access token has been saved to <code>.env</code>.</p>
        <p>You can close this tab and return to your terminal.</p>
      </body></html>
    `);

    log.success(`Access token saved to .env`);
    log.bold('\nAuthentication complete. Now run: npm run setup-store\n');

    server.close();
  } catch (err) {
    res.writeHead(500);
    res.end(`Error: ${err.message}`);
    log.error(`Token exchange failed: ${err.message}`);
    server.close();
  }
});

server.listen(3000, () => {
  log.info('Listening on http://localhost:3000/callback');
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    log.error('Port 3000 is already in use. Kill the other process and try again.');
  } else {
    log.error(`Server error: ${err.message}`);
  }
  process.exit(1);
});
