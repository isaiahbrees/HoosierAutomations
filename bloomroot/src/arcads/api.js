/**
 * Arcads API client — requires Pro/Custom plan with API access.
 * Starter plan ($110/mo) does not include API access.
 * Upgrade at arcads.ai → contact sales → request API credentials.
 *
 * Docs: https://intercom.help/arcads/en/articles/10538922-arcads-ai-api-documentation
 */
import { config } from '../config.js';
import { log } from '../logger.js';

let _token = null;

async function authenticate() {
  if (_token) return _token;

  const res = await fetch(`${config.arcads.apiBase}/oauth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      clientId:     config.arcads.clientId,
      clientSecret: config.arcads.clientSecret,
      grantType:    'client_credentials',
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Arcads auth failed (${res.status}): ${err}`);
  }

  const data = await res.json();
  _token = data.access_token;
  log.success('Authenticated with Arcads API');
  return _token;
}

async function request(method, path, body = null) {
  const token = await authenticate();
  const res = await fetch(`${config.arcads.apiBase}${path}`, {
    method,
    headers: {
      Authorization:  `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Arcads ${method} ${path} failed (${res.status}): ${err}`);
  }

  return res.json();
}

// ── Products ─────────────────────────────────────────────────────

export async function createProduct(name) {
  const data = await request('POST', '/products', { name });
  log.success(`Arcads product created: ${data.id}`);
  return data;
}

// ── Scripts ──────────────────────────────────────────────────────

export async function createScript(productId, formattedScript) {
  return request('POST', '/scripts', {
    productId,
    name:            formattedScript.project_name,
    content:         formattedScript.script_text,
    actorDirection:  formattedScript.actor_direction,
  });
}

// ── Video generation ─────────────────────────────────────────────

export async function generateVideo(scriptId, actorId) {
  const data = await request('POST', '/videos/generate', { scriptId, actorId });
  log.info(`Video generation started: ${data.id}`);
  return data;
}

export async function getVideoStatus(videoId) {
  return request('GET', `/videos/${videoId}`);
}

/**
 * Poll a video until it's completed or failed.
 * @param {string} videoId
 * @param {number} intervalMs  How often to check (default 15s)
 * @param {number} maxWaitMs   Give up after this many ms (default 5 min)
 */
export async function pollUntilComplete(videoId, intervalMs = 15_000, maxWaitMs = 300_000) {
  const deadline = Date.now() + maxWaitMs;
  log.info(`Polling video ${videoId}...`);

  while (Date.now() < deadline) {
    const video = await getVideoStatus(videoId);

    if (video.status === 'completed') {
      log.success(`Video ${videoId} ready → ${video.downloadUrl}`);
      return video;
    }

    if (video.status === 'failed') {
      throw new Error(`Video ${videoId} generation failed: ${video.error ?? 'unknown error'}`);
    }

    log.info(`Video ${videoId}: ${video.status} — checking again in ${intervalMs / 1000}s`);
    await new Promise(r => setTimeout(r, intervalMs));
  }

  throw new Error(`Video ${videoId} did not complete within ${maxWaitMs / 1000}s`);
}

// ── Actors ───────────────────────────────────────────────────────

export async function listActors() {
  return request('GET', '/actors');
}

// ── Batch helpers ─────────────────────────────────────────────────

/**
 * Full pipeline: create one Arcads product, upload all scripts, generate all videos.
 * Requires API access (Pro/Custom plan).
 *
 * @param {Array}  formattedScripts  Output of formatForArcadsUpload()
 * @param {string} actorId           Actor ID from listActors()
 * @returns {Array} Completed video objects with downloadUrl
 */
export async function runFullPipeline(formattedScripts, actorId) {
  const product = await createProduct(`BloomRoot_${new Date().toISOString().slice(0, 10)}`);

  const videoIds = [];
  for (const script of formattedScripts) {
    const s = await createScript(product.id, script);
    const v = await generateVideo(s.id, actorId);
    videoIds.push(v.id);
    log.info(`Queued video ${videoIds.length}/${formattedScripts.length}: ${script.project_name}`);
  }

  log.info(`All ${videoIds.length} videos queued. Polling for completion...`);

  const completed = [];
  for (const id of videoIds) {
    const video = await pollUntilComplete(id);
    completed.push(video);
  }

  log.success(`All ${completed.length} videos complete.`);
  return completed;
}
