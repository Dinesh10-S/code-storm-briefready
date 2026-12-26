export const WORKFLOW_STAGES = [
  {
    id: 'discover',
    step: 1,
    label: 'Discover',
    shortDesc: 'Paste request & run AI analysis',
    route: 'new-analysis',
  },
  {
    id: 'audit',
    step: 2,
    label: 'Audit & Clarify',
    shortDesc: 'Verify evidence & client questions',
    route: 'evidence',
  },
  {
    id: 'scope',
    step: 3,
    label: 'Resolve Scope',
    shortDesc: 'Dependencies, decisions & readiness',
    route: 'scope-intelligence',
  },
  {
    id: 'brief',
    step: 4,
    label: 'Prepare Brief',
    shortDesc: 'Edit summary, deliverables & review',
    route: 'brief',
  },
  {
    id: 'handoff',
    step: 5,
    label: 'Handoff & Export',
    shortDesc: 'Testability, dev pack, PDF & DOCX',
    route: 'export',
  },
];

const ROUTE_TO_STAGE = {
  landing: 'discover',
  overview: 'discover',
  projects: 'discover',
  'new-analysis': 'discover',
  requirements: 'audit',
  evidence: 'audit',
  questions: 'audit',
  dependencies: 'scope',
  decisions: 'scope',
  'scope-intelligence': 'scope',
  brief: 'brief',
  versions: 'brief',
  review: 'brief',
  'developer-readiness': 'handoff',
  export: 'handoff',
  settings: 'discover',
};

export function getStageForRoute(routeId) {
  return ROUTE_TO_STAGE[routeId] || 'discover';
}

/**
 * Compute deterministic stage completion states and Next Best Action from real session data.
 */
export function computeWorkflowProgress({
  analysis,
  activeProjectId,
  versionsCount = 0,
  localDrafts = {},
}) {
  const hasAnalysis = Boolean(analysis);
  const requirements = Array.isArray(analysis?.requirements) ? analysis.requirements : [];
  const questions = Array.isArray(analysis?.clientQuestions) ? analysis.clientQuestions : [];
  const deliverables = Array.isArray(analysis?.deliverables) ? analysis.deliverables : [];

  const confirmedCount = requirements.filter((r) => r.status === 'CONFIRMED').length;
  const unclearCount = requirements.filter((r) => r.status === 'UNCLEAR').length;
  const missingCount = requirements.filter((r) => r.status === 'MISSING').length;
  const openCount = unclearCount + missingCount;
  const deliverablesDone = deliverables.filter((d) => d.done).length;

  const decisionLedger = localDrafts?.decisionLedger || {};
  const resolvedLocallyCount = requirements.filter(
    (r) => r.status !== 'CONFIRMED' && Boolean(decisionLedger[r.id]?.decision)
  ).length;

  const completedStages = {
    discover: hasAnalysis,
    audit:
      hasAnalysis &&
      requirements.length > 0 &&
      (openCount === 0 || questions.length > 0),
    scope:
      hasAnalysis &&
      (openCount === 0 || resolvedLocallyCount >= openCount),
    brief:
      hasAnalysis &&
      (openCount === 0 || resolvedLocallyCount >= openCount) &&
      Boolean(analysis?.summary?.trim()) &&
      (Boolean(activeProjectId) || versionsCount > 0 || deliverablesDone > 0),
    handoff:
      hasAnalysis &&
      (openCount === 0 || resolvedLocallyCount >= openCount) &&
      confirmedCount > 0 &&
      (deliverables.length === 0 || deliverablesDone > 0),
  };

  let nextBestAction;
  if (!hasAnalysis) {
    nextBestAction = {
      id: 'start-analysis',
      title: 'Analyze a client project request',
      description:
        'Paste an email, transcript, or sample request in New Analysis to extract evidence-grounded requirements.',
      ctaLabel: 'Start New Analysis',
      route: 'new-analysis',
      tone: 'indigo',
    };
  } else if (missingCount > 0 && questions.length > 0 && resolvedLocallyCount < openCount) {
    nextBestAction = {
      id: 'clarify-missing',
      title: `Resolve ${missingCount} missing & ${unclearCount} unclear requirement${openCount === 1 ? '' : 's'}`,
      description:
        'Inspect missing evidence in Evidence Audit or send the Client Clarification Pack to gather client answers.',
      ctaLabel: 'Open Clarification Pack',
      route: 'questions',
      tone: 'amber',
    };
  } else if (unclearCount > 0 && resolvedLocallyCount < unclearCount) {
    nextBestAction = {
      id: 'review-decisions',
      title: `Log decisions for ${unclearCount - resolvedLocallyCount} unclear item(s)`,
      description:
        'Use the Decision Ledger or Scope Readiness Gate to document scope decisions without altering AI classifications.',
      ctaLabel: 'Open Decision Ledger',
      route: 'decisions',
      tone: 'amber',
    };
  } else if (!activeProjectId && versionsCount === 0) {
    nextBestAction = {
      id: 'save-project',
      title: 'Save your brief locally before handoff',
      description:
        'Save this session in Projects or create a Version History snapshot so your edits and checklist progress stay backed up on this device.',
      ctaLabel: 'Save in Projects',
      route: 'projects',
      tone: 'indigo',
    };
  } else {
    nextBestAction = {
      id: 'handoff-export',
      title: 'Prepare Developer Handoff & Export',
      description:
        'Check requirement testability, generate acceptance criteria drafts, or export your brief as PDF or DOCX.',
      ctaLabel: 'Go to Developer Readiness',
      route: 'developer-readiness',
      tone: 'confirmed',
    };
  }

  return {
    completedStages,
    nextBestAction,
    metrics: {
      total: requirements.length,
      confirmedCount,
      unclearCount,
      missingCount,
      openCount,
      resolvedLocallyCount,
      deliverablesDone,
      deliverablesTotal: deliverables.length,
    },
  };
}
