// Manual real-API evaluation script measuring quote grounding, caution accuracy, and recall.
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { loadConfig } from '../src/config.js';
import { createAiClient } from '../src/ai/aiClient.js';
import { maskSensitive } from '../src/core/mask.js';
import { reviewMessage } from '../src/core/classify.js';
import { findWholeWordOccurrences, normalizeForMatch } from '../src/core/normalize.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FIXTURE_PATH = path.resolve(__dirname, '../tests/fixtures/sampleRequests.json');
const DELAY_MS = 6500; // Pace requests to stay within free-tier RPM limits.

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function haystackMatches(items, term) {
  const needle = normalizeForMatch(term);
  return items.some((item) => {
    const combined = normalizeForMatch(`${item.text || ''} ${item.quote || ''}`);
    return combined.includes(needle);
  });
}

async function main() {
  const config = loadConfig();
  const aiClient = createAiClient(config);
  if (!aiClient.isConfigured) {
    console.error(
      'Missing GEMINI_API_KEY and GROQ_API_KEY in server/.env. Eval requires at least one AI key.'
    );
    process.exit(1);
  }

  const raw = await readFile(FIXTURE_PATH, 'utf8');
  const samples = JSON.parse(raw);

  let confirmedTotal = 0;
  let confirmedQuoteFound = 0;
  let forbiddenConfirmedTotal = 0;
  let forbiddenConfirmedViolations = 0;
  let requiredTotal = 0;
  let requiredFound = 0;
  let partialCount = 0;

  const activeModels = [
    aiClient.hasPrimary ? config.geminiModel : null,
    aiClient.hasBackup ? `backup:${config.groqModel}` : null,
  ]
    .filter(Boolean)
    .join(' + ');
  console.log(`Running BriefReady eval on ${samples.length} samples using ${activeModels}...`);

  for (let i = 0; i < samples.length; i += 1) {
    const sample = samples[i];
    const { maskedText } = maskSensitive(sample.message);
    const result = await reviewMessage({ maskedText, aiClient });
    if (result.mode === 'partial') partialCount += 1;

    const messageNorm = normalizeForMatch(maskedText);
    const confirmedPoints = result.points.filter((p) => p.label === 'Confirmed');
    const allFound = [...result.points.filter((p) => p.label !== 'Missing'), ...result.excluded];

    for (const p of confirmedPoints) {
      confirmedTotal += 1;
      const qNorm = normalizeForMatch(p.quote);
      if (qNorm && findWholeWordOccurrences(messageNorm, qNorm).length > 0) {
        confirmedQuoteFound += 1;
      }
    }

    for (const badTerm of sample.expected.mustNotConfirm || []) {
      forbiddenConfirmedTotal += 1;
      if (haystackMatches(confirmedPoints, badTerm)) {
        forbiddenConfirmedViolations += 1;
        console.log(`  [FAIL] #${sample.id} (${sample.name}): "${badTerm}" was marked Confirmed`);
      }
    }

    for (const reqTerm of sample.expected.mustFind || []) {
      requiredTotal += 1;
      if (haystackMatches(allFound, reqTerm)) {
        requiredFound += 1;
      } else {
        console.log(`  [MISS] #${sample.id} (${sample.name}): missing "${reqTerm}"`);
      }
    }

    console.log(
      `  [${i + 1}/${samples.length}] #${sample.id} ${sample.name} -> mode=${result.mode}, confirmed=${confirmedPoints.length}, unclear=${result.points.filter((p) => p.label === 'Unclear').length}, excluded=${result.excluded.length}`
    );

    if (i < samples.length - 1) {
      await sleep(DELAY_MS);
    }
  }

  const quotePct = confirmedTotal
    ? ((confirmedQuoteFound / confirmedTotal) * 100).toFixed(1)
    : '100.0';
  const recallPct = requiredTotal ? ((requiredFound / requiredTotal) * 100).toFixed(1) : '100.0';

  console.log('\n=== BriefReady Eval Summary ===');
  console.log(`Samples run: ${samples.length} (partial fallbacks: ${partialCount})`);
  console.log(
    `Confirmed quotes found verbatim: ${confirmedQuoteFound}/${confirmedTotal} (${quotePct}%) [target: 100%]`
  );
  console.log(
    `Refused/unsure items marked Confirmed: ${forbiddenConfirmedViolations}/${forbiddenConfirmedTotal} [target: 0]`
  );
  console.log(
    `Stated requirements found: ${requiredFound}/${requiredTotal} (${recallPct}%) [target: >= 85%]`
  );
}

main().catch((err) => {
  console.error('Eval failed:', err?.message || err);
  process.exit(1);
});
