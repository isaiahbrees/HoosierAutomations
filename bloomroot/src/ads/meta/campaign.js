import { metaRequest } from './client.js';
import { config } from '../../config.js';
import { log } from '../../logger.js';

const STORE_URL = `https://${config.shopify.storeUrl}`;

/**
 * Create a complete Meta campaign structure for BloomRoot.
 *
 * One ad set per video for isolated ROAS tracking.
 * Everything starts PAUSED — activate in Ads Manager after review.
 *
 * @param {string[]} videoIds  Meta video IDs from your Media Library in Ads Manager.
 *   Upload your videos in Ads Manager → Creative hub → Media library first,
 *   then pass the resulting IDs here.
 *
 * @returns {{ campaignId: string, adSets: Array }}
 */
export async function createBloomRootCampaign(videoIds) {
  const acct = config.meta.adAccountId;
  const date = new Date().toISOString().slice(0, 10);

  log.info(`Creating Meta campaign for ${videoIds.length} video(s)...`);

  // ── 1. Campaign ──────────────────────────────────────────────
  const campaign = await metaRequest('POST', `/${acct}/campaigns`, {
    name:                   `BloomRoot_${date}`,
    objective:              'OUTCOME_SALES',
    status:                 'PAUSED',
    buying_type:            'AUCTION',
    special_ad_categories:  [],
  });
  log.success(`Campaign created: ${campaign.id}`);

  // ── 2. Ad Set + Creative + Ad for each video ─────────────────
  const adSets = [];

  for (let i = 0; i < videoIds.length; i++) {
    const videoId = videoIds[i];
    const label   = `V${String(i + 1).padStart(2, '0')}`;
    log.info(`  Creating ad set ${label} (${i + 1}/${videoIds.length})...`);

    // Ad Set
    const adSet = await metaRequest('POST', `/${acct}/adsets`, {
      name:              `BloomRoot_${label}_${date}`,
      campaign_id:       campaign.id,
      daily_budget:      Math.round(config.ads.dailyBudgetPerAdset * 100), // API uses cents
      billing_event:     'IMPRESSIONS',
      optimization_goal: 'OFFSITE_CONVERSIONS',
      bid_strategy:      'LOWEST_COST_WITHOUT_CAP',
      targeting: {
        geo_locations: { countries: ['US'] },
        age_min:   25,
        age_max:   45,
        genders:   [2],  // 2 = female
        flexible_spec: [{
          interests: [
            { id: '6003107902433', name: 'Beauty' },
            { id: '6003384444466', name: 'Hair care' },
            { id: '6003397425735', name: 'Skin care' },
            { id: '6003399629314', name: 'Health & wellness' },
          ],
        }],
        publisher_platforms:  ['instagram', 'facebook'],
        instagram_positions:  ['reels', 'stream'],
        facebook_positions:   ['feed', 'reels'],
        device_platforms:     ['mobile'],
      },
      promoted_object: {
        pixel_id:          config.meta.pixelId,
        custom_event_type: 'PURCHASE',
      },
      status: 'PAUSED',
    });

    // Ad Creative
    const creative = await metaRequest('POST', `/${acct}/adcreatives`, {
      name: `BloomRoot_Creative_${label}`,
      object_story_spec: {
        page_id:    config.meta.pageId,
        video_data: {
          video_id: videoId,
          message:  '✨ My hair is finally growing back — this roll-on changed everything. Link in bio 🌿',
          call_to_action: {
            type:  'SHOP_NOW',
            value: { link: STORE_URL },
          },
        },
      },
    });

    // Ad
    const ad = await metaRequest('POST', `/${acct}/ads`, {
      name:       `BloomRoot_Ad_${label}`,
      adset_id:   adSet.id,
      creative:   { creative_id: creative.id },
      status:     'PAUSED',
    });

    adSets.push({
      label,
      adSetId:    adSet.id,
      creativeId: creative.id,
      adId:       ad.id,
      videoId,
    });

    log.success(`  Ad set ${label} done — adSet: ${adSet.id} / ad: ${ad.id}`);
  }

  log.bold(`\nMeta campaign ready: ${campaign.id}`);
  log.warn('Everything is PAUSED. Review in Ads Manager, then activate the campaign.');

  return { campaignId: campaign.id, adSets };
}
