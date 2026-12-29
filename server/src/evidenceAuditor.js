import {
  calculateEvidenceQuality,
  detectConflictingRequirements,
  detectDeterministicGaps,
  detectNearDuplicates,
  detectUnsupportedInferences,
  generateMappedQuestions,
  runQualityGate,
} from './validationQuality.js';

/**
 * Deterministic Evidence & Integrity Auditor.
 * Verifies every AI-returned quote against the exact original client request,
 * removes duplicate requirements, cleans dangling requirement ID references,
 * and enforces the rule that CONFIRMED requirements must have verifiable evidence.
 */

function normalizeWhitespace(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

export function verifyQuoteAgainstSource(originalRequest, evidenceQuote) {
  const source = typeof originalRequest === 'string' ? originalRequest : '';
  const quote = typeof evidenceQuote === 'string' ? evidenceQuote.trim() : '';

  if (!quote) {
    return {
      matched: false,
      matchType: 'NONE',
    };
  }

  if (source.toLowerCase().includes(quote.toLowerCase())) {
    return {
      matched: true,
      matchType: 'EXACT_SUBSTRING',
    };
  }

  const normSource = normalizeWhitespace(source);
  const normQuote = normalizeWhitespace(quote);
  if (normQuote.length >= 3 && normSource.includes(normQuote)) {
    return {
      matched: true,
      matchType: 'NORMALIZED_WHITESPACE',
    };
  }

  return {
    matched: false,
    matchType: 'UNMATCHED',
  };
}

function titleFingerprint(title) {
  return String(title || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const GENERIC_SECURITY_GAP = /\b(sensitive[-\s]+data|data access and authorization|access control and privacy|privacy and security|security permissions|authorization requirements)\b/i;
const SECURITY_CONTEXT = /\b(personal data|sensitive records|patient|medical|health records|financial records|bank details|payment data|credit card|customer records|employee records|user accounts?|login|authentication|authorization|permissions|roles|private profiles?|confidential|document uploads?|file uploads?|gdpr|compliance|personal information)\b/i;
const GENERIC_AUDIENCE_GAP = /\b(target users?|intended audience|primary audience)\b/i;
const TENTATIVE_LANGUAGE = /\b(maybe|may be required|may need|possibly|perhaps|might|not sure|unsure|undecided|tbd|optional|nice to have|eventually)\b/i;
const VAGUE_TIMING_LANGUAGE = /\b(asap|soon|shortly|as soon as possible)\b/i;
const VAGUE_QUALITY_LANGUAGE = /\b(modern|fast|simple|easy to use|user-friendly|clean|intuitive|scalable|seamless|secure|attractive)\b/i;
const INTERNAL_CLASSIFICATION_NOTE = /\s*\[(?:downgraded|moved to|reclassified)[^\]]*\]\s*/gi;

function hasInternalClassificationNote(value) {
  return /\s*\[(?:downgraded|moved to|reclassified)[^\]]*\]\s*/i.test(String(value || ''));
}

function stripInternalClassificationNotes(value) {
  return String(value || '').replace(INTERNAL_CLASSIFICATION_NOTE, ' ').replace(/\s+/g, ' ').trim();
}

function isExplicitEstimateRequest(originalRequest, requirement) {
  const source = String(originalRequest || '');
  const title = String(requirement?.title || '');
  const evidence = String(requirement?.evidence || '');
  const asksForEstimate = /\b(let me know|tell me|give me|provide|share|send me|prepare).{0,65}\b(cost|price|pricing|quote|estimate)\b/i.test(source);
  const asksForCompletionTime = /\b(how soon|how long|when can|finish|complete|delivery|timeline)\b/i.test(source);
  return /\b(cost|price|pricing|quote|estimate)\b/i.test(title)
    && asksForEstimate
    && asksForCompletionTime
    && verifyQuoteAgainstSource(source, evidence).matched
    && !TENTATIVE_LANGUAGE.test(evidence);
}

/**
 * Prevent generic AI-generated discovery questions from becoming mandatory project scope.
 * The original request is the source of truth; domain-sensitive controls are only raised
 * when the request actually contains a relevant data/access context.
 */
export function sanitizeMissingRequirement(requirement, originalRequest) {
  if (!requirement || requirement.status !== 'MISSING') return requirement;
  const source = String(originalRequest || '');
  if (GENERIC_SECURITY_GAP.test(requirement.title || '') && !SECURITY_CONTEXT.test(source)) {
    return null;
  }
  if (GENERIC_AUDIENCE_GAP.test(requirement.title || '') && /\b(portfolio|personal website|brochure site|landing page)\b/i.test(source)) {
    // For a portfolio/marketing site, audience definition can be useful discovery context,
    // but should not be promoted into a mandatory missing requirement or block the brief.
    return null;
  }
  if (GENERIC_AUDIENCE_GAP.test(requirement.title || '') && /\b(website|portfolio|landing page|brochure site)\b/i.test(source)) {
    return {
      ...requirement,
      missingType: 'OPTIONAL',
      priority: 'LATER',
      category: 'Discovery',
      reason: 'Identifying the primary audience can improve messaging, but the explicitly requested pages and features can be implemented without blocking on this decision.',
    };
  }
  return requirement;
}

function shouldDropIrrelevantSecurityQuestion(question, relatedRequirementIds, originalRequest) {
  const questionText = String(question?.question || '');
  return /\b(sensitive data|privacy or compliance rules|who should be allowed to view or edit)\b/i.test(questionText)
    && relatedRequirementIds.length === 0
    && !SECURITY_CONTEXT.test(String(originalRequest || ''));
}

/**
 * Audit and harden a normalized BriefReady response against originalRequest.
 * Never invents client quotes or silently accepts fabricated CONFIRMED claims.
 */
export function auditAnalysisIntegrity(analysis) {
  const warnings = Array.isArray(analysis._validationWarnings)
    ? [...analysis._validationWarnings]
    : [];
  const originalRequest = analysis.originalRequest || '';

  // 1. Normalize IDs first, then deduplicate requirements and remap references.
  const seenTitles = new Map();
  const idRemap = new Map();
  const usedIds = new Set();
  const uniqueRequirements = [];

  for (const req of analysis.requirements || []) {
    let stableId = String(req.id || '').trim();
    if (!stableId || usedIds.has(stableId)) {
      let next = 1;
      while (usedIds.has(`R${next}`)) next += 1;
      stableId = `R${next}`;
    }
    usedIds.add(stableId);
    idRemap.set(req.id, stableId);
    const normalizedReq = { ...req, id: stableId };
    const sanitizedReq = sanitizeMissingRequirement(normalizedReq, analysis.originalRequest || '');
    if (!sanitizedReq) {
      if (GENERIC_SECURITY_GAP.test(normalizedReq.title || '')) {
        warnings.push(`Removed generic security requirement ${stableId} because the original request contains no sensitive-data, account, payment, or access-control context.`);
      } else if (GENERIC_AUDIENCE_GAP.test(normalizedReq.title || '')) {
        warnings.push(`Removed generic audience requirement ${stableId} from mandatory scope; audience definition is optional discovery for this portfolio/marketing site.`);
      } else {
        warnings.push(`Removed unsupported generic requirement ${stableId} from mandatory scope.`);
      }
      continue;
    }
    const fp = titleFingerprint(sanitizedReq.title);
    if (fp && seenTitles.has(fp)) {
      const canonicalId = seenTitles.get(fp);
      idRemap.set(req.id, canonicalId);
      warnings.push(`Removed duplicate requirement ${stableId} ("${normalizedReq.title}") — merged with ${canonicalId}.`);
      continue;
    }
    if (fp) {
      seenTitles.set(fp, stableId);
    }
    uniqueRequirements.push(sanitizedReq);
  }

  // Deterministically add only materially relevant implementation gaps.
  const deterministicGaps = detectDeterministicGaps(originalRequest, uniqueRequirements);
  const assignedGapIds = new Set(uniqueRequirements.map((r) => r.id));
  for (const gap of deterministicGaps) {
    let next = 1;
    while (assignedGapIds.has(`R${next}`)) next += 1;
    const id = `R${next}`;
    assignedGapIds.add(id);
    uniqueRequirements.push({ ...gap, id });
  }

  const validReqIds = new Set(uniqueRequirements.map((r) => r.id));
  const isPortfolioMarketingRequest = /\b(portfolio|personal website|brochure site|landing page)\b/i.test(originalRequest);

  // 2. Verify quotes and apply CONFIRMED anti-hallucination guardrails
  let verifiedQuotes = 0;
  let unverifiedQuotes = 0;
  let missingEvidenceItems = 0;

  const auditedRequirements = uniqueRequirements.map((req) => {
    const updated = { ...req };
    const quoteCheck = verifyQuoteAgainstSource(originalRequest, updated.evidence);
    const unsupportedInferences = detectUnsupportedInferences(originalRequest, updated);

    updated.reason = stripInternalClassificationNotes(updated.reason);
    if (!updated.reason) {
      if (updated.status === 'MISSING') {
        updated.reason = 'The client request does not provide this implementation detail.';
      } else if (updated.status === 'UNCLEAR') {
        updated.reason = 'The client mentioned this topic but the exact behavior or decision is not specific enough.';
      } else {
        updated.reason = 'This requirement is supported by the original client request.';
      }
    }

    // A request for an estimate is itself explicit scope, even though the amount and target
    // delivery date still need clarification. Keep those unknown values as separate gaps.
    if (updated.status === 'UNCLEAR' && isExplicitEstimateRequest(originalRequest, updated)) {
      updated.status = 'CONFIRMED';
      updated.confidence = 'HIGH';
      updated.reason = 'The client explicitly requested a cost and completion-time estimate. The scope, budget constraints and schedule details needed to calculate it still require clarification.';
    }

    if (updated.status === 'CONFIRMED' && unsupportedInferences.length > 0) {
      updated.status = 'UNCLEAR';
      updated.confidence = 'LOW';
      updated.reason = `This item includes implementation details that the client did not specify (${unsupportedInferences.join(', ')}). Confirm those details before treating them as agreed scope.`;
      warnings.push(`Downgraded ${updated.id} from CONFIRMED to UNCLEAR because unsupported implementation details were present.`);
    }

    const phraseForClassification = `${updated.title} ${updated.evidence || ''}`;
    if (updated.status === 'CONFIRMED' && TENTATIVE_LANGUAGE.test(phraseForClassification)) {
      updated.status = 'UNCLEAR';
      updated.confidence = 'LOW';
      updated.reason = 'The client described this as possible or optional, so confirm whether it belongs in the agreed scope.';
      warnings.push(`Downgraded ${updated.id} from CONFIRMED to UNCLEAR because the client used tentative or optional wording.`);
    } else if (updated.status === 'CONFIRMED' && VAGUE_QUALITY_LANGUAGE.test(phraseForClassification)) {
      updated.status = 'UNCLEAR';
      updated.confidence = 'MEDIUM';
      updated.reason = 'The client explicitly requested this quality, but its measurable performance, design or usability criteria are not yet defined.';
      warnings.push(`Downgraded ${updated.id} from CONFIRMED to UNCLEAR because the requested quality needs more specific criteria.`);
    } else if (updated.status === 'UNCLEAR' && VAGUE_QUALITY_LANGUAGE.test(phraseForClassification)) {
      updated.reason = 'The client explicitly requested this quality, but its measurable performance, design or usability criteria are not yet defined.';
    } else if (updated.status === 'CONFIRMED'
      && /\b(timeline|deadline|delivery date|launch date|completion date)\b/i.test(updated.title)
      && VAGUE_TIMING_LANGUAGE.test(phraseForClassification)
      && !isExplicitEstimateRequest(originalRequest, updated)) {
      updated.status = 'UNCLEAR';
      updated.confidence = 'MEDIUM';
      updated.reason = 'The client expressed a timing preference, but did not specify a concrete date or measurable delivery window.';
      warnings.push(`Downgraded ${updated.id} from CONFIRMED to UNCLEAR because the timing phrase was not a concrete schedule.`);
    }

    if (updated.status === 'MISSING') {
      missingEvidenceItems += 1;
      if (updated.evidence && updated.evidence.trim()) {
        warnings.push(`Cleared evidence attached to MISSING requirement ${updated.id}; missing requirements do not carry client evidence.`);
        updated.evidence = '';
      }
      updated.verification = {
        status: 'NOT_APPLICABLE',
        matchType: 'NONE',
        note: 'Missing requirement has no client quote by definition.',
      };
    } else if (!updated.evidence || !updated.evidence.trim()) {
      missingEvidenceItems += 1;
      if (updated.status === 'CONFIRMED') {
        // Never allow a CONFIRMED requirement with zero supporting evidence
        updated.status = 'UNCLEAR';
        updated.confidence = 'LOW';
        updated.reason = `${updated.reason ? `${updated.reason} ` : ''}[Downgraded from CONFIRMED to UNCLEAR because no verbatim client evidence was provided.]`;
        warnings.push(`Downgraded ${updated.id} from CONFIRMED to UNCLEAR (no supporting quote).`);
      }
      updated.verification = {
        status: 'UNVERIFIED',
        matchType: 'NONE',
        note: 'No supporting evidence quote was supplied.',
      };
    } else if (quoteCheck.matched) {
      verifiedQuotes += 1;
      updated.verification = {
        status: 'VERIFIED',
        matchType: quoteCheck.matchType,
        note:
          quoteCheck.matchType === 'EXACT_SUBSTRING'
            ? 'Exact verbatim quote verified against originalRequest.'
            : 'Quote matched originalRequest after whitespace/quote normalization.',
      };
    } else {
      unverifiedQuotes += 1;
      updated.confidence = 'LOW';
      if (updated.status === 'CONFIRMED') {
        updated.status = 'UNCLEAR';
        updated.reason = `${updated.reason ? `${updated.reason} ` : ''}[Downgraded from CONFIRMED to UNCLEAR because quote could not be verified verbatim in the original request.]`;
        warnings.push(
          `Downgraded ${updated.id} from CONFIRMED to UNCLEAR (evidence quote did not match original request).`
        );
      } else {
        warnings.push(`Unverified evidence quote flagged on ${updated.id}.`);
      }
      updated.verification = {
        status: 'UNVERIFIED',
        matchType: 'UNMATCHED',
        note: 'Quote could not be matched verbatim against the original client request.',
      };
    }

    updated.evidenceQuality = calculateEvidenceQuality(originalRequest, updated);

    // Remap and filter requirement-level dependency references
    const cleanRefList = (list) => {
      if (!Array.isArray(list)) return undefined;
      const mapped = [];
      for (const rawId of list) {
        const target = idRemap.get(rawId) || rawId;
        if (target !== updated.id && validReqIds.has(target) && !mapped.includes(target)) {
          mapped.push(target);
        }
      }
      return mapped;
    };

    if (Array.isArray(updated.dependencies)) {
      updated.dependencies = cleanRefList(updated.dependencies);
    }
    if (Array.isArray(updated.blockedBy)) {
      updated.blockedBy = cleanRefList(updated.blockedBy);
    }
    if (Array.isArray(updated.blocks)) {
      updated.blocks = cleanRefList(updated.blocks);
    }

    return updated;
  });

  // 3. Clean dangling references & deduplicate suggestedRequirements / clientQuestions / contradictions
  const cleanIds = (list) =>
    Array.isArray(list)
      ? [...new Set(list.map((id) => idRemap.get(id) || id).filter((id) => validReqIds.has(id)))]
      : [];

  // Deduplicate suggestedRequirements against extracted requirements AND themselves
  const seenSuggestionTitles = new Set();
  const auditedSuggestions = [];
  for (const sug of analysis.suggestedRequirements || []) {
    const fp = titleFingerprint(sug.title);
    if (!fp) continue;
    if (seenTitles.has(fp)) {
      warnings.push(`Removed suggestion ${sug.id} ("${sug.title}") — already exists in extracted requirements.`);
      continue;
    }
    if (seenSuggestionTitles.has(fp)) {
      warnings.push(`Removed duplicate suggestion ${sug.id} ("${sug.title}").`);
      continue;
    }
    seenSuggestionTitles.add(fp);
    auditedSuggestions.push({
      ...sug,
      source: 'AI_SUGGESTION',
      relatedRequirementIds: cleanIds(sug.relatedRequirementIds),
    });
  }

  // Deduplicate clientQuestions by normalized question text
  const seenQuestions = new Set();
  const auditedQuestions = [];
  const emailProviderRequirement = auditedRequirements.find((requirement) =>
    requirement.status === 'MISSING' && /\b(email|contact form)\b/i.test(requirement.title)
      && /\b(provider|service|handler|delivery)\b/i.test(requirement.title)
  );
  const emailRecipientRequirement = auditedRequirements.find((requirement) =>
    requirement.status === 'MISSING' && /\b(recipient|destination)\b/i.test(requirement.title)
      && /\b(email|mailbox|address)\b/i.test(requirement.title)
  );
  for (const q of analysis.clientQuestions || []) {
    let questionText = stripInternalClassificationNotes(q.question);
    let whyItMatters = stripInternalClassificationNotes(q.whyItMatters || q.reason);
    // Never expose internal post-processing notes to a client. A deterministic question
    // will be generated below for the linked unresolved requirement.
    if (!questionText || hasInternalClassificationNote(q.question) || hasInternalClassificationNote(q.whyItMatters || q.reason)
      || /\b(downgraded to unclear|tentative or optional wording)\b/i.test(questionText)) {
      warnings.push(`Removed client question ${q.id} because it contained internal classification text.`);
      continue;
    }
    let relatedRequirementIds = cleanIds(q.relatedRequirementIds);
    if (isPortfolioMarketingRequest && /\b(primary audience|target users?|intended audience)\b/i.test(questionText)) {
      warnings.push(`Removed optional audience-discovery question ${q.id} from mandatory clarification workflow for a portfolio/marketing site.`);
      continue;
    }
    const linkedContactRequirement = auditedRequirements.some((requirement) =>
      relatedRequirementIds.includes(requirement.id)
        && /\b(contact form|contact page|email delivery|recipient email)\b/i.test(requirement.title)
    );
    const isContactEmailQuestion = (/\b(contact form|contact page|contact us)\b/i.test(questionText) || linkedContactRequirement)
      && /\b(email|mail|recipient|inbox|provider|service|formspree|resend|sendgrid)\b/i.test(questionText);
    if (isContactEmailQuestion && emailProviderRequirement && emailRecipientRequirement) {
      const asksProvider = /\b(provider|service|handler|formspree|resend|sendgrid|delivery method)\b/i.test(questionText);
      const asksRecipient = /\b(recipient|email address|which email|inbox|send submissions to)\b/i.test(questionText);
      if (asksProvider) {
        questionText = 'Which email delivery service or backend handler should be used for the contact form?';
        whyItMatters = 'This determines how the contact form securely delivers submitted messages.';
        relatedRequirementIds = [emailProviderRequirement.id];
      } else if (asksRecipient) {
        questionText = 'Which email address should receive messages submitted through the contact form?';
        whyItMatters = 'This identifies the destination inbox for contact form submissions.';
        relatedRequirementIds = [emailRecipientRequirement.id];
      }
    }
    if (shouldDropIrrelevantSecurityQuestion({ ...q, question: questionText }, relatedRequirementIds, originalRequest)) {
      warnings.push(`Removed generic privacy question ${q.id} because it was not supported by the client's project context.`);
      continue;
    }
    const linkedRequirements = auditedRequirements.filter((requirement) => relatedRequirementIds.includes(requirement.id));
    const isTimelineQuestionForFulfillment = linkedRequirements.some((requirement) => /timeline|delivery date|completion date/i.test(requirement.title))
      && /\b(pickup|delivery, pickup|both)\b/i.test(questionText);
    if (isTimelineQuestionForFulfillment) {
      warnings.push(`Removed client question ${q.id} because it confused a delivery timeline with order fulfilment options.`);
      continue;
    }

    // If a model links a date question to a combined cost/timeline item, attach it to the
    // deterministic missing timeline requirement instead.
    const timelineRequirement = auditedRequirements.find((requirement) =>
      requirement.status === 'MISSING' && /timeline|delivery date|completion date/i.test(requirement.title)
    );
    const isDateQuestion = /\b(delivery date|target date|milestone|when does the .* period begin)\b/i.test(questionText);
    const questionLinksEstimate = linkedRequirements.some((requirement) => /cost|price|estimate|quote/i.test(requirement.title));
    const finalRelatedIds = timelineRequirement && isDateQuestion && questionLinksEstimate
      ? [timelineRequirement.id]
      : relatedRequirementIds;

    const qfp = titleFingerprint(questionText);
    if (qfp && seenQuestions.has(qfp)) {
      warnings.push(`Removed duplicate client question ${q.id}.`);
      continue;
    }
    if (qfp) seenQuestions.add(qfp);
    auditedQuestions.push({
      ...q,
      question: questionText,
      ...(whyItMatters ? { whyItMatters } : {}),
      relatedRequirementIds: finalRelatedIds,
    });
  }

  // Every unresolved or missing requirement gets a deterministic, requirement-linked
  // clarification question. This is a fallback only; AI questions are retained first.
  const mappedFallbackQuestions = generateMappedQuestions(auditedRequirements);
  const questionTokens = (value) => new Set(
    String(value || '').toLowerCase().match(/[a-z0-9]{3,}/g)?.filter((word) =>
      !new Set(['the', 'and', 'for', 'you', 'your', 'does', 'what', 'which', 'that', 'with', 'from', 'should', 'could', 'would', 'please', 'this', 'when', 'where']).has(word)
    ) || []
  );
  const isDuplicateQuestion = (candidate) => auditedQuestions.some((existing) => {
    const a = questionTokens(candidate);
    const b = questionTokens(existing.question);
    if (!a.size || !b.size) return false;
    let intersection = 0;
    for (const token of a) if (b.has(token)) intersection += 1;
    return intersection / (a.size + b.size - intersection) >= 0.52;
  });
  for (const fallback of mappedFallbackQuestions) {
    const exactKey = titleFingerprint(fallback.question);
    const alreadyMapped = auditedQuestions.some((q) =>
      q.relatedRequirementIds?.some((id) => fallback.relatedRequirementIds.includes(id))
    );
    const isSpecificRecipientQuestion = /contact form recipient email address/i.test(
      auditedRequirements.find((requirement) => fallback.relatedRequirementIds.includes(requirement.id))?.title || ''
    );
    if (seenQuestions.has(exactKey) || isDuplicateQuestion(fallback.question)) continue;
    if (alreadyMapped && !isSpecificRecipientQuestion) continue;
    seenQuestions.add(exactKey);
    auditedQuestions.push({
      ...fallback,
      id: `Q${auditedQuestions.length + 1}`,
    });
  }

  // Verify contradiction statements verbatim; drop fabricated contradictions with 0 matched quotes
  const auditedContradictions = [];
  for (const c of analysis.contradictions || []) {
    const rawStatements = Array.isArray(c.conflictingStatements) ? c.conflictingStatements : [];
    const verifiedStatements = rawStatements.map((s) => ({
      text: s,
      verified: verifyQuoteAgainstSource(originalRequest, s).matched,
    }));
    const verifiedCount = verifiedStatements.filter((v) => v.verified).length;

    if (rawStatements.length > 0 && verifiedCount === 0) {
      warnings.push(
        `Dropped unverified contradiction ${c.id} ("${c.title}") because none of its conflicting statements matched the original request.`
      );
      continue;
    }

    let verificationStatus = 'UNVERIFIED';
    if (verifiedCount >= 2 && verifiedCount === verifiedStatements.length) {
      verificationStatus = 'VERIFIED';
    } else if (verifiedCount >= 1) {
      verificationStatus = 'PARTIAL';
      warnings.push(`Contradiction ${c.id} has partial verbatim quote match (${verifiedCount}/${verifiedStatements.length}).`);
    }

    auditedContradictions.push({
      ...c,
      relatedRequirementIds: cleanIds(c.relatedRequirementIds),
      conflictingStatements: rawStatements,
      verificationStatus,
      verifiedStatements,
    });
  }

  const auditedRisks = (analysis.developerRisks || []).map((rk) => ({
    ...rk,
    relatedRequirementIds: cleanIds(rk.relatedRequirementIds),
  }));

  const auditedDependencies = (analysis.dependencies || [])
    .map((d) => ({
      ...d,
      fromRequirementId: idRemap.get(d.fromRequirementId) || d.fromRequirementId,
      toRequirementId: idRemap.get(d.toRequirementId) || d.toRequirementId,
    }))
    .filter(
      (d) =>
        d.fromRequirementId !== d.toRequirementId &&
        validReqIds.has(d.fromRequirementId) &&
        validReqIds.has(d.toRequirementId)
    );

  // Deduplicate global dependency edges
  const seenEdges = new Set();
  const dedupedDeps = [];
  for (const dep of auditedDependencies) {
    const edgeKey = `${dep.fromRequirementId}|${dep.relationType}|${dep.toRequirementId}`;
    if (!seenEdges.has(edgeKey)) {
      seenEdges.add(edgeKey);
      dedupedDeps.push(dep);
    }
  }

  const { _validationWarnings, ...cleanAnalysis } = analysis;

  const finalAnalysis = {
    ...cleanAnalysis,
    requirements: auditedRequirements,
    suggestedRequirements: auditedSuggestions,
    clientQuestions: auditedQuestions,
    contradictions: auditedContradictions,
    developerRisks: auditedRisks,
    dependencies: dedupedDeps,
  };

  const duplicatePairs = detectNearDuplicates(auditedRequirements);
  const exactDuplicatePairs = duplicatePairs.filter((pair) => pair.type === 'EXACT');
  const nearDuplicatePairs = duplicatePairs.filter((pair) => pair.type === 'NEAR');
  for (const pair of nearDuplicatePairs) {
    warnings.push(`Near-duplicate requirements need review: ${pair.ids.join(' and ')}.`);
  }
  for (const pair of exactDuplicatePairs) {
    warnings.push(`Exact duplicate requirement pair detected: ${pair.ids.join(' and ')}.`);
  }
  for (const conflict of detectConflictingRequirements(auditedRequirements, originalRequest)) {
    warnings.push(conflict.message);
  }

  const qualityGate = runQualityGate(originalRequest, finalAnalysis);
  if (qualityGate.warnings.length) warnings.push(...qualityGate.warnings);

  return {
    analysis: finalAnalysis,
    evidenceAudit: {
      totalRequirements: auditedRequirements.length,
      verifiedQuotes,
      unverifiedQuotes,
      missingEvidenceItems,
      suggestedCount: auditedSuggestions.length,
      verifiedContradictions: auditedContradictions.filter((c) => c.verificationStatus === 'VERIFIED').length,
      qualityGate,
    },
    warnings,
  };
}
