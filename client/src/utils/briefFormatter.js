/**
 * Format the current (possibly user-edited) BriefReady state into a clean,
 * structured text brief ready for copying into email, Docs, Notion, or tickets.
 *
 * Preserves the exact original client request and verbatim requirement evidence,
 * plus all requirement categories, clarification questions, and checklist states.
 */
export function formatBriefForCopy(brief) {
  if (!brief) {
    return '';
  }

  const lines = [];
  const requirements = Array.isArray(brief.requirements) ? brief.requirements : [];
  const questions = Array.isArray(brief.clientQuestions) ? brief.clientQuestions : [];
  const deliverables = Array.isArray(brief.deliverables) ? brief.deliverables : [];
  const assumptions = Array.isArray(brief.assumptions) ? brief.assumptions : [];
  const suggestedRequirements = Array.isArray(brief.suggestedRequirements)
    ? brief.suggestedRequirements
    : [];
  const doNotAssume = Array.isArray(brief.doNotAssume) ? brief.doNotAssume : [];
  const contradictions = Array.isArray(brief.contradictions) ? brief.contradictions : [];
  const developerRisks = Array.isArray(brief.developerRisks) ? brief.developerRisks : [];
  const acceptanceCriteria = Array.isArray(brief.acceptanceCriteria)
    ? brief.acceptanceCriteria
    : [];

  const confirmed = requirements.filter((r) => r.status === 'CONFIRMED');
  const unclear = requirements.filter((r) => r.status === 'UNCLEAR');
  const missing = requirements.filter((r) => r.status === 'MISSING');
  const completedCount = deliverables.filter((d) => d.done).length;
  const remainingCount = deliverables.length - completedCount;
  const completionPercent =
    deliverables.length > 0 ? Math.round((completedCount / deliverables.length) * 100) : 0;

  lines.push('# PROJECT BRIEF — BriefReady');
  lines.push('');

  lines.push('## Project Summary');
  lines.push(brief.summary?.trim() || 'No project summary provided.');
  lines.push('');

  lines.push('## Original Client Request (Read-Only Reference)');
  lines.push(brief.originalRequest?.trim() || 'No original request recorded.');
  lines.push('');

  lines.push(
    `## Requirement Breakdown (Total: ${requirements.length} | Confirmed: ${confirmed.length} | Unclear: ${unclear.length} | Missing: ${missing.length})`
  );
  lines.push('');

  const appendRequirementSection = (heading, items) => {
    lines.push(`### ${heading} (${items.length})`);
    if (items.length === 0) {
      lines.push('- None');
      lines.push('');
      return;
    }

    items.forEach((req) => {
      const title = req.title?.trim() || 'Untitled requirement';
      const evidence = req.evidence?.trim()
        ? `"${req.evidence.trim()}"`
        : 'No supporting evidence in the original client request.';
      const reason = req.reason?.trim() || 'No explanation provided.';

      lines.push(`- [${req.id}] ${title}`);
      lines.push(`  Status: ${req.status}${req.missingType ? ` (${req.missingType})` : ''}`);
      lines.push(`  Original Evidence: ${evidence}`);
      lines.push(`  Explanation: ${reason}`);
      if (req.whyItMatters?.trim()) {
        lines.push(`  Why It Matters: ${req.whyItMatters.trim()}`);
      }
    });
    lines.push('');
  };

  appendRequirementSection('Confirmed Requirements', confirmed);
  appendRequirementSection('Unclear Requirements', unclear);
  appendRequirementSection('Missing Requirements', missing);

  lines.push(`## Client Clarification Questions (${questions.length})`);
  if (questions.length === 0) {
    lines.push('- None');
  } else {
    questions.forEach((q) => {
      const questionText = q.question?.trim() || 'Untitled question';
      const related =
        Array.isArray(q.relatedRequirementIds) && q.relatedRequirementIds.length > 0
          ? ` (Related: ${q.relatedRequirementIds.join(', ')})`
          : '';
      lines.push(`- [${q.id}] ${questionText}${related}`);
    });
  }
  lines.push('');

  lines.push(
    `## Deliverables Checklist (${completedCount} completed, ${remainingCount} pending — ${completionPercent}%)`
  );
  if (deliverables.length === 0) {
    lines.push('- None');
  } else {
    deliverables.forEach((d) => {
      const marker = d.done ? '[x]' : '[ ]';
      const statusLabel = d.done ? 'Completed' : 'Pending';
      const title = d.title?.trim() || 'Untitled deliverable';
      lines.push(`- ${marker} [${d.id}] ${title} — ${statusLabel}`);
    });
  }

  if (suggestedRequirements.length > 0) {
    lines.push('');
    lines.push(`## AI Suggested Requirements — Not Client Confirmed (${suggestedRequirements.length})`);
    suggestedRequirements.forEach((s, idx) => {
      lines.push(`- [${s.id || `S${idx + 1}`}] ${s.title} (AI Suggestion${s.category ? ` · ${s.category}` : ''})`);
      if (s.rationale) {
        lines.push(`  Rationale: ${s.rationale}`);
      }
    });
  }

  if (contradictions.length > 0) {
    lines.push('');
    lines.push(`## Detected Contradictions (${contradictions.length})`);
    contradictions.forEach((c, idx) => {
      lines.push(`- [${c.id || `C${idx + 1}`}] ${c.title || 'Conflict'}: ${c.description || ''}`);
      if (Array.isArray(c.conflictingStatements) && c.conflictingStatements.length > 0) {
        lines.push(`  Conflicting Statements: ${c.conflictingStatements.map((s) => `"${s}"`).join(' vs ')}`);
      }
      if (c.clarificationQuestion) {
        lines.push(`  Clarification Question: ${c.clarificationQuestion}`);
      }
    });
  }

  if (doNotAssume.length > 0) {
    lines.push('');
    lines.push(`## Do Not Assume (${doNotAssume.length})`);
    doNotAssume.forEach((item) => lines.push(`- ${item}`));
  }

  if (developerRisks.length > 0) {
    lines.push('');
    lines.push(`## Developer Risks (${developerRisks.length})`);
    developerRisks.forEach((rk, idx) => {
      lines.push(`- [${rk.id || `RK${idx + 1}`}] ${rk.title} (${rk.severity || 'MEDIUM'}): ${rk.detail || ''}`);
    });
  }

  if (assumptions.length > 0) {
    lines.push('');
    lines.push(`## Identified Assumptions (${assumptions.length})`);
    assumptions.forEach((item) => lines.push(`- ${item}`));
  }

  if (acceptanceCriteria.length > 0) {
    lines.push('');
    lines.push(`## Acceptance Criteria (${acceptanceCriteria.length})`);
    acceptanceCriteria.forEach((item) => {
      const label = typeof item === 'string' ? item : item.criterion || JSON.stringify(item);
      lines.push(`- ${label}`);
    });
  }

  return lines.join('\n').trim() + '\n';
}

/**
 * Format a complete local Client Review draft summary for copying.
 * Explicitly labels all decisions as locally recorded drafts.
 */
export function formatReviewSummary(
  brief,
  { projectName = '', reviewDecisions = {}, reviewNotes = {}, overallReviewNote = '' } = {}
) {
  if (!brief) return '';

  const requirements = Array.isArray(brief.requirements) ? brief.requirements : [];
  const questions = Array.isArray(brief.clientQuestions) ? brief.clientQuestions : [];

  const allItems = [
    ...requirements.map((r) => ({ id: r.id, label: r.title, kind: r.status })),
    ...questions.map((q) => ({ id: q.id, label: q.question, kind: 'QUESTION' })),
  ];

  let acceptedCount = 0;
  let unresolvedCount = 0;
  let rejectedCount = 0;

  allItems.forEach((item) => {
    const decision = reviewDecisions[item.id] || 'UNRESOLVED';
    if (decision === 'ACCEPTED') acceptedCount += 1;
    else if (decision === 'REJECTED') rejectedCount += 1;
    else unresolvedCount += 1;
  });

  const lines = [
    `# CLIENT REVIEW SUMMARY — ${projectName?.trim() || 'BriefReady Project'}`,
    'Status: LOCAL REVIEW DRAFT ONLY (Not submitted to or signed off by client)',
    '',
    '## Project Summary',
    brief.summary?.trim() || 'No project summary provided.',
    '',
    `## Decision Summary (Accepted: ${acceptedCount} | Unresolved: ${unresolvedCount} | Rejected: ${rejectedCount})`,
    '',
    '### Requirements Review',
  ];

  if (requirements.length === 0) {
    lines.push('- None');
  } else {
    requirements.forEach((req) => {
      const decision = reviewDecisions[req.id] || 'UNRESOLVED';
      const note = reviewNotes[req.id]?.trim();
      lines.push(`- [${req.id}] ${req.title?.trim() || 'Untitled'} | Scope: ${req.status} | Local Decision: ${decision}`);
      if (note) lines.push(`  Note: ${note}`);
    });
  }

  lines.push('');
  lines.push('### Clarification Questions Review');
  if (questions.length === 0) {
    lines.push('- None');
  } else {
    questions.forEach((q) => {
      const decision = reviewDecisions[q.id] || 'UNRESOLVED';
      const note = reviewNotes[q.id]?.trim();
      lines.push(`- [${q.id}] ${q.question?.trim() || 'Untitled'} | Local Decision: ${decision}`);
      if (note) lines.push(`  Note: ${note}`);
    });
  }

  if (overallReviewNote?.trim()) {
    lines.push('');
    lines.push('## Overall Review Note (Local Draft)');
    lines.push(overallReviewNote.trim());
  }

  return lines.join('\n').trim() + '\n';
}

/**
 * Format a ready-to-send Client Clarification Pack containing open questions,
 * linked requirement context, and empty client response placeholders.
 */
export function formatClarificationPack(
  brief,
  { projectName = '', questionNotes = {} } = {}
) {
  if (!brief) return '';

  const requirements = Array.isArray(brief.requirements) ? brief.requirements : [];
  const questions = Array.isArray(brief.clientQuestions) ? brief.clientQuestions : [];
  const reqMap = new Map(requirements.map((r) => [r.id, r]));

  const lines = [
    `# CLIENT CLARIFICATION PACK — ${projectName?.trim() || 'BriefReady Project'}`,
    'Prepared with BriefReady · Please reply with answers to the items below so we can finalize your project scope.',
    '',
    '## Project Summary',
    brief.summary?.trim() || 'No project summary provided.',
    '',
    `## Clarification Questions (${questions.length})`,
  ];

  if (questions.length === 0) {
    lines.push('- No clarification questions pending.');
  } else {
    questions.forEach((q, idx) => {
      const related = Array.isArray(q.relatedRequirementIds) ? q.relatedRequirementIds : [];
      const relatedTitles = related
        .map((id) => {
          const req = reqMap.get(id);
          return req ? `${id} (${req.title} — ${req.status})` : id;
        })
        .join('; ');

      lines.push('');
      lines.push(`${idx + 1}. [${q.id}] ${q.question?.trim() || 'Untitled question'}`);
      if (relatedTitles) {
        lines.push(`   Context: ${relatedTitles}`);
      }
      if (q.whyItMatters || q.reason) {
        lines.push(`   Why it matters: ${q.whyItMatters || q.reason}`);
      }
      const localDraftNote = questionNotes[q.id]?.trim();
      if (localDraftNote) {
        lines.push(`   Call Note (Local Draft): ${localDraftNote}`);
      }
      lines.push('   Client Answer: [Pending reply]');
    });
  }

  return lines.join('\n').trim() + '\n';
}

/**
 * Copy text using the Clipboard API with a reliable textarea fallback.
 */
export async function copyTextToClipboard(text, { clipboard, doc } = {}) {
  const activeClipboard =
    clipboard !== undefined
      ? clipboard
      : typeof navigator !== 'undefined'
        ? navigator.clipboard
        : undefined;
  const activeDoc =
    doc !== undefined ? doc : typeof document !== 'undefined' ? document : undefined;

  let clipboardError = null;
  if (activeClipboard?.writeText) {
    try {
      await activeClipboard.writeText(text);
      return true;
    } catch (err) {
      clipboardError = err;
    }
  }

  if (activeDoc?.createElement && activeDoc?.body) {
    const textarea = activeDoc.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    activeDoc.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = activeDoc.execCommand('copy');
    activeDoc.body.removeChild(textarea);
    if (ok) return true;
  }

  throw new Error(
    clipboardError?.message
      ? `Clipboard copy failed (${clipboardError.message}). Please copy the brief manually from the Preview tab.`
      : 'Clipboard access is unavailable in this browser context. Please copy the brief manually from the Preview tab.'
  );
}
