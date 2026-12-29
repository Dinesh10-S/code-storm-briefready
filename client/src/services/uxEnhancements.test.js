import test from 'node:test';
import assert from 'node:assert/strict';
import { computeWorkflowProgress, getStageForRoute } from '../utils/workflowHelpers.js';
import { formatClarificationPack } from '../utils/briefFormatter.js';
import {
  computeScopeRadar,
  detectDependencyConflicts,
  evaluateReadinessGate,
  generateGapAndRiskSuggestions,
} from '../utils/scopeIntelligence.js';
import {
  checkRequirementTestability,
  buildAcceptanceCriteriaStarter,
  computeTraceabilityCoverage,
  formatDeveloperHandoffPack,
} from '../utils/developerReadiness.js';
import { buildBriefDocumentData, generatePdfBytes, generateDocxBytes } from '../utils/documentExporter.js';
import { ROUTES } from '../app/routes.js';

const BASE_ANALYSIS = {
  originalRequest: 'We need a bakery website with cake browsing and maybe online payments.',
  summary: 'Sweet Crust bakery storefront with catalog and tentative payment option.',
  requirements: [
    {
      id: 'R1',
      title: 'Cake catalog with pricing',
      status: 'CONFIRMED',
      evidence: 'cake browsing',
      reason: 'Explicitly requested.',
    },
    {
      id: 'R2',
      title: 'Online payment flow',
      status: 'UNCLEAR',
      evidence: 'maybe online payments',
      reason: 'Tentative client wording.',
    },
    {
      id: 'R3',
      title: 'Hosting domain setup',
      status: 'MISSING',
      evidence: '',
      reason: 'No domain or hosting info.',
    },
  ],
  clientQuestions: [
    { id: 'Q1', question: 'Do you want Stripe or Razorpay for payments?', relatedRequirementIds: ['R2'] },
  ],
  deliverables: [
    { id: 'D1', title: 'Bakery storefront UI', done: true },
  ],
};

test('workflowHelpers computes 5-stage progress and Next Best Action accurately', () => {
  const emptyProgress = computeWorkflowProgress({ analysis: null });
  assert.equal(emptyProgress.completedStages.discover, false);
  assert.equal(emptyProgress.nextBestAction.route, ROUTES.NEW_ANALYSIS);

  const openMissingProgress = computeWorkflowProgress({
    analysis: BASE_ANALYSIS,
    activeProjectId: null,
  });
  assert.equal(openMissingProgress.completedStages.discover, true);
  assert.equal(openMissingProgress.nextBestAction.route, ROUTES.QUESTIONS);

  const readyProgress = computeWorkflowProgress({
    analysis: BASE_ANALYSIS,
    activeProjectId: 'proj_1',
    localDrafts: {
      decisionLedger: {
        R2: { decision: 'DEFERRED_PHASE_2' },
        R3: { decision: 'CONFIRMED_IN_CALL' },
      },
    },
  });
  assert.equal(readyProgress.completedStages.scope, true);
  assert.equal(readyProgress.nextBestAction.route, ROUTES.DEVELOPER_READINESS);
  assert.equal(getStageForRoute(ROUTES.DECISIONS), 'scope');
});

test('formatClarificationPack formats context, local notes, and reply placeholders', () => {
  const pack = formatClarificationPack(BASE_ANALYSIS, {
    projectName: 'Sweet Crust',
    questionNotes: { Q1: 'Client prefers UPI if low fee' },
  });

  assert.match(pack, /CLIENT CLARIFICATION PACK — Sweet Crust/);
  assert.match(pack, /\[Q1\] Do you want Stripe or Razorpay for payments\?/);
  assert.match(pack, /R2 \(Online payment flow — UNCLEAR\)/);
  assert.match(pack, /Call Note \(Local Draft\): Client prefers UPI if low fee/);
  assert.match(pack, /Client Answer: \[Pending reply\]/);
});

test('scopeIntelligence computes Scope Change Radar, Readiness Gate, Conflicts, and Risk Prompts', () => {
  const edited = {
    ...BASE_ANALYSIS,
    summary: 'Edited summary for kickoff',
    requirements: BASE_ANALYSIS.requirements.map((r) =>
      r.id === 'R1' ? { ...r, title: 'Updated Cake Catalog' } : r
    ),
  };

  const radar = computeScopeRadar(BASE_ANALYSIS, edited);
  assert.equal(radar.hasBaseline, true);
  assert.equal(radar.summaryChanged, true);
  assert.equal(radar.previousSummary, BASE_ANALYSIS.summary);
  assert.equal(radar.currentSummary, 'Edited summary for kickoff');
  assert.equal(radar.requirementChanges.length, 1);
  assert.equal(radar.requirementChanges[0].previous.title, 'Cake catalog with pricing');
  assert.equal(radar.requirementChanges[0].current.title, 'Updated Cake Catalog');
  assert.equal(radar.totalChanges, 2);

  const conflicts = detectDependencyConflicts(BASE_ANALYSIS.requirements, [
    { fromRequirementId: 'R1', relationType: 'DEPENDS_ON', toRequirementId: 'R3' },
    { fromRequirementId: 'R3', relationType: 'DEPENDS_ON', toRequirementId: 'R1' },
  ]);
  assert.ok(conflicts.some((c) => c.kind === 'Circular Dependency'));
  assert.ok(conflicts.some((c) => c.kind === 'Confirmed Scope Depends on Missing Item'));

  const gate = evaluateReadinessGate(BASE_ANALYSIS, { dependencies: [] });
  assert.equal(gate.verdict, 'BLOCKED');

  const risks = generateGapAndRiskSuggestions(BASE_ANALYSIS, {});
  assert.ok(risks.some((r) => r.id === 'risk-unlinked-missing'));
  assert.ok(risks.some((r) => r.id === 'risk-payment-compliance'));
});

test('developerReadiness checks testability, generates AC starters, tracks traceability, and formats Handoff Pack', () => {
  const vagueReq = {
    id: 'R9',
    title: 'Fast UI',
    status: 'CONFIRMED',
    evidence: 'fast and modern',
    reason: 'Requested fast modern app.',
  };
  const vagueResult = checkRequirementTestability(vagueReq, []);
  assert.equal(vagueResult.verdict, 'Needs Clarification');
  assert.ok(vagueResult.vagueMatches.includes('fast'));

  const starter = buildAcceptanceCriteriaStarter(BASE_ANALYSIS.requirements[0]);
  assert.match(starter.text, /Given a user interacts with Cake catalog with pricing/);

  const trace = computeTraceabilityCoverage(
    BASE_ANALYSIS.requirements,
    { R1: [starter] },
    { R1: [{ id: 'tc_1', title: 'Verify cake prices render', status: 'READY' }] }
  );
  assert.equal(trace.fullyCoveredCount, 1);
  assert.equal(trace.coveragePercent, 33);

  const handoff = formatDeveloperHandoffPack(BASE_ANALYSIS, {
    projectName: 'Sweet Crust',
    projectType: 'E-commerce',
    localDrafts: {
      acceptanceDrafts: { R1: [starter] },
      testCases: { R1: [{ id: 'tc_1', title: 'Verify cake prices render', status: 'READY' }] },
      impactNotes: { cost: 'Gateway fees apply' },
    },
  });
  assert.match(handoff, /DEVELOPER HANDOFF PACK — Sweet Crust/);
  assert.match(handoff, /Verify cake prices render/);
  assert.match(handoff, /COST: Gateway fees apply/);
});

test('documentExporter includes optional local appendix in PDF and DOCX when enabled', async () => {
  const localDrafts = {
    decisionLedger: { R2: { decision: 'DEFERRED_PHASE_2', rationale: 'Cash on pickup first' } },
    acceptanceDrafts: { R1: [{ id: 'ac1', text: 'Given a visitor, cake prices are visible.' }] },
  };

  const data = buildBriefDocumentData(BASE_ANALYSIS, {
    projectName: 'Sweet Crust',
    localDrafts,
    includeLocalAppendix: true,
  });
  assert.equal(data.localDecisions.length, 1);
  assert.equal(data.localAcceptanceDrafts.length, 1);

  const pdf = generatePdfBytes(BASE_ANALYSIS, {
    projectName: 'Sweet Crust',
    localDrafts,
    includeLocalAppendix: true,
  });
  const pdfText = new TextDecoder('latin1').decode(pdf.bytes);
  assert.ok(pdfText.includes('Local Decision Ledger Drafts'));
  assert.match(pdfText, /\/Subtype\s*\/Image/);

  const docx = await generateDocxBytes(BASE_ANALYSIS, {
    projectName: 'Sweet Crust',
    localDrafts,
    includeLocalAppendix: true,
  });
  assert.equal(docx.bytes[0], 0x50);
  assert.equal(docx.bytes[1], 0x4b);
});
