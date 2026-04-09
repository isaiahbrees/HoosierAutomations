#!/usr/bin/env node
/**
 * Sync unfulfilled Shopify orders to CJDropshipping for fulfillment.
 *
 * Usage:
 *   npm run sync-orders
 *   node commands/sync-orders.js
 *
 * What it does:
 *   1. Fetches all unfulfilled orders from Shopify
 *   2. Submits each to CJDropshipping (uses CJ_PRODUCT_VID from .env)
 *   3. Saves CJ order IDs so you can track shipments later
 *
 * Run this manually or set a cron job:
 *   0 9 * * * cd /path/to/bloomroot && node commands/sync-orders.js >> output/sync.log 2>&1
 */
import 'dotenv/config';
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'fs';
import { join } from 'path';

import { requireEnv }            from '../src/config.js';
import { config }                from '../src/config.js';
import { log }                   from '../src/logger.js';
import { getUnfulfilledOrders }  from '../src/shopify/orders.js';
import { createOrder }           from '../src/cjdropshipping/client.js';

requireEnv([
  'SHOPIFY_STORE_URL', 'SHOPIFY_CLIENT_ID', 'SHOPIFY_CLIENT_SECRET',
  'CJ_EMAIL', 'CJ_PASSWORD', 'CJ_PRODUCT_VID',
]);

const stateFile = join(process.cwd(), 'output', 'synced_orders.json');

function loadSyncedOrders() {
  if (!existsSync(stateFile)) return {};
  return JSON.parse(readFileSync(stateFile, 'utf8'));
}

function saveSyncedOrders(state) {
  mkdirSync(join(process.cwd(), 'output'), { recursive: true });
  writeFileSync(stateFile, JSON.stringify(state, null, 2));
}

log.bold('\nBloomRoot Order Sync — Shopify → CJDropshipping\n');

try {
  const orders  = await getUnfulfilledOrders();
  const synced  = loadSyncedOrders();

  log.info(`Found ${orders.length} unfulfilled order(s)`);

  const newlySynced = [];
  const skipped     = [];
  const failed      = [];

  for (const order of orders) {
    if (synced[order.name]) {
      skipped.push(order.name);
      log.info(`Skipping ${order.name} — already submitted to CJ (${synced[order.name].cjOrderId})`);
      continue;
    }

    try {
      const cjOrder = await createOrder(order, config.cj.productVid);

      synced[order.name] = {
        shopifyOrderId: order.id,
        cjOrderId:      cjOrder.orderId,
        submittedAt:    new Date().toISOString(),
        customerEmail:  order.email,
      };

      newlySynced.push(order.name);
      log.success(`Submitted ${order.name} → CJ order: ${cjOrder.orderId}`);
    } catch (err) {
      failed.push({ order: order.name, error: err.message });
      log.error(`Failed to submit ${order.name}: ${err.message}`);
    }
  }

  saveSyncedOrders(synced);

  log.divider();
  log.bold('Sync complete');
  console.log(`  Newly submitted: ${newlySynced.length}`);
  console.log(`  Already synced:  ${skipped.length}`);
  console.log(`  Failed:          ${failed.length}`);
  if (failed.length > 0) {
    console.log('\n  Failed orders:');
    failed.forEach(f => console.log(`    ${f.order}: ${f.error}`));
  }
  console.log(`\n  State saved → output/synced_orders.json\n`);
} catch (err) {
  log.error(err.message);
  process.exit(1);
}
