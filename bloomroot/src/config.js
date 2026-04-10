// Central config — reads process.env (populated by dotenv before this loads)
export const config = {
  anthropic: {
    apiKey: process.env.ANTHROPIC_API_KEY,
  },

  shopify: {
    storeUrl:     process.env.SHOPIFY_STORE_URL,
    clientId:     process.env.SHOPIFY_CLIENT_ID,
    clientSecret: process.env.SHOPIFY_CLIENT_SECRET,
    accessToken:  process.env.SHOPIFY_ACCESS_TOKEN,  // set by commands/authenticate.js
    apiVersion:   '2024-10',
  },

  meta: {
    appId:       process.env.META_APP_ID,
    appSecret:   process.env.META_APP_SECRET,
    accessToken: process.env.META_ACCESS_TOKEN,
    adAccountId: process.env.META_AD_ACCOUNT_ID,
    pageId:      process.env.META_PAGE_ID,
    pixelId:     process.env.META_PIXEL_ID,
  },

  tiktok: {
    appId:        process.env.TIKTOK_APP_ID,
    secret:       process.env.TIKTOK_SECRET,
    accessToken:  process.env.TIKTOK_ACCESS_TOKEN,
    advertiserId: process.env.TIKTOK_ADVERTISER_ID,
    pixelId:      process.env.TIKTOK_PIXEL_ID,
  },

  cj: {
    email:      process.env.CJ_EMAIL,
    password:   process.env.CJ_PASSWORD,
    productVid: process.env.CJ_PRODUCT_VID,
    apiBase:    'https://developers.cjdropshipping.com/api2.0/v1',
  },

  arcads: {
    clientId:     process.env.ARCADS_CLIENT_ID,
    clientSecret: process.env.ARCADS_CLIENT_SECRET,
    apiBase:      'https://api.arcads.ai/v1',
  },

  product: {
    title:          'BloomRoot Rosemary Hair Growth Roll-On Serum – Thicker Hair in 30 Days',
    price:          '34.99',
    sku:            'BLOOM-ROSEMARY-001',
    storeUrl:       process.env.SHOPIFY_STORE_URL,
    targetAudience: 'Women 25-45 dealing with thinning hair, postpartum hair loss, or receding edges',
  },

  ads: {
    roasKillThreshold:        parseFloat(process.env.ROAS_KILL_THRESHOLD        ?? '1.5'),
    roasScaleThreshold:       parseFloat(process.env.ROAS_SCALE_THRESHOLD       ?? '3.0'),
    dailyBudgetPerAdset:      parseFloat(process.env.DAILY_BUDGET_PER_ADSET     ?? '15'),
    maxBudgetScaleMultiplier: parseFloat(process.env.MAX_BUDGET_SCALE_MULTIPLIER ?? '2'),
    minDaysBeforeKill:        parseInt  (process.env.MIN_DAYS_BEFORE_KILL        ?? '3'),
  },
};

/**
 * Exit with a clear error if any required env vars are missing.
 * Call at the top of each command with its own required keys.
 */
export function requireEnv(keys) {
  const missing = keys.filter(k => !process.env[k]);
  if (missing.length === 0) return;

  console.error('\nMissing required environment variables:');
  missing.forEach(k => console.error(`  - ${k}`));
  console.error('\nCopy .env.example to .env and fill in your credentials.\n');
  process.exit(1);
}
