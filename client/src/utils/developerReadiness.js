/**
 * Pure deterministic Developer Readiness helpers:
 * - Requirement Testability Checker (local heuristic check)
 * - Editable Acceptance Criteria Starter builder
 * - Requirement-to-Test Traceability metrics
 * - Developer Handoff Pack formatter
 */

const VAGUE_TERMS = [
  'fast',
  'modern',
  'easy to use',
  'simple',
  'better',
  'everything',
  'nice',
  'great',
  'maybe',
  'somehow',
  'etc',
  'flexible',
  'scalable',
];

export function checkRequirementTestability(requirement, localCriteria = []) {
  const title = (requirement?.title || '').trim();
  const reason = (requirement?.reason || '').trim();
  const combined = `${title} ${reason}`.toLowerCase();

  const vagueMatches = VAGUE_TERMS.filter((term) => combined.includes(term));
  const hasAcceptanceCriteria = Array.isArray(localCriteria) && localCriteria.length > 0;
  const isConfirmed = requirement?.status === 'CONFIRMED';

  const issues = [];
  if (!isConfirmed) {
    issues.push(`Status is ${requirement?.status || 'UNKNOWN'} — clarify scope before test sign-off.`);
  }
  if (vagueMatches.length > 0) {
    issues.push(`Contains subjective wording (${vagueMatches.join(', ')}) — add measurable criteria.`);
  }
  if (title.length < 10) {
    issues.push('Title is very brief; specify actor, action, and expected outcome.');
  }
  if (!hasAcceptanceCriteria) {
    issues.push('No local acceptance criteria attached yet.');
  }

  let verdict = 'Testable';
  if (!isConfirmed || vagueMatches.length > 0) {
    verdict = 'Needs Clarification';
  } else if (!hasAcceptanceCriteria) {
    verdict = 'Missing Criteria';
  }

  return {
    verdict,
    isReady: verdict === 'Testable',
    vagueMatches,
    hasAcceptanceCriteria,
    issues,
  };
}

export function buildAcceptanceCriteriaStarter(requirement) {
  const title = requirement?.title?.trim() || 'the requested capability';
  const evidence = requirement?.evidence?.trim();
  return {
    id: `AC_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    text: evidence
      ? `Given a user interacts with ${title} (per client quote "${evidence}"), when the primary workflow is completed, then the expected outcome succeeds without errors.`
      : `Given a user accesses ${title}, when the core action is triggered, then the system completes the action and provides clear confirmation.`,
    isLocalDraft: true,
  };
}

export function computeTraceabilityCoverage(
  requirements = [],
  acceptanceDrafts = {},
  testCases = {}
) {
  const list = Array.isArray(requirements) ? requirements : [];
  const rows = list.map((req) => {
    const criteria = Array.isArray(acceptanceDrafts[req.id]) ? acceptanceDrafts[req.id] : [];
    const tests = Array.isArray(testCases[req.id]) ? testCases[req.id] : [];
    const testability = checkRequirementTestability(req, criteria);

    return {
      requirement: req,
      criteria,
      tests,
      testability,
      isCovered: criteria.length > 0 && tests.length > 0,
      hasAnyCoverage: criteria.length > 0 || tests.length > 0,
    };
  });

  const fullyCoveredCount = rows.filter((r) => r.isCovered).length;
  const criteriaCoveredCount = rows.filter((r) => r.criteria.length > 0).length;
  const coveragePercent =
    list.length > 0 ? Math.round((fullyCoveredCount / list.length) * 100) : 0;

  return {
    rows,
    totalRequirements: list.length,
    fullyCoveredCount,
    criteriaCoveredCount,
    coveragePercent,
  };
}

export function formatDeveloperHandoffPack(
  analysis,
  { projectName = '', projectType = '', localDrafts = {}, readiness = null } = {}
) {
  if (!analysis) return '';

  const requirements = Array.isArray(analysis.requirements) ? analysis.requirements : [];
  const deliverables = Array.isArray(analysis.deliverables) ? analysis.deliverables : [];
  const questions = Array.isArray(analysis.clientQuestions) ? analysis.clientQuestions : [];
  const acceptanceDrafts = localDrafts?.acceptanceDrafts || {};
  const testCases = localDrafts?.testCases || {};
  const dependencies = localDrafts?.dependencies || [];
  const impactNotes = localDrafts?.impactNotes || {};

  const confirmed = requirements.filter((r) => r.status === 'CONFIRMED');
  const openScope = requirements.filter((r) => r.status !== 'CONFIRMED');

  const lines = [
    `# DEVELOPER HANDOFF PACK — ${projectName?.trim() || 'BriefReady Project'}`,
    `Project Type: ${projectType || 'Not specified'} | Readiness: ${readiness ? `${readiness.verdict} (${readiness.readinessScore}%)` : 'Not evaluated'}`,
    '',
    '## 1. Project Summary',
    analysis.summary?.trim() || 'No project summary.',
    '',
    `## 2. Confirmed Build Scope (${confirmed.length})`,
  ];

  if (confirmed.length === 0) {
    lines.push('- None confirmed yet.');
  } else {
    confirmed.forEach((req) => {
      lines.push(`- [${req.id}] ${req.title}`);
      if (req.evidence?.trim()) lines.push(`  Evidence: "${req.evidence.trim()}"`);
      const acs = acceptanceDrafts[req.id] || [];
      if (acs.length > 0) {
        lines.push('  Acceptance Criteria (Local Drafts):');
        acs.forEach((ac, i) => lines.push(`    ${i + 1}. ${ac.text}`));
      }
      const tcs = testCases[req.id] || [];
      if (tcs.length > 0) {
        lines.push('  Linked Test Cases (Local Drafts):');
        tcs.forEach((tc) => lines.push(`    - [${tc.status || 'PENDING'}] ${tc.title}`));
      }
    });
  }

  lines.push('');
  lines.push(`## 3. Open / Blocked Scope (${openScope.length})`);
  if (openScope.length === 0) {
    lines.push('- None.');
  } else {
    openScope.forEach((req) => {
      lines.push(`- [${req.id}] ${req.title} (${req.status}) — ${req.reason}`);
    });
  }

  if (dependencies.length > 0) {
    lines.push('');
    lines.push(`## 4. Draft Dependencies (${dependencies.length})`);
    dependencies.forEach((d) => {
      lines.push(
        `- ${d.fromRequirementId} ${d.relationType} ${d.toRequirementId}${d.note ? ` — ${d.note}` : ''} (Local draft)`
      );
    });
  }

  const filledImpacts = Object.entries(impactNotes).filter(([, v]) => v && v.trim());
  if (filledImpacts.length > 0) {
    lines.push('');
    lines.push('## 5. Delivery Impact Notes (Local Drafts)');
    filledImpacts.forEach(([k, v]) => {
      lines.push(`- ${k.toUpperCase()}: ${v.trim()}`);
    });
  }

  lines.push('');
  lines.push(`## 6. Pending Client Questions (${questions.length})`);
  if (questions.length === 0) {
    lines.push('- None.');
  } else {
    questions.forEach((q) => lines.push(`- [${q.id}] ${q.question}`));
  }

  lines.push('');
  lines.push(`## 7. Deliverables (${deliverables.length})`);
  if (deliverables.length === 0) {
    lines.push('- None.');
  } else {
    deliverables.forEach((d) =>
      lines.push(`- ${d.done ? '[x]' : '[ ]'} [${d.id}] ${d.title}`)
    );
  }

  return lines.join('\n').trim() + '\n';
}
