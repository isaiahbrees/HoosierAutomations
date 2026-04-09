import { log } from '../logger.js';

// Maps tone → actor casting note for the Arcads actor selection screen
const ACTOR_NOTES = {
  'excited best friend': 'Woman 25-32, high energy, big smile. Relatable everyday look. Any ethnicity.',
  'tired mom':           'Woman 30-40, natural makeup, authentic exhausted-but-hopeful energy. Warm lighting.',
  'skeptical convert':   'Woman 28-38, starts with crossed arms / flat delivery, builds to genuine excitement.',
  'postpartum mom':      'Woman 25-35, soft vulnerable tone. Emphasize emotional authenticity over polish.',
  'confident glam':      'Woman 30-45, polished hair and makeup. Shows off healthy thick hair as the proof.',
};

function actorNote(tone) {
  const key = Object.keys(ACTOR_NOTES).find(k => tone.toLowerCase().includes(k));
  return key ? ACTOR_NOTES[key] : 'Woman 25-45, natural and relatable, any ethnicity.';
}

/**
 * Format raw Claude scripts into upload-ready objects for Arcads.
 * Each object maps 1:1 to one video you create in Arcads.
 */
export function formatForArcadsUpload(scripts) {
  log.info(`Formatting ${scripts.length} scripts for Arcads upload...`);

  return scripts.map((script, i) => ({
    upload_number:  i + 1,
    project_name:   `BloomRoot_${String(i + 1).padStart(2, '0')}_${script.tone.replace(/\s+/g, '_')}`,
    script_text:    script.full_script,
    hook_preview:   script.hook,
    tone:           script.tone,
    actor_note:     actorNote(script.tone),
    actor_direction: script.actor_direction,
    platform:       script.platform_fit,
    length:         `~${script.estimated_length_seconds}s`,
  }));
}

/**
 * Build a human-readable upload checklist.
 * Open this file and follow it step-by-step in Arcads.
 */
export function buildUploadChecklist(formatted) {
  const header = [
    'ARCADS UPLOAD CHECKLIST — BloomRoot Rosemary Hair Growth Serum',
    '='.repeat(65),
    `Total videos to create: ${formatted.length}`,
    `Generated: ${new Date().toLocaleString()}`,
    '',
    'SETUP (do once before starting):',
    '  1. Log into arcads.ai',
    '  2. Create new project → "Talking Actor" mode',
    '  3. Upload BloomRoot bottle image (from your Shopify product page)',
    '',
    '='.repeat(65),
    '',
  ];

  const items = formatted.flatMap((item, i) => [
    `VIDEO ${item.upload_number} of ${formatted.length} — ${item.project_name}`,
    `  Platform:  ${item.platform}  |  Length: ${item.length}`,
    `  Tone:      ${item.tone}`,
    `  Actor:     ${item.actor_note}`,
    '',
    `  HOOK (first 3 seconds):`,
    `  "${item.hook_preview}"`,
    '',
    `  FULL SCRIPT (paste into Arcads):`,
    ...item.script_text.split('\n').map(l => `  ${l}`),
    '',
    `  ACTOR DIRECTION (paste into direction field):`,
    `  ${item.actor_direction}`,
    '',
    '  CHECKLIST:',
    '  [ ] Select actor matching the Actor note above',
    '  [ ] Paste FULL SCRIPT into the script box',
    '  [ ] Enter ACTOR DIRECTION into direction field',
    '  [ ] Confirm product image is attached',
    '  [ ] Set format: 9:16 vertical',
    '  [ ] Enable auto-subtitles',
    '  [ ] Generate video',
    `  [ ] Download and rename to: ${item.project_name}.mp4`,
    '',
    '─'.repeat(65),
    '',
  ]);

  return [...header, ...items].join('\n');
}
