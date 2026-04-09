import { tiktokRequest } from './client.js';
import { config } from '../../config.js';
import { log } from '../../logger.js';

const STORE_URL = `https://${config.shopify.storeUrl}`;

/**
 * Create a complete TikTok campaign for BloomRoot.
 *
 * One ad group per video for isolated ROAS tracking.
 * Everything starts DISABLED — activate in TikTok Ads Manager after review.
 *
 * @param {string[]} videoIds    TikTok video IDs. Upload via Ads Manager → Assets →
 *                               Creative → Video, then get the ID.
 * @param {string}   identityId  Your TikTok Business Identity ID.
 *                               Ads Manager → Assets → Creative → Identity.
 *
 * @returns {{ campaignId: string, adGroups: Array }}
 */
export async function createBloomRootCampaign(videoIds, identityId) {
  const advertiserId = config.tiktok.advertiserId;
  const date         = new Date().toISOString().slice(0, 10);

  log.info(`Creating TikTok campaign for ${videoIds.length} video(s)...`);

  // ── 1. Campaign ──────────────────────────────────────────────
  const campaignData = await tiktokRequest('POST', '/campaign/create/', {
    advertiser_id:    advertiserId,
    campaign_name:    `BloomRoot_${date}`,
    objective_type:   'CONVERSIONS',
    budget_mode:      'BUDGET_MODE_INFINITE',  // Budget controlled at ad group level
    operation_status: 'DISABLE',
  });
  log.success(`TikTok campaign created: ${campaignData.campaign_id}`);

  // ── 2. Ad Group + Ad for each video ──────────────────────────
  const adGroups = [];

  for (let i = 0; i < videoIds.length; i++) {
    const videoId = videoIds[i];
    const label   = `V${String(i + 1).padStart(2, '0')}`;
    log.info(`  Creating ad group ${label} (${i + 1}/${videoIds.length})...`);

    // Ad Group
    const adGroupData = await tiktokRequest('POST', '/adgroup/create/', {
      advertiser_id:     advertiserId,
      campaign_id:       campaignData.campaign_id,
      adgroup_name:      `BloomRoot_${label}_${date}`,
      placement_type:    'PLACEMENT_TYPE_AUTOMATIC',
      budget_mode:       'BUDGET_MODE_DAY',
      budget:            config.ads.dailyBudgetPerAdset,
      schedule_type:     'SCHEDULE_FROM_NOW',
      optimization_goal: 'CONVERT',
      billing_event:     'OCPM',
      bid_type:          'BID_TYPE_NO_BID',
      age_groups:        ['AGE_25_34', 'AGE_35_44'],
      gender:            'GENDER_FEMALE',
      location_ids:      ['6252001'],   // United States
      languages:         ['en'],
      interest_category_ids: [
        '20200101',   // Beauty & Personal Care
        '20200102',   // Hair Care
        '20200115',   // Health & Wellness
      ],
      pixel_id:           config.tiktok.pixelId ?? '',
      optimization_event: 'PURCHASE',
      operation_status:   'DISABLE',
    });

    // Ad
    const adData = await tiktokRequest('POST', '/ad/create/', {
      advertiser_id: advertiserId,
      adgroup_id:    adGroupData.adgroup_id,
      creatives: [{
        ad_name:          `BloomRoot_Ad_${label}`,
        identity_id:      identityId,
        identity_type:    'CUSTOMIZED_USER',
        video_id:         videoId,
        ad_text:          '✨ My hair is actually growing back — this roll-on serum is unreal 🌿 Link in bio',
        call_to_action:   'SHOP_NOW',
        landing_page_url: STORE_URL,
      }],
      operation_status: 'DISABLE',
    });

    adGroups.push({
      label,
      adGroupId: adGroupData.adgroup_id,
      adId:      adData.ad_ids?.[0],
      videoId,
    });

    log.success(`  Ad group ${label} done — group: ${adGroupData.adgroup_id}`);
  }

  log.bold(`\nTikTok campaign ready: ${campaignData.campaign_id}`);
  log.warn('Everything is DISABLED. Review in TikTok Ads Manager, then activate the campaign.');

  return { campaignId: campaignData.campaign_id, adGroups };
}
