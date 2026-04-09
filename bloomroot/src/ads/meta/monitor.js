import { metaRequest } from './client.js';
import { config } from '../../config.js';
import { log } from '../../logger.js';

/**
 * Fetch per-ad-set performance metrics from Meta.
 * Uses the last `days` days of data.
 */
export async function getAdSetMetrics(days = 7) {
  const acct = config.meta.adAccountId;

  const data = await metaRequest('GET', `/${acct}/adsets`, {
    fields: [
      'id',
      'name',
      'status',
      'daily_budget',
      `insights.date_preset(last_${days}d){spend,purchase_roas,actions,ctr,cpc,impressions}`,
    ].join(','),
    limit: 200,
  });

  return (data.data ?? []).map(adSet => {
    const ins       = adSet.insights?.data?.[0] ?? {};
    const purchases = ins.actions?.find(a => a.action_type === 'purchase')?.value ?? 0;
    const roas      = ins.purchase_roas?.[0]?.value ?? 0;

    return {
      id:               adSet.id,
      name:             adSet.name,
      status:           adSet.status,
      daily_budget_usd: (parseInt(adSet.daily_budget ?? 0) / 100).toFixed(2),
      spend:            parseFloat(ins.spend        ?? 0).toFixed(2),
      roas:             parseFloat(roas).toFixed(2),
      purchases:        parseInt(purchases),
      ctr:              parseFloat(ins.ctr          ?? 0).toFixed(2),
      cpc:              parseFloat(ins.cpc          ?? 0).toFixed(2),
      impressions:      parseInt(ins.impressions    ?? 0),
    };
  });
}

async function pauseAdSet(adSetId, reason) {
  await metaRequest('POST', `/${adSetId}`, { status: 'PAUSED' });
  log.warn(`[Meta] Paused ${adSetId} — ${reason}`);
}

async function scaleAdSet(adSetId, currentBudgetUsd) {
  const newCents = Math.round(
    parseFloat(currentBudgetUsd) * config.ads.maxBudgetScaleMultiplier * 100
  );

  // Duplicate the winning ad set
  const duped = await metaRequest('POST', `/${adSetId}/copies`, {
    deep_copy:      false,
    status_option:  'PAUSED',
    rename_options: {
      rename_suffix: `_scaled_${new Date().toISOString().slice(0, 10)}`,
    },
  });

  const newId = duped.copied_adset_id;

  // Apply increased budget and activate the copy
  await metaRequest('POST', `/${newId}`, {
    daily_budget: newCents,
    status:       'ACTIVE',
  });

  log.success(
    `[Meta] Scaled ${adSetId} → copy ${newId} at $${(newCents / 100).toFixed(2)}/day`
  );
  return newId;
}

/**
 * Run the full Meta monitoring loop:
 *   - Skip ad sets without enough spend (< minDays × dailyBudget)
 *   - Pause anything below ROAS_KILL_THRESHOLD
 *   - Scale anything above ROAS_SCALE_THRESHOLD
 */
export async function runMetaMonitor() {
  log.bold('\n── Meta Ads Monitor ──');

  const metrics  = await getAdSetMetrics(config.ads.minDaysBeforeKill);
  const minSpend = config.ads.dailyBudgetPerAdset * config.ads.minDaysBeforeKill;

  const results = { paused: [], scaled: [], watching: [], skipped: [] };

  for (const adSet of metrics) {
    if (adSet.status !== 'ACTIVE') {
      results.skipped.push(adSet);
      continue;
    }

    const spend = parseFloat(adSet.spend);
    const roas  = parseFloat(adSet.roas);

    if (spend < minSpend) {
      log.info(`[Meta] ${adSet.name} — watching (spend $${spend} / min $${minSpend})`);
      results.watching.push(adSet);
      continue;
    }

    if (roas < config.ads.roasKillThreshold) {
      await pauseAdSet(adSet.id, `ROAS ${roas}x below ${config.ads.roasKillThreshold}x kill threshold`);
      results.paused.push(adSet);
    } else if (roas >= config.ads.roasScaleThreshold) {
      const newId = await scaleAdSet(adSet.id, adSet.daily_budget_usd);
      results.scaled.push({ ...adSet, newAdSetId: newId });
    } else {
      log.info(`[Meta] ${adSet.name} — holding (ROAS ${roas}x, between thresholds)`);
      results.watching.push(adSet);
    }
  }

  return { platform: 'meta', metrics, results };
}
