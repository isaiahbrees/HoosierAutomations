import { tiktokRequest } from './client.js';
import { config } from '../../config.js';
import { log } from '../../logger.js';

/**
 * Fetch per-ad-group performance metrics from TikTok for the past `days` days.
 */
export async function getAdGroupMetrics(days = 7) {
  const advertiserId = config.tiktok.advertiserId;
  const endDate      = new Date().toISOString().slice(0, 10);
  const startDate    = new Date(Date.now() - days * 24 * 60 * 60 * 1000)
    .toISOString().slice(0, 10);

  const data = await tiktokRequest('GET', '/report/integrated/get/', {
    advertiser_id: advertiserId,
    report_type:   'ADGROUP',
    data_level:    'AUCTION_ADGROUP',
    dimensions:    JSON.stringify(['adgroup_id']),
    metrics:       JSON.stringify([
      'adgroup_name',
      'spend',
      'purchase',
      'purchase_roas',
      'ctr',
      'cpc',
      'impressions',
      'adgroup_status',
      'budget',
    ]),
    start_date: startDate,
    end_date:   endDate,
    page_size:  100,
  });

  return (data.list ?? []).map(row => {
    const m = row.metrics;
    return {
      id:           row.dimensions.adgroup_id,
      name:         m.adgroup_name,
      status:       m.adgroup_status,
      daily_budget: parseFloat(m.budget        ?? 0).toFixed(2),
      spend:        parseFloat(m.spend         ?? 0).toFixed(2),
      roas:         parseFloat(m.purchase_roas ?? 0).toFixed(2),
      purchases:    parseInt  (m.purchase      ?? 0),
      ctr:          parseFloat(m.ctr           ?? 0).toFixed(2),
      cpc:          parseFloat(m.cpc           ?? 0).toFixed(2),
      impressions:  parseInt  (m.impressions   ?? 0),
    };
  });
}

async function pauseAdGroup(adGroupId, reason) {
  await tiktokRequest('POST', '/adgroup/status/update/', {
    advertiser_id: config.tiktok.advertiserId,
    adgroup_ids:   [adGroupId],
    operation_status: 'DISABLE',
  });
  log.warn(`[TikTok] Paused ${adGroupId} — ${reason}`);
}

async function scaleAdGroup(adGroupId, currentBudget) {
  const newBudget = parseFloat(
    (parseFloat(currentBudget) * config.ads.maxBudgetScaleMultiplier).toFixed(2)
  );

  await tiktokRequest('POST', '/adgroup/update/', {
    advertiser_id: config.tiktok.advertiserId,
    adgroup_id:    adGroupId,
    budget:        newBudget,
  });

  log.success(`[TikTok] Scaled ${adGroupId} → $${newBudget}/day`);
  return newBudget;
}

/**
 * Run the full TikTok monitoring loop:
 *   - Skip ad groups without enough spend
 *   - Pause anything below ROAS_KILL_THRESHOLD
 *   - Scale anything above ROAS_SCALE_THRESHOLD
 */
export async function runTikTokMonitor() {
  log.bold('\n── TikTok Ads Monitor ──');

  const metrics  = await getAdGroupMetrics(config.ads.minDaysBeforeKill);
  const minSpend = config.ads.dailyBudgetPerAdset * config.ads.minDaysBeforeKill;

  const results = { paused: [], scaled: [], watching: [], skipped: [] };

  for (const adGroup of metrics) {
    if (adGroup.status !== 'ENABLE') {
      results.skipped.push(adGroup);
      continue;
    }

    const spend = parseFloat(adGroup.spend);
    const roas  = parseFloat(adGroup.roas);

    if (spend < minSpend) {
      log.info(`[TikTok] ${adGroup.name} — watching (spend $${spend} / min $${minSpend})`);
      results.watching.push(adGroup);
      continue;
    }

    if (roas < config.ads.roasKillThreshold) {
      await pauseAdGroup(adGroup.id, `ROAS ${roas}x below ${config.ads.roasKillThreshold}x kill threshold`);
      results.paused.push(adGroup);
    } else if (roas >= config.ads.roasScaleThreshold) {
      const newBudget = await scaleAdGroup(adGroup.id, adGroup.daily_budget);
      results.scaled.push({ ...adGroup, newBudget });
    } else {
      log.info(`[TikTok] ${adGroup.name} — holding (ROAS ${roas}x, between thresholds)`);
      results.watching.push(adGroup);
    }
  }

  return { platform: 'tiktok', metrics, results };
}
