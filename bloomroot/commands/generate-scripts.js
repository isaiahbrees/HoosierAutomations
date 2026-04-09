#!/usr/bin/env node
/**
 * Generate UGC scripts via Claude API and produce an Arcads upload checklist.
 *
 * Usage:
 *   npm run generate           # generates 15 scripts (default)
 *   npm run generate -- 20    # generates 20 scripts
 *   node commands/generate-scripts.js 10
 */
import 'dotenv/config';
import { mkdirSync, writeFileSync } from 'fs';
import { join } from 'path';

import { requireEnv }           from '../src/config.js';
import { log }                  from '../src/logger.js';
import { generateScripts }      from '../src/scripts/generate.js';
import {
  formatForArcadsUpload,
  buildUploadChecklist,
} from '../src/arcads/formatter.js';

requireEnv(['ANTHROPIC_API_KEY']);

const count  = parseInt(process.argv[2] ?? '15', 10);
const outDir = join(process.cwd(), 'output', 'scripts');
const date   = new Date().toISOString().slice(0, 10);

log.bold(`\nBloomRoot Script Generator — ${count} scripts\n`);

try {
  const result    = await generateScripts(count);
  const formatted = formatForArcadsUpload(result.scripts);
  const checklist = buildUploadChecklist(formatted);

  mkdirSync(outDir, { recursive: true });

  // Raw scripts JSON (for Arcads API pipeline when you upgrade)
  const jsonPath = join(outDir, `scripts_${date}.json`);
  writeFileSync(jsonPath, JSON.stringify(result, null, 2));
  log.success(`Scripts JSON saved → output/scripts/scripts_${date}.json`);

  // Human-readable Arcads upload checklist
  const txtPath = join(outDir, `arcads_upload_${date}.txt`);
  writeFileSync(txtPath, checklist);
  log.success(`Arcads checklist saved → output/scripts/arcads_upload_${date}.txt`);

  // Debug: raw Claude output in case of issues
  const debugPath = join(outDir, 'debug_raw.txt');
  writeFileSync(debugPath, result._raw ?? '');

  log.bold(`\n${result.scripts.length} scripts ready.`);
  log.bold(`Open output/scripts/arcads_upload_${date}.txt and follow the checklist.\n`);
} catch (err) {
  log.error(err.message);
  process.exit(1);
}
