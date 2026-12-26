/**
 * Pure, deterministic Scope Intelligence helpers.
 * All outputs derive strictly from real session data; heuristic suggestions are
 * explicitly flagged as client-side checks (never AI output).
 */

export function computeScopeRadar(baseline, current) {
  if (!current) {
    return {
      hasBaseline: false,
      totalChanges: 0,
      summaryChanged: false,
      requirementChanges: [],
      questionChanges: [],
      deliverableChanges: [],
    };
  }

  if (!baseline) {
    return {
      hasBaseline: false,
      totalChanges: 0,
      summaryChanged: false,
      requirementChanges: [],
      questionChanges: [],
      deliverableChanges: [],
    };
  }

  const summaryChanged = (baseline.summary || '') !== (current.summary || '');

  const baseReqs = new Map((baseline.requirements || []).map((r) => [r.id, r]));
  const requirementChanges = [];
  for (const req of current.requirements || []) {
    const orig = baseReqs.get(req.id);
    if (!orig) continue;
    const fields = [];
    if ((orig.title || '') !== (req.title || '')) fields.push('title');
    if ((orig.reason || '') !== (req.reason || '')) fields.push('explanation');
    if (fields.length > 0) {
      requirementChanges.push({
        id: req.id,
        title: req.title,
        fields,
        previous: {
          title: orig.title || '',
          reason: orig.reason || '',
        },
        current: {
          title: req.title || '',
          reason: req.reason || '',
        },
      });
    }
  }

  const baseQs = new Map((baseline.clientQuestions || []).map((q) => [q.id, q]));
  const questionChanges = [];
  for (const q of current.clientQuestions || []) {
    const orig = baseQs.get(q.id);
    if (orig && (orig.question || '') !== (q.question || '')) {
      questionChanges.push({
        id: q.id,
        question: q.question,
        previous: orig.question || '',
        current: q.question || '',
      });
    }
  }

  const baseDelivs = new Map((baseline.deliverables || []).map((d) => [d.id, d]));
  const deliverableChanges = [];
  for (const d of current.deliverables || []) {
    const orig = baseDelivs.get(d.id);
    if (!orig) continue;
    const changes = [];
    if ((orig.title || '') !== (d.title || '')) changes.push('title');
    if (Boolean(orig.done) !== Boolean(d.done)) {
      changes.push(d.done ? 'marked completed' : 'marked pending');
    }
    if (changes.length > 0) {
      deliverableChanges.push({
        id: d.id,
        title: d.title,
        changes,
        previous: {
          title: orig.title || '',
          done: Boolean(orig.done),
        },
        current: {
          title: d.title || '',
          done: Boolean(d.done),
        },
      });
    }
  }

  const totalChanges =
    (summaryChanged ? 1 : 0) +
    requirementChanges.length +
    questionChanges.length +
    deliverableChanges.length;

  return {
    hasBaseline: true,
    totalChanges,
    summaryChanged,
    previousSummary: baseline.summary || '',
    currentSummary: current.summary || '',
    requirementChanges,
    questionChanges,
    deliverableChanges,
  };
}

export function detectDependencyConflicts(requirements = [], draftDependencies = []) {
  const reqMap = new Map((requirements || []).map((r) => [r.id, r]));
  const edges = [];

  for (const req of requirements || []) {
    for (const target of req.dependencies || []) {
      edges.push({ from: req.id, to: target, type: 'DEPENDS_ON', source: 'backend' });
    }
    for (const target of req.blockedBy || []) {
      edges.push({ from: req.id, to: target, type: 'BLOCKED_BY', source: 'backend' });
    }
    for (const target of req.blocks || []) {
      edges.push({ from: target, to: req.id, type: 'BLOCKED_BY', source: 'backend' });
    }
  }

  for (const dep of draftDependencies || []) {
    if (!dep?.fromRequirementId || !dep?.toRequirementId) continue;
    if (dep.relationType === 'BLOCKS') {
      edges.push({
        from: dep.toRequirementId,
        to: dep.fromRequirementId,
        type: 'BLOCKED_BY',
        source: 'local-draft',
      });
    } else {
      edges.push({
        from: dep.fromRequirementId,
        to: dep.toRequirementId,
        type: dep.relationType || 'DEPENDS_ON',
        source: 'local-draft',
      });
    }
  }

  const conflicts = [];
  const seenPairs = new Set();

  for (const edge of edges) {
    const pairKey = `${edge.from}->${edge.to}`;
    const reverseKey = `${edge.to}->${edge.from}`;

    if (seenPairs.has(reverseKey)) {
      conflicts.push({
        id: `cycle-${pairKey}`,
        severity: 'high',
        kind: 'Circular Dependency',
        message: `Circular dependency detected between ${edge.from} and ${edge.to}.`,
        requirementIds: [edge.from, edge.to],
      });
    }
    seenPairs.add(pairKey);

    const fromReq = reqMap.get(edge.from);
    const toReq = reqMap.get(edge.to);
    if (fromReq && toReq && fromReq.status === 'CONFIRMED' && toReq.status === 'MISSING') {
      conflicts.push({
        id: `scope-${pairKey}`,
        severity: 'medium',
        kind: 'Confirmed Scope Depends on Missing Item',
        message: `${edge.from} (${fromReq.title}) is CONFIRMED but depends on ${edge.to} (${toReq.title}) which is MISSING.`,
        requirementIds: [edge.from, edge.to],
      });
    }
  }

  return conflicts;
}

export function evaluateReadinessGate(analysis, localDrafts = {}) {
  const requirements = Array.isArray(analysis?.requirements) ? analysis.requirements : [];
  const deliverables = Array.isArray(analysis?.deliverables) ? analysis.deliverables : [];
  const decisionLedger = localDrafts?.decisionLedger || {};
  const draftDeps = localDrafts?.dependencies || [];

  const confirmedCount = requirements.filter((r) => r.status === 'CONFIRMED').length;
  const unclearCount = requirements.filter((r) => r.status === 'UNCLEAR').length;
  const missingCount = requirements.filter((r) => r.status === 'MISSING').length;
  const missingWithoutDecision = requirements.filter(
    (r) => r.status === 'MISSING' && !decisionLedger[r.id]?.decision
  ).length;
  const unclearWithoutDecision = requirements.filter(
    (r) => r.status === 'UNCLEAR' && !decisionLedger[r.id]?.decision
  ).length;
  const unresolvedWithoutDecision = missingWithoutDecision + unclearWithoutDecision;
  const conflicts = detectDependencyConflicts(requirements, draftDeps);

  const checks = [
    {
      id: 'gate-summary',
      label: 'Project summary populated',
      passed: Boolean(analysis?.summary?.trim()),
      detail: analysis?.summary?.trim()
        ? 'Summary is present.'
        : 'Add a project summary in Project Brief.',
      route: 'brief',
    },
    {
      id: 'gate-confirmed',
      label: 'At least one confirmed requirement',
      passed: confirmedCount > 0,
      detail: `${confirmedCount} confirmed out of ${requirements.length} total.`,
      route: 'requirements',
    },
    {
      id: 'gate-missing',
      label: 'Missing scope items addressed',
      passed: missingWithoutDecision === 0,
      detail:
        missingCount === 0
          ? 'No missing requirements.'
          : `${missingCount} missing item(s); ${missingWithoutDecision} without local decision.`,
      route: 'decisions',
    },
    {
      id: 'gate-unclear',
      label: 'Unclear items clarified or logged',
      passed: unclearWithoutDecision === 0,
      detail:
        unclearCount === 0
          ? 'No unclear requirements.'
          : `${unclearCount} unclear item(s); ${unclearWithoutDecision} pending decision.`,
      route: 'questions',
    },
    {
      id: 'gate-deliverables',
      label: 'Deliverables defined',
      passed: deliverables.length > 0,
      detail:
        deliverables.length > 0
          ? `${deliverables.length} deliverable(s) listed.`
          : 'No deliverables returned.',
      route: 'brief',
    },
    {
      id: 'gate-conflicts',
      label: 'No dependency conflicts or cycles',
      passed: conflicts.length === 0,
      detail:
        conflicts.length === 0
          ? 'No dependency conflicts detected.'
          : `${conflicts.length} conflict(s) flagged in Dependencies & Impact.`,
      route: 'dependencies',
    },
  ];

  const passedCount = checks.filter((c) => c.passed).length;
  const readinessScore = Math.round((passedCount / checks.length) * 100);

  let verdict = 'READY';
  if (confirmedCount === 0 || missingCount > 0 && unresolvedWithoutDecision > 0) {
    verdict = 'BLOCKED';
  } else if (passedCount < checks.length) {
    verdict = 'NEEDS_CLARIFICATION';
  }

  return {
    verdict,
    readinessScore,
    passedCount,
    totalChecks: checks.length,
    checks,
    conflicts,
  };
}

export function generateGapAndRiskSuggestions(analysis, localDrafts = {}) {
  if (!analysis) return [];
  const requirements = Array.isArray(analysis.requirements) ? analysis.requirements : [];
  const questions = Array.isArray(analysis.clientQuestions) ? analysis.clientQuestions : [];
  const deliverables = Array.isArray(analysis.deliverables) ? analysis.deliverables : [];
  const ledger = localDrafts?.decisionLedger || {};

  const suggestions = [];

  const missingUnlinked = requirements.filter(
    (r) =>
      r.status === 'MISSING' &&
      !questions.some(
        (q) => Array.isArray(q.relatedRequirementIds) && q.relatedRequirementIds.includes(r.id)
      )
  );
  if (missingUnlinked.length > 0) {
    suggestions.push({
      id: 'risk-unlinked-missing',
      severity: 'high',
      title: `${missingUnlinked.length} Missing requirement(s) have no linked client question`,
      detail: `Items ${missingUnlinked.map((r) => r.id).join(', ')} are marked MISSING without a corresponding clarification question.`,
      recommendedRoute: 'questions',
      actionLabel: 'Review Questions',
    });
  }

  const unaddressedUnclear = requirements.filter(
    (r) => r.status === 'UNCLEAR' && !ledger[r.id]?.decision
  );
  if (unaddressedUnclear.length > 0) {
    suggestions.push({
      id: 'risk-unclear-scope',
      severity: 'medium',
      title: `${unaddressedUnclear.length} Unclear requirement(s) lack a logged decision`,
      detail: `Confirm ${unaddressedUnclear.map((r) => r.id).join(', ')} with the client or log a Phase 2 deferral in the Decision Ledger.`,
      recommendedRoute: 'decisions',
      actionLabel: 'Open Decision Ledger',
    });
  }

  const textCorpus = [
    analysis.originalRequest || '',
    ...requirements.map((r) => `${r.title} ${r.reason}`),
  ]
    .join(' ')
    .toLowerCase();

  if (
    (textCorpus.includes('payment') || textCorpus.includes('checkout')) &&
    requirements.some((r) => r.status !== 'CONFIRMED' && r.title.toLowerCase().includes('payment'))
  ) {
    suggestions.push({
      id: 'risk-payment-compliance',
      severity: 'medium',
      title: 'Payment scope requires gateway & fee confirmation',
      detail:
        'Payment integration is not yet confirmed. Clarify provider (Razorpay/Stripe), refund rules, and merchant onboarding timeline before estimating.',
      recommendedRoute: 'questions',
      actionLabel: 'Clarify Payment Scope',
    });
  }

  if (deliverables.length === 0) {
    suggestions.push({
      id: 'risk-no-deliverables',
      severity: 'low',
      title: 'No deliverables defined in current brief',
      detail: 'Confirm concrete project deliverables before client review or developer handoff.',
      recommendedRoute: 'brief',
      actionLabel: 'Open Brief Builder',
    });
  }

  return suggestions;
}
