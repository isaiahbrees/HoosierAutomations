#!/usr/bin/env node
/**
 * Daily ad performance monitor — automatically pauses losers and scales winners.
 *
 * Usage:
 *   npm run monitor
 *   node commands/monitor.js
 *
 * Set as a daily cron job (runs every morning at 8am):
 *   0 8 * * * cd /path/to/bloomroot && node commands/monitor.js >> output/monitor.log 2>&1
 *
 * Decision logic (configure thresholds in .env):
 *   ROAS < ROAS_KILL_THRESHOLD after MIN_DAYS_BEFORE_KILL days → PAUSE
 *   ROAS > ROAS_SCALE_THRESHOLD                                → DUPLICATE + 2x budget
 *   Otherwise                                                  → Hold and watch
 */
import 'dotenv/config';
import { mkdirSync, writeFileSync } from 'fs';
import { join } from 'path';

import { log }               from '../src/logger.js';
import { runMetaMonitor }    from '../src/ads/meta/monitor.js';
import { runTikTokMonitor }  from '../src/ads/tiktok/monitor.js';

log.bold('\nBloomRoot Ad Monitor\n');

const results = {};

// Run both monitors — continue even if one fails
try {
  results.meta = await runMetaMonitor();
} catch (err) {
  log.error(`Meta monitor failed: ${err.message}`);
}

try {
  results.tiktok = await runTikTokMonitor();
} catch (err) {
  log.error(`TikTok monitor failed: ${err.message}`);
}

// Summary
log.divider();
log.bold('MONITOR SUMMARY');

for (const [platform, data] of Object.entries(results)) {
  if (!data) continue;
  const r = data.results;
  console.log(`\n  ${platform.toUpperCase()}`);
  console.log(`    Paused (low ROAS):  ${r.paused.length}`);
  console.log(`    Scaled (winners):   ${r.scaled.length}`);
  console.log(`    Holding:            ${r.watching.length}`);
  console.log(`    Skipped (inactive): ${r.skipped.length}`);

  if (r.paused.length > 0)  console.log('    Paused:  ' + r.paused.map(a => a.name).join(', '));
  if (r.scaled.length > 0)  console.log('    Scaled:  ' + r.scaled.map(a => a.name).join(', '));
}

// Save results
const ts      = new Date().toISOString().replace(/:/g, '-').slice(0, 16);
const outDir  = join(process.cwd(), 'output', 'reports');
mkdirSync(outDir, { recursive: true });
const outPath = join(outDir, `monitor_${ts}.json`);
writeFileSync(outPath, JSON.stringify({ timestamp: new Date().toISOString(), results }, null, 2));
log.success(`Monitor results saved → output/reports/monitor_${ts}.json`);
log.divider();
