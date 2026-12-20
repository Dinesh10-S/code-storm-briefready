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

  const confirmed = requirements.filter((r) => r.status === 'CONFIRMED');
  const unclear = requirements.filter((r) => r.status === 'UNCLEAR');
  const missing = requirements.filter((r) => r.status === 'MISSING');
  const completedCount = deliverables.filter((d) => d.done).length;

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
      lines.push(`  Status: ${req.status}`);
      lines.push(`  Original Evidence: ${evidence}`);
      lines.push(`  Explanation: ${reason}`);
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

  lines.push(`## Deliverables Checklist (${completedCount}/${deliverables.length} completed)`);
  if (deliverables.length === 0) {
    lines.push('- None');
  } else {
    deliverables.forEach((d) => {
      const marker = d.done ? '[x]' : '[ ]';
      const title = d.title?.trim() || 'Untitled deliverable';
      lines.push(`- ${marker} [${d.id}] ${title}`);
    });
  }

  return lines.join('\n').trim() + '\n';
}

/**
 * Copy text using the Clipboard API with a reliable textarea fallback.
 */
export async function copyTextToClipboard(text) {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return true;
  }

  if (typeof document !== 'undefined') {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    if (ok) return true;
  }

  throw new Error('Clipboard access is unavailable in this browser context.');
}
