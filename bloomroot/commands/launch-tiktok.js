#!/usr/bin/env node
/**
 * Create a TikTok Ads campaign for BloomRoot with one ad group per video.
 *
 * Usage:
 *   npm run launch-tiktok -- <identityId> <videoId1> <videoId2> ...
 *   node commands/launch-tiktok.js 7123456789 7987654321 7111111111
 *
 * How to get your TikTok IDs:
 *   Identity ID: Ads Manager → Assets → Creative → Identity → copy the ID
 *   Video IDs:   Ads Manager → Assets → Creative → Video → upload your .mp4 files → copy IDs
 *
 * The campaign and all ad groups start DISABLED.
 * Review in TikTok Ads Manager, then activate the campaign manually.
 */
import 'dotenv/config';
import { mkdirSync, writeFileSync } from 'fs';
import { join } from 'path';

import { requireEnv }               from '../src/config.js';
import { log }                      from '../src/logger.js';
import { createBloomRootCampaign }  from '../src/ads/tiktok/campaign.js';

requireEnv([
  'TIKTOK_ACCESS_TOKEN',
  'TIKTOK_ADVERTISER_ID',
  'SHOPIFY_STORE_URL',
]);

const [identityId, ...videoIds] = process.argv.slice(2);

if (!identityId || videoIds.length === 0) {
  log.error('Missing identityId or videoIds.');
  console.error('\nUsage:  npm run launch-tiktok -- <identityId> <videoId1> <videoId2> ...');
  console.error('');
  console.error('Find your Identity ID: TikTok Ads Manager → Assets → Creative → Identity');
  console.error('Get Video IDs: upload your Arcads videos in Assets → Creative → Video\n');
  process.exit(1);
}

log.bold(`\nLaunching TikTok campaign — ${videoIds.length} video(s)\n`);

try {
  const campaign = await createBloomRootCampaign(videoIds, identityId);

  mkdirSync(join(process.cwd(), 'output'), { recursive: true });
  const outPath = join(process.cwd(), 'output', 'tiktok_campaign.json');
  writeFileSync(outPath, JSON.stringify(campaign, null, 2));
  log.success(`Campaign details saved → output/tiktok_campaign.json`);

  log.bold('\nNext steps:');
  console.log(`  1. Open TikTok Ads Manager → campaign: ${campaign.campaignId}`);
  console.log('  2. Verify targeting, budget, and pixel on each ad group');
  console.log('  3. Confirm the TikTok pixel fires "Purchase" on a test checkout');
  console.log('  4. Activate the campaign');
  console.log('  5. Run daily: npm run monitor\n');
} catch (err) {
  log.error(err.message);
  process.exit(1);
}
