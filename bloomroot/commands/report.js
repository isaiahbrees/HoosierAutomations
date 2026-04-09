#!/usr/bin/env node
/**
 * Print the full performance dashboard — Shopify + Meta + TikTok in one view.
 *
 * Usage:
 *   npm run report
 *   node commands/report.js
 */
import 'dotenv/config';

import { log }                from '../src/logger.js';
import { generateDashboard }  from '../src/reports/dashboard.js';

try {
  await generateDashboard();
} catch (err) {
  log.error(err.message);
  process.exit(1);
}
