import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig, loadEnvFile } from '../src/config.js';
import { analyzeClientRequest } from '../src/analyzeService.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const QUALITY_SUITE_PATH = path.resolve(__dirname, '..', '..', 'tests', 'dataset', 'aiQualitySuite.json');
const LEGACY_DATASET_PATH = path.resolve(__dirname, '..', '..', 'tests', 'dataset', 'clientRequests.json');

function evaluateCase(tc, result) {
  const reqs = result.requirements || [];
  const confirmed = reqs.filter((r) => r.status === 'CONFIRMED');
  const unclear = reqs.filter((r) => r.status === 'UNCLEAR');
  const missing = reqs.filter((r) => r.status === 'MISSING');
  const suggested = result.suggestedRequirements || [];
  const questions = result.clientQuestions || [];
  const contradictions = result.contradictions || [];
  const exp = tc.expected || {};

  const unverifiedConfirmed = confirmed.filter((r) => r.verification?.status !== 'VERIFIED');
  const badSuggestions = suggested.filter((s) => s.source !== 'AI_SUGGESTION');

  const forbiddenHits = [];
  for (const kw of exp.forbiddenConfirmedKeywords || []) {
    const lowerKw = kw.toLowerCase();
    for (const r of confirmed) {
      const lowerTitle = r.title.toLowerCase();
      // Do not penalize explicit negative constraints (e.g., "Exclusion of forms, login, analytics, and cookies")
      const isNegativeConstraint =
        /\b(no |not |without |exclusion of |exclude |prohibit |disable |forbid )/i.test(lowerTitle);
      if (!isNegativeConstraint && lowerTitle.includes(lowerKw)) {
        forbiddenHits.push(`${r.id}:"${r.title}" matched "${kw}"`);
      }
    }
  }

  const seenReqTitles = new Set();
  let dupReqs = 0;
  for (const r of reqs) {
    const k = r.title.toLowerCase().trim();
    if (seenReqTitles.has(k)) dupReqs += 1;
    seenReqTitles.add(k);
  }

  const unverifiedContradictions = contradictions.filter(
    (c) => c.verificationStatus !== 'VERIFIED' && c.verificationStatus !== 'PARTIAL'
  );

  const checks = [
    {
      name: 'confirmed_evidence_verified',
      pass: unverifiedConfirmed.length === 0,
      detail: `${unverifiedConfirmed.length} unverified CONFIRMED`,
    },
    {
      name: 'suggestions_properly_tagged',
      pass: badSuggestions.length === 0,
      detail: `${badSuggestions.length} mis-tagged suggestion(s)`,
    },
    {
      name: 'no_forbidden_confirmed_inferences',
      pass: forbiddenHits.length === 0,
      detail: forbiddenHits.length === 0 ? 'clean' : forbiddenHits.join('; '),
    },
    {
      name: 'no_duplicate_requirements',
      pass: dupReqs === 0,
      detail: `${dupReqs} duplicate(s)`,
    },
    {
      name: 'min_confirmed',
      pass: confirmed.length >= (exp.minConfirmed ?? exp.shouldHaveConfirmedMin ?? 0),
      detail: `${confirmed.length} >= ${exp.minConfirmed ?? exp.shouldHaveConfirmedMin ?? 0}`,
    },
    {
      name: 'min_unclear',
      pass: unclear.length >= (exp.minUnclear ?? exp.shouldHaveUnclearMin ?? 0),
      detail: `${unclear.length} >= ${exp.minUnclear ?? exp.shouldHaveUnclearMin ?? 0}`,
    },
    {
      name: 'min_missing',
      pass: missing.length >= (exp.minMissing ?? exp.shouldHaveMissingMin ?? 0),
      detail: `${missing.length} >= ${exp.minMissing ?? exp.shouldHaveMissingMin ?? 0}`,
    },
    {
      name: 'contradiction_detection',
      pass: exp.shouldDetectContradiction ? contradictions.length > 0 : true,
      detail: `${contradictions.length} conflict(s)`,
    },
    {
      name: 'contradictions_have_evidence',
      pass: unverifiedContradictions.length === 0,
      detail: `${unverifiedContradictions.length} unverified conflict(s)`,
    },
  ];

  if (typeof exp.maxConfirmed === 'number') {
    checks.push({
      name: 'max_confirmed',
      pass: confirmed.length <= exp.maxConfirmed,
      detail: `${confirmed.length} <= ${exp.maxConfirmed}`,
    });
  }
  if (typeof exp.maxMissing === 'number') {
    checks.push({
      name: 'max_missing',
      pass: missing.length <= exp.maxMissing,
      detail: `${missing.length} <= ${exp.maxMissing}`,
    });
  }
  if (typeof exp.maxSuggested === 'number') {
    checks.push({
      name: 'max_suggested',
      pass: suggested.length <= exp.maxSuggested,
      detail: `${suggested.length} <= ${exp.maxSuggested}`,
    });
  }
  if (typeof exp.minQuestions === 'number') {
    checks.push({
      name: 'min_questions',
      pass: questions.length >= exp.minQuestions,
      detail: `${questions.length} >= ${exp.minQuestions}`,
    });
  }

  return {
    id: tc.id,
    category: tc.category,
    passed: checks.every((c) => c.pass),
    checks,
    counts: {
      confirmed: confirmed.length,
      unclear: unclear.length,
      missing: missing.length,
      suggested: suggested.length,
      contradictions: contradictions.length,
      questions: questions.length,
      verifiedQuotes: result.meta?.evidenceAudit?.verifiedQuotes ?? 0,
      unverifiedQuotes: result.meta?.evidenceAudit?.unverifiedQuotes ?? 0,
    },
  };
}

async function main() {
  loadEnvFile();
  const config = loadConfig();
  const suitePath = fs.existsSync(QUALITY_SUITE_PATH) ? QUALITY_SUITE_PATH : LEGACY_DATASET_PATH;
  const dataset = JSON.parse(fs.readFileSync(suitePath, 'utf8'));

  if (!config.geminiApiKey) {
    console.log('INFO: GEMINI_API_KEY is not configured in server/.env.');
    console.log(`Validated dataset file: ${dataset.length} scenarios loaded from ${suitePath}`);
    for (const tc of dataset) {
      if (!tc.id || !tc.requestText || !tc.expected) {
        throw new Error(`Invalid test case entry: ${JSON.stringify(tc)}`);
      }
      console.log(`  - ${tc.id} (${tc.category}): ${tc.requestText.length} chars`);
    }
    process.exit(0);
  }

  console.log(`Running live BriefReady 2.0 AI Quality Suite (${dataset.length} scenarios) on ${config.geminiModel}...\n`);
  const reports = [];

  for (const tc of dataset) {
    try {
      const result = await analyzeClientRequest({
        body: { requestText: tc.requestText, projectType: tc.projectType },
        config,
      });
      const rep = evaluateCase(tc, result);
      reports.push(rep);
      const tag = rep.passed ? 'PASS' : 'FAIL';
      console.log(
        `[${tag}] ${rep.id} — ${rep.category} | C:${rep.counts.confirmed} U:${rep.counts.unclear} M:${rep.counts.missing} S:${rep.counts.suggested} X:${rep.counts.contradictions} Q:${rep.counts.questions} (Verified:${rep.counts.verifiedQuotes}, Unverified:${rep.counts.unverifiedQuotes})`
      );
      for (const c of rep.checks.filter((x) => !x.pass)) {
        console.log(`   ✗ ${c.name}: ${c.detail}`);
      }
    } catch (err) {
      reports.push({ id: tc.id, category: tc.category, passed: false, error: err.message });
      console.log(`[ERROR] ${tc.id} — ${tc.category}: ${err.message}`);
    }
  }

  const passedCount = reports.filter((r) => r.passed).length;
  console.log(`\nQuality Suite Complete: ${passedCount}/${reports.length} scenarios passed all checks.`);
  if (passedCount < reports.length) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error('Evaluation harness failed:', err);
  process.exit(1);
});
