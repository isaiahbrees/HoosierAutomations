#!/usr/bin/env node
/**
 * Create the BloomRoot product in your Shopify store.
 * Run once after setting up your Shopify account.
 *
 * Usage:
 *   npm run setup-store
 *   node commands/setup-store.js
 *
 * Prerequisites:
 *   1. Shopify store created (shopify.com — start free trial)
 *   2. Admin API access token generated (Shopify Admin → Settings → Apps → Develop apps)
 *   3. SHOPIFY_STORE_URL and SHOPIFY_ACCESS_TOKEN set in .env
 *   4. CJDropshipping app installed and product imported (sets fulfillment)
 *   5. Shipping rates configured (Shopify Admin → Settings → Shipping & Delivery → $4.99 flat rate)
 */
import 'dotenv/config';
import { writeFileSync, mkdirSync } from 'fs';
import { join } from 'path';

import { requireEnv }    from '../src/config.js';
import { config }        from '../src/config.js';
import { log }           from '../src/logger.js';
import { createProduct } from '../src/shopify/product.js';

requireEnv(['SHOPIFY_STORE_URL', 'SHOPIFY_CLIENT_ID', 'SHOPIFY_CLIENT_SECRET']);

log.bold('\nBloomRoot Shopify Setup\n');

try {
  const product = await createProduct();

  const storeUrl   = `https://${config.shopify.storeUrl}/products/${product.handle}`;
  const adminUrl   = `https://${config.shopify.storeUrl}/admin/products/${product.id}`;

  log.bold('\nProduct live:');
  console.log(`  Store:  ${storeUrl}`);
  console.log(`  Admin:  ${adminUrl}`);
  console.log('');

  log.bold('Next steps:');
  console.log('  1. Go to Shopify Admin → Settings → Shipping & Delivery');
  console.log('     → Add $4.99 flat rate shipping for United States');
  console.log('  2. In the CJDropshipping app, connect this product to your CJ variant');
  console.log('     → Set CJ_PRODUCT_VID in .env to the variant ID from CJ');
  console.log('  3. Add product images (your supplier\'s photos or stock imagery)');
  console.log('  4. Test a checkout to confirm payment and fulfillment flow');
  console.log('  5. When ready to launch ads: npm run launch-meta or npm run launch-tiktok\n');

  mkdirSync(join(process.cwd(), 'output'), { recursive: true });
  writeFileSync(
    join(process.cwd(), 'output', 'shopify_product.json'),
    JSON.stringify({ id: product.id, handle: product.handle, storeUrl, adminUrl }, null, 2)
  );
  log.success('Product details saved → output/shopify_product.json');
} catch (err) {
  log.error(err.message);
  process.exit(1);
}
