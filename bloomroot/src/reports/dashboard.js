import { mkdirSync, writeFileSync } from 'fs';
import { join } from 'path';
import { getAdSetMetrics }   from '../ads/meta/monitor.js';
import { getAdGroupMetrics } from '../ads/tiktok/monitor.js';
import { getOrdersSummary }  from '../shopify/orders.js';
import { config }            from '../config.js';
import { log }               from '../logger.js';

function roasIcon(roas) {
  const r = parseFloat(roas);
  if (r >= config.ads.roasScaleThreshold) return '✅';
  if (r < config.ads.roasKillThreshold)  return '❌';
  return '🟡';
}

export async function generateDashboard() {
  const now = new Date();

  log.bold('\n╔══════════════════════════════════════════════╗');
  log.bold('║      BLOOMROOT PERFORMANCE DASHBOARD         ║');
  log.bold(`║      ${now.toLocaleString().padEnd(44)}║`);
  log.bold('╚══════════════════════════════════════════════╝\n');

  // Fetch all data concurrently; surface partial data if one platform fails
  const [shopifyData, metaMetrics, tiktokMetrics] = await Promise.all([
    getOrdersSummary(7).catch(err => {
      log.warn(`Shopify unavailable: ${err.message}`);
      return null;
    }),
    getAdSetMetrics(7).catch(err => {
      log.warn(`Meta unavailable: ${err.message}`);
      return [];
    }),
    getAdGroupMetrics(7).catch(err => {
      log.warn(`TikTok unavailable: ${err.message}`);
      return [];
    }),
  ]);

  // ── Shopify ──────────────────────────────────────────────────
  log.divider();
  log.bold('SHOPIFY — Last 7 Days');
  if (shopifyData) {
    console.log(`  Revenue (total):    $${shopifyData.revenue}`);
    console.log(`  Revenue (subtotal): $${shopifyData.ad_revenue}  ← use this for ROAS calc`);
    console.log(`  Paid orders:        ${shopifyData.paid_orders}`);
    console.log(`  Avg order value:    $${shopifyData.avg_order}`);
    console.log(`  Unfulfilled:        ${shopifyData.unfulfilled}`);
    console.log(`  Refunded:           ${shopifyData.refunded}`);
  } else {
    console.log('  (data unavailable)');
  }

  // ── Meta ─────────────────────────────────────────────────────
  const totalMetaSpend  = metaMetrics.reduce((s, a) => s + parseFloat(a.spend), 0);
  const activeMetaSets  = metaMetrics.filter(a => a.status === 'ACTIVE').length;

  log.divider();
  log.bold('META ADS — Last 7 Days');
  console.log(`  Total spend:  $${totalMetaSpend.toFixed(2)}`);
  console.log(`  Active sets:  ${activeMetaSets}`);
  console.log('');

  const sortedMeta = [...metaMetrics].sort((a, b) => parseFloat(b.roas) - parseFloat(a.roas));
  for (const a of sortedMeta) {
    console.log(`  ${roasIcon(a.roas)} ${a.name}  [${a.status}]`);
    console.log(`     Spend: $${a.spend}  ROAS: ${a.roas}x  Purchases: ${a.purchases}  CTR: ${a.ctr}%  CPC: $${a.cpc}`);
  }
  if (metaMetrics.length === 0) console.log('  (no data — have you launched a campaign yet?)');

  // ── TikTok ────────────────────────────────────────────────────
  const totalTikTokSpend = tiktokMetrics.reduce((s, a) => s + parseFloat(a.spend), 0);

  log.divider();
  log.bold('TIKTOK ADS — Last 7 Days');
  console.log(`  Total spend: $${totalTikTokSpend.toFixed(2)}`);
  console.log('');

  const sortedTT = [...tiktokMetrics].sort((a, b) => parseFloat(b.roas) - parseFloat(a.roas));
  for (const a of sortedTT) {
    console.log(`  ${roasIcon(a.roas)} ${a.name}  [${a.status}]`);
    console.log(`     Spend: $${a.spend}  ROAS: ${a.roas}x  Purchases: ${a.purchases}  CTR: ${a.ctr}%  CPC: $${a.cpc}`);
  }
  if (tiktokMetrics.length === 0) console.log('  (no data — have you launched a campaign yet?)');

  // ── Summary ───────────────────────────────────────────────────
  const totalSpend    = totalMetaSpend + totalTikTokSpend;
  const adRevenue     = shopifyData ? parseFloat(shopifyData.ad_revenue) : 0;
  const blendedRoas   = totalSpend > 0 ? (adRevenue / totalSpend).toFixed(2) : 'N/A';
  const profit        = adRevenue - totalSpend;
  const budgetUsed    = totalSpend.toFixed(2);

  log.divider();
  log.bold('OVERALL SUMMARY');
  console.log(`  Total ad spend (7d):  $${budgetUsed}`);
  console.log(`  Shopify revenue (7d): $${adRevenue.toFixed(2)}`);
  console.log(`  Blended ROAS:         ${blendedRoas}x`);
  console.log(`  Gross profit:         $${profit.toFixed(2)}  (before product costs)`);
  console.log('');
  console.log(`  Thresholds:  Kill < ${config.ads.roasKillThreshold}x  |  Scale > ${config.ads.roasScaleThreshold}x`);
  log.divider();

  // ── Save JSON ─────────────────────────────────────────────────
  const report = {
    generated_at: now.toISOString(),
    shopify:      shopifyData,
    meta:   { total_spend: totalMetaSpend.toFixed(2),   ad_sets:   metaMetrics },
    tiktok: { total_spend: totalTikTokSpend.toFixed(2), ad_groups: tiktokMetrics },
    summary: {
      total_spend:   budgetUsed,
      revenue:       adRevenue.toFixed(2),
      blended_roas:  blendedRoas,
      gross_profit:  profit.toFixed(2),
    },
  };

  mkdirSync(join(process.cwd(), 'output', 'reports'), { recursive: true });
  const filename  = `report_${now.toISOString().slice(0, 10)}.json`;
  const outPath   = join(process.cwd(), 'output', 'reports', filename);
  writeFileSync(outPath, JSON.stringify(report, null, 2));
  log.success(`Report saved → output/reports/${filename}`);

  return report;
}
