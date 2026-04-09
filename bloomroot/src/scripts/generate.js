import Anthropic from '@anthropic-ai/sdk';
import { config } from '../config.js';
import { log } from '../logger.js';

const SYSTEM_PROMPT = `You are a $1M+ performance marketer specializing in beauty UGC for TikTok, Reels, and Meta.
Product: BloomRoot Rosemary Hair Growth Roll-On Serum ($34.99).
Target: women 25-45 dealing with thinning hair, postpartum hair loss, or receding edges.

Rules for every script:
- 15-45 seconds max when spoken aloud at natural pace
- First 3 seconds: scroll-stopping hook (question, bold claim, or relatable pain point)
- Sound 100% human: use fillers like "honestly", "girl", "I can't believe", "literally", emotional storytelling
- Structure: Hook → Personal story/problem → Product demo (roll on scalp, hold bottle on camera) → Results + social proof → Strong CTA
- CTAs: "link in bio", "grab yours before they sell out", "comment HAIR and I'll send you the link"
- Vary tones across the batch: excited best friend, tired mom, skeptical convert, postpartum mom, confident glam
- Never sound like an ad. Sound like a real person who found something that worked.

Output ONLY a valid JSON object. No markdown. No backticks. No explanations. Just the raw JSON.`;

const USER_TEMPLATE = (count) => `Generate ${count} unique UGC scripts for BloomRoot Rosemary Hair Growth Serum.

Return ONLY a valid JSON object in this exact format:
{
  "scripts": [
    {
      "id": 1,
      "hook": "The exact first 1-2 sentences spoken on camera (3 seconds max)",
      "full_script": "Complete word-for-word script the actor reads",
      "tone": "excited best friend | tired mom | skeptical convert | postpartum mom | confident glam",
      "actor_direction": "Specific camera framing, gesture, and timing instructions for Arcads",
      "estimated_length_seconds": 30,
      "platform_fit": "TikTok | Reels | Meta | All"
    }
  ]
}

Make each script feel like a completely different real person. Vary hooks, stories, energy levels, and CTAs.`;

export async function generateScripts(count = 15) {
  const client = new Anthropic({ apiKey: config.anthropic.apiKey });

  log.info(`Generating ${count} UGC scripts via Claude (claude-opus-4-6)...`);

  const message = await client.messages.create({
    model: 'claude-opus-4-6',
    max_tokens: 8192,
    system: SYSTEM_PROMPT,
    messages: [{ role: 'user', content: USER_TEMPLATE(count) }],
  });

  const raw = message.content[0].text.trim();

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    // Claude occasionally wraps JSON in markdown fences — strip them
    const match = raw.match(/\{[\s\S]*\}/);
    if (!match) throw new Error('Claude returned unparseable output. Check output/scripts/debug_raw.txt');
    parsed = JSON.parse(match[0]);
  }

  if (!Array.isArray(parsed.scripts)) {
    throw new Error('Claude response missing "scripts" array. Check output/scripts/debug_raw.txt');
  }

  log.success(`Generated ${parsed.scripts.length} scripts`);
  return parsed;
}
