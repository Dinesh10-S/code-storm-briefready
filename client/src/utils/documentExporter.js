import { jsPDF } from 'jspdf';
import { Document, HeadingLevel, ImageRun, Packer, Paragraph, TextRun } from 'docx';
import { CODE_STORM_LOCKUP_JPEG } from '../assets/brandExportAssets.js';


function getBrandLockupBytes() {
  const encoded = CODE_STORM_LOCKUP_JPEG.split(',')[1];
  if (!encoded || typeof atob !== 'function') {
    throw new Error('CODE STORM export branding could not be loaded.');
  }
  const binary = atob(encoded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function sanitizeAsciiForPdf(text) {
  // jsPDF standard Helvetica font uses WinAnsi encoding; normalize smart quotes/dashes cleanly
  return String(text ?? '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/[^\x09\x0A\x0D\x20-\xFF]/g, ' ');
}

export function slugifyFilename(name) {
  const cleaned = String(name || 'briefready-project-brief')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'briefready-project-brief';
}

export function buildBriefDocumentData(
  analysis,
  { projectName = '', projectType = '', localDrafts = null, includeLocalAppendix = false } = {}
) {
  if (!analysis || typeof analysis !== 'object') {
    throw new Error('Cannot export document without an active project brief.');
  }

  const requirements = Array.isArray(analysis.requirements) ? analysis.requirements : [];
  const questions = Array.isArray(analysis.clientQuestions) ? analysis.clientQuestions : [];
  const deliverables = Array.isArray(analysis.deliverables) ? analysis.deliverables : [];
  const assumptions = Array.isArray(analysis.assumptions) ? analysis.assumptions : [];
  const suggestedRequirements = Array.isArray(analysis.suggestedRequirements)
    ? analysis.suggestedRequirements
    : [];
  const doNotAssume = Array.isArray(analysis.doNotAssume) ? analysis.doNotAssume : [];
  const contradictions = Array.isArray(analysis.contradictions) ? analysis.contradictions : [];
  const developerRisks = Array.isArray(analysis.developerRisks) ? analysis.developerRisks : [];
  const acceptanceCriteria = Array.isArray(analysis.acceptanceCriteria)
    ? analysis.acceptanceCriteria
    : [];

  const confirmed = requirements.filter((r) => r.status === 'CONFIRMED');
  const unclear = requirements.filter((r) => r.status === 'UNCLEAR');
  const missing = requirements.filter((r) => r.status === 'MISSING');
  const completedCount = deliverables.filter((d) => d.done).length;
  const remainingCount = deliverables.length - completedCount;

  const title =
    typeof projectName === 'string' && projectName.trim()
      ? projectName.trim()
      : 'BriefReady Project Brief';

  const localAcceptanceDrafts = [];
  if (includeLocalAppendix && localDrafts?.acceptanceDrafts) {
    Object.entries(localDrafts.acceptanceDrafts).forEach(([reqId, list]) => {
      if (Array.isArray(list)) {
        list.forEach((ac) => {
          if (ac?.text?.trim()) {
            localAcceptanceDrafts.push(`[${reqId}] ${ac.text.trim()}`);
          }
        });
      }
    });
  }

  const localDecisions = [];
  if (includeLocalAppendix && localDrafts?.decisionLedger) {
    Object.entries(localDrafts.decisionLedger).forEach(([reqId, entry]) => {
      if (entry?.decision) {
        localDecisions.push(
          `[${reqId}] ${entry.decision.replace(/_/g, ' ')}${entry.rationale ? ` - ${entry.rationale}` : ''}`
        );
      }
    });
  }

  return {
    title,
    projectType: typeof projectType === 'string' ? projectType.trim() : '',
    exportedAt: new Date().toISOString(),
    originalRequest: analysis.originalRequest?.trim() || 'No original client request recorded.',
    summary: analysis.summary?.trim() || 'No project summary provided.',
    confirmed,
    unclear,
    missing,
    questions,
    deliverables,
    completedCount,
    remainingCount,
    assumptions,
    suggestedRequirements,
    doNotAssume,
    contradictions,
    developerRisks,
    acceptanceCriteria,
    localAcceptanceDrafts,
    localDecisions,
  };
}

/**
 * Generate a real, multi-page PDF document from the current edited brief.
 */
export function generatePdfBytes(analysis, options = {}) {
  const data = buildBriefDocumentData(analysis, options);
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 48;
  const maxWidth = pageWidth - margin * 2;
  let y = 96;

  const ensureSpace = (needed = 24) => {
    if (y + needed > pageHeight - margin) {
      doc.addPage();
      y = margin;
    }
  };

  const writeWrapped = (text, { fontSize = 10, bold = false, italic = false, color = [17, 24, 39], indent = 0, lineHeight = 14 } = {}) => {
    const clean = sanitizeAsciiForPdf(text);
    doc.setFont('helvetica', bold ? 'bold' : italic ? 'italic' : 'normal');
    doc.setFontSize(fontSize);
    doc.setTextColor(...color);
    const lines = doc.splitTextToSize(clean, maxWidth - indent);
    for (const line of lines) {
      ensureSpace(lineHeight);
      doc.text(line, margin + indent, y);
      y += lineHeight;
    }
  };

  const writeSectionTitle = (heading) => {
    y += 8;
    ensureSpace(28);
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, y - 6, pageWidth - margin, y - 6);
    writeWrapped(heading, { fontSize: 13, bold: true, color: [79, 70, 229], lineHeight: 18 });
    y += 2;
  };

  // Team brand lockup: supplied CODE STORM wordmark + visual emblem.
  doc.addImage(CODE_STORM_LOCKUP_JPEG, 'JPEG', margin, 18, 176, 61, undefined, 'FAST');
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, 87, pageWidth - margin, 87);

  // Title Block
  writeWrapped(data.title, { fontSize: 18, bold: true, color: [17, 24, 39], lineHeight: 24 });
  const subtitleParts = ['BriefReady 2.0'];
  if (data.projectType) subtitleParts.push(data.projectType);
  subtitleParts.push(`Generated ${data.exportedAt.slice(0, 10)}`);
  writeWrapped(subtitleParts.join(' | '), {
    fontSize: 9.5,
    color: [100, 116, 139],
    lineHeight: 14,
  });

  // 2. Original Client Request
  writeSectionTitle('1. Original Client Request (Read-Only Reference)');
  writeWrapped(data.originalRequest, { fontSize: 10, color: [51, 65, 85] });

  // 3. Project Summary
  writeSectionTitle('2. Project Summary');
  writeWrapped(data.summary, { fontSize: 10.5, color: [17, 24, 39] });

  const renderRequirementGroup = (heading, items) => {
    writeSectionTitle(`${heading} (${items.length})`);
    if (items.length === 0) {
      writeWrapped('None identified.', { fontSize: 10, italic: true, color: [100, 116, 139] });
      return;
    }
    for (const req of items) {
      ensureSpace(44);
      writeWrapped(`[${req.id}] ${req.title?.trim() || 'Untitled requirement'}`, {
        fontSize: 10.5,
        bold: true,
        color: [17, 24, 39],
      });
      const evidenceText = req.evidence?.trim()
        ? `"${req.evidence.trim()}"`
        : 'No supporting evidence in the original client request.';
      writeWrapped(`Supporting Evidence: ${evidenceText}`, {
        fontSize: 9.5,
        italic: true,
        color: [51, 65, 85],
        indent: 12,
      });
      writeWrapped(`Explanation: ${req.reason?.trim() || 'No explanation provided.'}`, {
        fontSize: 9.5,
        color: [71, 85, 105],
        indent: 12,
      });
      y += 4;
    }
  };

  // 4, 5, 6, 7
  renderRequirementGroup('3. Confirmed Requirements', data.confirmed);
  renderRequirementGroup('4. Unclear Requirements', data.unclear);
  renderRequirementGroup('5. Missing Decisions', data.missing);

  // 8. Clarification Questions
  writeSectionTitle(`6. Client Clarification Questions (${data.questions.length})`);
  if (data.questions.length === 0) {
    writeWrapped('No clarification questions.', { fontSize: 10, italic: true, color: [100, 116, 139] });
  } else {
    for (const q of data.questions) {
      const related =
        Array.isArray(q.relatedRequirementIds) && q.relatedRequirementIds.length > 0
          ? ` (Related: ${q.relatedRequirementIds.join(', ')})`
          : '';
      writeWrapped(`- [${q.id}] ${q.question?.trim() || 'Untitled question'}${related}`, {
        fontSize: 10,
      });
    }
  }

  // 9. Deliverables Checklist
  writeSectionTitle(
    `7. Deliverables Checklist (${data.completedCount} completed, ${data.remainingCount} pending)`
  );
  if (data.deliverables.length === 0) {
    writeWrapped('No deliverables listed.', { fontSize: 10, italic: true, color: [100, 116, 139] });
  } else {
    for (const d of data.deliverables) {
      const box = d.done ? '[x]' : '[ ]';
      const state = d.done ? 'Completed' : 'Pending';
      writeWrapped(`${box} [${d.id}] ${d.title?.trim() || 'Untitled deliverable'} - ${state}`, {
        fontSize: 10,
      });
    }
  }

  if (data.suggestedRequirements.length > 0) {
    writeSectionTitle(`AI Suggested Requirements - Not Client Confirmed (${data.suggestedRequirements.length})`);
    for (const s of data.suggestedRequirements) {
      writeWrapped(`[${s.id || 'S'}] ${s.title} (AI Suggestion)`, { fontSize: 10, bold: true, color: [109, 40, 217] });
      if (s.rationale) {
        writeWrapped(`Rationale: ${s.rationale}`, { fontSize: 9.5, indent: 12, color: [71, 85, 105] });
      }
    }
  }

  if (data.contradictions.length > 0) {
    writeSectionTitle(`Detected Contradictions (${data.contradictions.length})`);
    for (const c of data.contradictions) {
      writeWrapped(`[${c.id || 'C'}] ${c.title || 'Conflict'}: ${c.description || ''}`, {
        fontSize: 10,
        bold: true,
        color: [190, 18, 60],
      });
      if (c.clarificationQuestion) {
        writeWrapped(`Clarification: ${c.clarificationQuestion}`, { fontSize: 9.5, indent: 12 });
      }
    }
  }

  if (data.doNotAssume.length > 0) {
    writeSectionTitle(`Do Not Assume (${data.doNotAssume.length})`);
    for (const item of data.doNotAssume) {
      writeWrapped(`- ${item}`, { fontSize: 10 });
    }
  }

  if (data.developerRisks.length > 0) {
    writeSectionTitle(`Developer Risks (${data.developerRisks.length})`);
    for (const rk of data.developerRisks) {
      writeWrapped(`- [${rk.severity || 'MEDIUM'}] ${rk.title}: ${rk.detail || ''}`, { fontSize: 10 });
    }
  }

  // 10. Acceptance Criteria & Assumptions (if present)
  if (data.assumptions.length > 0) {
    writeSectionTitle(`8. Identified Assumptions (${data.assumptions.length})`);
    for (const item of data.assumptions) {
      writeWrapped(`- ${item}`, { fontSize: 10 });
    }
  }

  if (data.acceptanceCriteria.length > 0) {
    writeSectionTitle(`Acceptance Criteria (${data.acceptanceCriteria.length})`);
    for (const item of data.acceptanceCriteria) {
      const label = typeof item === 'string' ? item : item.criterion || JSON.stringify(item);
      writeWrapped(`- ${label}`, { fontSize: 10 });
    }
  }

  if (data.localDecisions.length > 0) {
    writeSectionTitle(`Local Decision Ledger Drafts (${data.localDecisions.length})`);
    for (const item of data.localDecisions) {
      writeWrapped(`- ${item}`, { fontSize: 9.5 });
    }
  }

  if (data.localAcceptanceDrafts.length > 0) {
    writeSectionTitle(`Local Acceptance Criteria Drafts (${data.localAcceptanceDrafts.length})`);
    for (const item of data.localAcceptanceDrafts) {
      writeWrapped(`- ${item}`, { fontSize: 9.5 });
    }
  }

  const arrayBuffer = doc.output('arraybuffer');
  const bytes = new Uint8Array(arrayBuffer);
  const blob = new Blob([bytes], { type: 'application/pdf' });
  const filename = `${slugifyFilename(data.title)}.pdf`;

  return { bytes, blob, filename };
}

/**
 * Generate a real DOCX (Office Open XML) document from the current edited brief.
 */
export async function generateDocxBytes(analysis, options = {}) {
  const data = buildBriefDocumentData(analysis, options);

  const heading = (text) =>
    new Paragraph({
      text,
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 260, after: 120 },
    });

  const body = (text, { bold = false, italics = false } = {}) =>
    new Paragraph({
      spacing: { after: 100 },
      children: [new TextRun({ text: String(text ?? ''), bold, italics, size: 22 })],
    });

  const brandImageBytes = getBrandLockupBytes();
  const children = [
    new Paragraph({
      children: [
        new ImageRun({
          type: 'jpg',
          data: brandImageBytes,
          transformation: { width: 176, height: 61 },
        }),
      ],
      spacing: { after: 180 },
    }),
    new Paragraph({
      text: data.title,
      heading: HeadingLevel.TITLE,
      spacing: { after: 120 },
    }),
    body(
      `BriefReady 2.0${data.projectType ? ` | ${data.projectType}` : ''} | Generated ${data.exportedAt.slice(0, 10)}`,
      { italics: true }
    ),

    heading('1. Original Client Request (Read-Only Reference)'),
    body(data.originalRequest),

    heading('2. Project Summary'),
    body(data.summary),
  ];

  const appendRequirements = (title, items) => {
    children.push(heading(`${title} (${items.length})`));
    if (items.length === 0) {
      children.push(body('None identified.', { italics: true }));
      return;
    }
    for (const req of items) {
      children.push(body(`[${req.id}] ${req.title?.trim() || 'Untitled requirement'}`, { bold: true }));
      const evidenceText = req.evidence?.trim()
        ? `"${req.evidence.trim()}"`
        : 'No supporting evidence in the original client request.';
      children.push(body(`Supporting Evidence: ${evidenceText}`, { italics: true }));
      children.push(body(`Explanation: ${req.reason?.trim() || 'No explanation provided.'}`));
    }
  };

  appendRequirements('3. Confirmed Requirements', data.confirmed);
  appendRequirements('4. Unclear Requirements', data.unclear);
  appendRequirements('5. Missing Decisions', data.missing);

  children.push(heading(`6. Client Clarification Questions (${data.questions.length})`));
  if (data.questions.length === 0) {
    children.push(body('No clarification questions.', { italics: true }));
  } else {
    for (const q of data.questions) {
      const related =
        Array.isArray(q.relatedRequirementIds) && q.relatedRequirementIds.length > 0
          ? ` (Related: ${q.relatedRequirementIds.join(', ')})`
          : '';
      children.push(body(`• [${q.id}] ${q.question?.trim() || 'Untitled question'}${related}`));
    }
  }

  children.push(
    heading(
      `7. Deliverables Checklist (${data.completedCount} completed, ${data.remainingCount} pending)`
    )
  );
  if (data.deliverables.length === 0) {
    children.push(body('No deliverables listed.', { italics: true }));
  } else {
    for (const d of data.deliverables) {
      const marker = d.done ? '[x]' : '[ ]';
      const statusLabel = d.done ? 'Completed' : 'Pending';
      children.push(
        body(`${marker} [${d.id}] ${d.title?.trim() || 'Untitled deliverable'} — ${statusLabel}`)
      );
    }
  }

  if (data.suggestedRequirements.length > 0) {
    children.push(heading(`AI Suggested Requirements — Not Client Confirmed (${data.suggestedRequirements.length})`));
    for (const s of data.suggestedRequirements) {
      children.push(body(`[${s.id || 'S'}] ${s.title} (AI Suggestion)`, { bold: true }));
      if (s.rationale) {
        children.push(body(`Rationale: ${s.rationale}`, { italics: true }));
      }
    }
  }

  if (data.contradictions.length > 0) {
    children.push(heading(`Detected Contradictions (${data.contradictions.length})`));
    for (const c of data.contradictions) {
      children.push(body(`[${c.id || 'C'}] ${c.title || 'Conflict'}: ${c.description || ''}`, { bold: true }));
      if (c.clarificationQuestion) {
        children.push(body(`Clarification: ${c.clarificationQuestion}`, { italics: true }));
      }
    }
  }

  if (data.doNotAssume.length > 0) {
    children.push(heading(`Do Not Assume (${data.doNotAssume.length})`));
    for (const item of data.doNotAssume) {
      children.push(body(`• ${item}`));
    }
  }

  if (data.developerRisks.length > 0) {
    children.push(heading(`Developer Risks (${data.developerRisks.length})`));
    for (const rk of data.developerRisks) {
      children.push(body(`• [${rk.severity || 'MEDIUM'}] ${rk.title}: ${rk.detail || ''}`));
    }
  }

  if (data.assumptions.length > 0) {
    children.push(heading(`8. Identified Assumptions (${data.assumptions.length})`));
    for (const item of data.assumptions) {
      children.push(body(`• ${item}`));
    }
  }

  if (data.acceptanceCriteria.length > 0) {
    children.push(heading(`Acceptance Criteria (${data.acceptanceCriteria.length})`));
    for (const item of data.acceptanceCriteria) {
      const label = typeof item === 'string' ? item : item.criterion || JSON.stringify(item);
      children.push(body(`• ${label}`));
    }
  }

  if (data.localDecisions.length > 0) {
    children.push(heading(`Local Decision Ledger Drafts (${data.localDecisions.length})`));
    for (const item of data.localDecisions) {
      children.push(body(`• ${item}`));
    }
  }

  if (data.localAcceptanceDrafts.length > 0) {
    children.push(heading(`Local Acceptance Criteria Drafts (${data.localAcceptanceDrafts.length})`));
    for (const item of data.localAcceptanceDrafts) {
      children.push(body(`• ${item}`));
    }
  }

  const document = new Document({
    sections: [{ children }],
  });

  const base64 = await Packer.toBase64String(document);
  const binaryString = atob(base64);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i += 1) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  const blob = new Blob([bytes], {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
  const filename = `${slugifyFilename(data.title)}.docx`;

  return { bytes, blob, filename };
}

export function triggerBlobDownload(blob, filename) {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) {
    throw new Error('Browser download API is unavailable in this environment.');
  }
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}
