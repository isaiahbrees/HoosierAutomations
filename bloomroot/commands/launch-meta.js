#!/usr/bin/env node
/**
 * Create a Meta Ads campaign for BloomRoot with one ad set per video.
 *
 * Usage:
 *   npm run launch-meta -- <videoId1> <videoId2> ...
 *   node commands/launch-meta.js 123456789 987654321
 *
 * How to get Meta video IDs:
 *   1. Go to Meta Ads Manager → Creative hub → Media library
 *   2. Upload each .mp4 file (your Arcads-generated videos)
 *   3. Click a video → copy the numeric ID from the URL or details panel
 *   4. Pass those IDs as arguments to this command
 *
 * The campaign and all ad sets start PAUSED.
 * Review everything in Ads Manager, then activate the campaign manually.
 */
import 'dotenv/config';
import { mkdirSync, writeFileSync } from 'fs';
import { join } from 'path';

import { requireEnv }               from '../src/config.js';
import { log }                      from '../src/logger.js';
import { createBloomRootCampaign }  from '../src/ads/meta/campaign.js';

requireEnv([
  'META_ACCESS_TOKEN',
  'META_AD_ACCOUNT_ID',
  'META_PAGE_ID',
  'META_PIXEL_ID',
  'SHOPIFY_STORE_URL',
]);

const videoIds = process.argv.slice(2);

if (videoIds.length === 0) {
  log.error('No video IDs provided.');
  console.error('\nUsage:  npm run launch-meta -- <videoId1> <videoId2> ...');
  console.error('');
  console.error('Upload your Arcads videos in Meta Ads Manager → Media Library first,');
  console.error('then pass the numeric video IDs here.\n');
  process.exit(1);
}

log.bold(`\nLaunching Meta campaign — ${videoIds.length} video(s)\n`);

try {
  const campaign = await createBloomRootCampaign(videoIds);

  mkdirSync(join(process.cwd(), 'output'), { recursive: true });
  const outPath = join(process.cwd(), 'output', 'meta_campaign.json');
  writeFileSync(outPath, JSON.stringify(campaign, null, 2));
  log.success(`Campaign details saved → output/meta_campaign.json`);

  log.bold('\nNext steps:');
  console.log(`  1. Open Meta Ads Manager → campaign: ${campaign.campaignId}`);
  console.log('  2. Verify targeting, budget, and pixel on each ad set');
  console.log('  3. Confirm the pixel fires "Purchase" on a test checkout');
  console.log('  4. Activate the campaign');
  console.log('  5. Run daily: npm run monitor\n');
} catch (err) {
  log.error(err.message);
  process.exit(1);
}
