import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Copy,
  Check,
  CheckCircle2,
  FileEdit,
  Eye,
  AlertCircle,
  Lock,
  Quote,
  FileText,
  MessageSquareQuote,
  ListChecks,
  Sparkles,
} from 'lucide-react';
import { formatBriefForCopy, copyTextToClipboard } from '../utils/briefFormatter';
import { STATUS_META, STATUS_ORDER } from '../utils/statusConfig';
import EmptyState from './ui/EmptyState.jsx';

export default function BriefEditor({
  analysis,
  projectName,
  projectType,
  onUpdateSummary,
  onUpdateRequirement,
  onUpdateQuestion,
  onToggleDeliverable,
  onUpdateDeliverableTitle,
  onStartNewAnalysis,
}) {
  const [viewMode, setViewMode] = useState('edit'); // 'edit' | 'preview'
  const [copyState, setCopyState] = useState('idle'); // 'idle' | 'copied' | 'error'
  const [copyError, setCopyError] = useState('');
  const copyTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const formattedBrief = useMemo(() => formatBriefForCopy(analysis), [analysis]);

  if (!analysis) {
    return (
      <EmptyState
        icon={FileText}
        title="No Project Brief Generated Yet"
        description="Analyze a client request first to edit the generated project summary, requirements, clarification questions, and deliverables."
        primaryAction={
          onStartNewAnalysis
            ? {
                label: 'Start New Analysis',
                icon: Sparkles,
                onClick: onStartNewAnalysis,
              }
            : undefined
        }
      />
    );
  }

  const requirements = Array.isArray(analysis.requirements) ? analysis.requirements : [];
  const questions = Array.isArray(analysis.clientQuestions) ? analysis.clientQuestions : [];
  const deliverables = Array.isArray(analysis.deliverables) ? analysis.deliverables : [];
  const assumptions = Array.isArray(analysis.assumptions) ? analysis.assumptions : [];
  const acceptanceCriteria = Array.isArray(analysis.acceptanceCriteria)
    ? analysis.acceptanceCriteria
    : [];

  const confirmedCount = requirements.filter((r) => r.status === 'CONFIRMED').length;
  const unclearCount = requirements.filter((r) => r.status === 'UNCLEAR').length;
  const missingCount = requirements.filter((r) => r.status === 'MISSING').length;
  const completedDeliverables = deliverables.filter((d) => d.done).length;
  const remainingDeliverables = deliverables.length - completedDeliverables;

  const handleCopy = async () => {
    setCopyError('');
    if (copyTimerRef.current) {
      clearTimeout(copyTimerRef.current);
      copyTimerRef.current = null;
    }

    try {
      await copyTextToClipboard(formattedBrief);
      setCopyState('copied');
      copyTimerRef.current = setTimeout(() => {
        setCopyState('idle');
        copyTimerRef.current = null;
      }, 3000);
    } catch (err) {
      setCopyState('error');
      setCopyError(
        err?.message || 'Unable to copy brief. Please select and copy from the Preview tab.'
      );
    }
  };

  return (
    <section
      id="final-brief-editor"
      aria-labelledby="brief-editor-heading"
      className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white shadow-xs"
    >
      {/* Document Header */}
      <div className="flex flex-col gap-4 rounded-t-2xl border-b border-slate-200 bg-[#111827] px-5 py-5 text-white sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <div className="mb-1.5 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full border border-indigo-400/40 bg-indigo-500/20 px-2.5 py-0.5 text-xs font-semibold text-indigo-200">
              Project Brief Document
            </span>
            {projectType && (
              <span className="inline-flex items-center rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-xs font-medium text-slate-200">
                {projectType}
              </span>
            )}
          </div>
          <h2 id="brief-editor-heading" className="text-xl font-bold tracking-tight">
            {projectName ? `${projectName} — Brief` : 'Editable Project Brief'}
          </h2>
          <p className="mt-1 text-xs text-slate-300 sm:text-sm">
            Refine summary, requirements, clarification questions, and deliverables — then copy the latest structured brief.
          </p>
        </div>

        <button
          type="button"
          onClick={handleCopy}
          className={`inline-flex w-full shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-5 py-3 text-sm font-semibold shadow-xs transition focus:outline-none focus:ring-2 focus:ring-indigo-300 focus:ring-offset-2 focus:ring-offset-[#111827] sm:w-auto ${
            copyState === 'copied'
              ? 'bg-[#16A34A] text-white hover:bg-green-700'
              : 'bg-[#4F46E5] text-white hover:bg-indigo-500'
          }`}
        >
          {copyState === 'copied' ? (
            <>
              <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Copied Brief!</span>
            </>
          ) : (
            <>
              <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Copy Brief</span>
            </>
          )}
        </button>
      </div>

      {/* Mode Switcher + Snapshot */}
      <div className="flex flex-col gap-3 border-b border-slate-200 bg-[#F8FAFC] px-5 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div
          className="inline-flex w-fit shrink-0 rounded-lg border border-slate-200 bg-white p-1"
          role="tablist"
          aria-label="Brief editor view mode"
        >
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'edit'}
            onClick={() => setViewMode('edit')}
            className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
              viewMode === 'edit'
                ? 'bg-[#4F46E5] text-white'
                : 'text-[#64748B] hover:bg-slate-100 hover:text-[#111827]'
            }`}
          >
            <FileEdit className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Edit Brief
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'preview'}
            onClick={() => setViewMode('preview')}
            className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
              viewMode === 'preview'
                ? 'bg-[#4F46E5] text-white'
                : 'text-[#64748B] hover:bg-slate-100 hover:text-[#111827]'
            }`}
          >
            <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="sm:hidden">Preview</span>
            <span className="hidden sm:inline">Copy Output Preview</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-medium tabular-nums">
          <span className="rounded-full border border-green-200 bg-green-50 px-2.5 py-0.5 text-[#16A34A]">
            {confirmedCount} Confirmed
          </span>
          <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[#D97706]">
            {unclearCount} Unclear
          </span>
          <span className="rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[#E11D48]">
            {missingCount} Missing
          </span>
          <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[#111827]">
            {completedDeliverables} done · {remainingDeliverables} left
          </span>
        </div>
      </div>

      <div className="p-5 sm:p-6">
        {copyState === 'copied' && (
          <div
            role="status"
            aria-live="polite"
            className="mb-5 flex items-start gap-2 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm font-medium text-green-900"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#16A34A]" aria-hidden="true" />
            <span>
              Final brief copied to clipboard with your latest summary, requirement edits, original evidence, questions, and checklist states.
            </span>
          </div>
        )}

        {copyError && (
          <div
            role="alert"
            className="mb-5 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-[#E11D48]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{copyError}</span>
          </div>
        )}

        {viewMode === 'edit' ? (
          <div className="space-y-7">
            {/* 1. Project Summary */}
            <div>
              <label
                htmlFor="brief-summary-textarea"
                className="mb-1.5 flex items-center gap-2 text-sm font-bold text-[#111827]"
              >
                <FileText className="h-4 w-4 text-[#4F46E5]" aria-hidden="true" />
                Project Summary
              </label>
              <textarea
                id="brief-summary-textarea"
                rows={4}
                value={analysis.summary}
                onChange={(event) => onUpdateSummary(event.target.value)}
                placeholder="Write a concise summary of the client project scope, goals, and key constraints..."
                className="w-full resize-y rounded-xl border border-slate-300 bg-[#F8FAFC] px-4 py-3 text-sm leading-relaxed text-[#111827] placeholder:text-slate-400 transition focus:border-[#4F46E5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-200 sm:text-[15px]"
              />
              <p className="mt-1.5 flex items-center gap-1.5 text-xs text-[#64748B]">
                <Lock className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                All edits sync live across the workspace and Copy Brief output. Original client request, evidence quotes, and requirement statuses remain locked.
              </p>
            </div>

            {/* Read-only Original Client Request Reference */}
            <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4">
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                  Original Client Request
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-[#64748B]">
                  <Lock className="h-3 w-3" aria-hidden="true" />
                  Read-only
                </span>
              </div>
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
                {analysis.originalRequest?.trim() || 'No original request recorded.'}
              </p>
            </div>

            {/* 2 & 3. Requirements Editor */}
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
                <h3 className="text-sm font-bold text-[#111827]">
                  Scope Breakdown ({requirements.length})
                </h3>
                <span className="text-xs text-[#64748B]">
                  Edit titles and explanations · Status &amp; evidence locked
                </span>
              </div>

              {requirements.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-[#F8FAFC] px-4 py-5 text-center text-sm text-[#64748B]">
                  No requirements available to edit.
                </div>
              ) : (
                <div className="space-y-5">
                  {STATUS_ORDER.map((statusKey) => {
                    const group = requirements.filter((r) => r.status === statusKey);
                    if (group.length === 0) return null;
                    const meta = STATUS_META[statusKey];
                    const sectionLabel =
                      statusKey === 'CONFIRMED'
                        ? `Confirmed Scope (${group.length})`
                        : statusKey === 'UNCLEAR'
                          ? `Unclear Requirements (${group.length})`
                          : `Missing Decisions (${group.length})`;

                    return (
                      <div key={statusKey} className="space-y-3">
                        <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#64748B]">
                          <span
                            className={`h-2 w-2 rounded-full ${meta.dotClass}`}
                            aria-hidden="true"
                          />
                          {sectionLabel}
                        </p>

                        <div className="space-y-3">
                          {group.map((req) => {
                            const hasEvidence = Boolean(req.evidence && req.evidence.trim());
                            return (
                              <div
                                key={req.id}
                                className={`rounded-xl border border-slate-200 border-l-4 ${meta.cardBorderClass} bg-[#F8FAFC] p-4`}
                              >
                                <div className="mb-3 flex flex-wrap items-center gap-2">
                                  <span className="rounded-md bg-[#111827] px-2 py-0.5 text-xs font-semibold tabular-nums text-white">
                                    {req.id}
                                  </span>
                                  <span
                                    className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
                                  >
                                    <Lock className="h-3 w-3" aria-hidden="true" />
                                    {req.status}
                                  </span>
                                </div>

                                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                                  <div>
                                    <label
                                      htmlFor={`editor-req-title-${req.id}`}
                                      className="mb-1 block text-xs font-semibold text-[#64748B]"
                                    >
                                      Title
                                    </label>
                                    <input
                                      id={`editor-req-title-${req.id}`}
                                      type="text"
                                      value={req.title}
                                      onChange={(event) =>
                                        onUpdateRequirement(req.id, { title: event.target.value })
                                      }
                                      placeholder="Requirement title"
                                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-[#111827] focus:border-[#4F46E5] focus:outline-none focus:ring-2 focus:ring-indigo-200"
                                    />
                                  </div>

                                  <div>
                                    <label
                                      htmlFor={`editor-req-reason-${req.id}`}
                                      className="mb-1 block text-xs font-semibold text-[#64748B]"
                                    >
                                      Explanation
                                    </label>
                                    <textarea
                                      id={`editor-req-reason-${req.id}`}
                                      rows={2}
                                      value={req.reason}
                                      onChange={(event) =>
                                        onUpdateRequirement(req.id, { reason: event.target.value })
                                      }
                                      placeholder="Requirement explanation"
                                      className="w-full resize-y rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-[#4F46E5] focus:outline-none focus:ring-2 focus:ring-indigo-200"
                                    />
                                  </div>
                                </div>

                                <div className={`mt-3 rounded-lg border px-3 py-2 ${meta.evidenceBgClass}`}>
                                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-600">
                                    <Quote className="h-3 w-3" aria-hidden="true" />
                                    Original Evidence (Read-only)
                                  </span>
                                  <p className="mt-0.5 text-xs italic text-slate-700">
                                    {hasEvidence
                                      ? `“${req.evidence.trim()}”`
                                      : 'No supporting evidence found in the original client request.'}
                                  </p>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Assumptions (only rendered when actually supplied by backend; never converted to Confirmed) */}
            {assumptions.length > 0 && (
              <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50/40 p-4">
                <h3 className="text-sm font-bold text-[#111827]">
                  Identified Assumptions ({assumptions.length})
                </h3>
                <p className="text-xs text-[#64748B]">
                  Assumptions remain separate from Confirmed scope until verified by the client.
                </p>
                <ul className="space-y-1 text-sm text-slate-700 list-disc pl-5">
                  {assumptions.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Acceptance Criteria (only rendered when supplied by backend) */}
            {acceptanceCriteria.length > 0 && (
              <div className="space-y-2 rounded-xl border border-slate-200 bg-[#F8FAFC] p-4">
                <h3 className="text-sm font-bold text-[#111827]">
                  Acceptance Criteria ({acceptanceCriteria.length})
                </h3>
                <ul className="space-y-1.5 text-sm text-slate-700 list-disc pl-5">
                  {acceptanceCriteria.map((item, idx) => (
                    <li key={idx}>
                      {typeof item === 'string' ? item : item.criterion || JSON.stringify(item)}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* 4. Client Clarification Questions Editor */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
                <h3 className="flex items-center gap-2 text-sm font-bold text-[#111827]">
                  <MessageSquareQuote className="h-4 w-4 text-[#4F46E5]" aria-hidden="true" />
                  Client Clarification Questions ({questions.length})
                </h3>
              </div>

              {questions.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-[#F8FAFC] px-4 py-5 text-center text-sm text-[#64748B]">
                  No clarification questions available to edit.
                </div>
              ) : (
                <div className="space-y-3">
                  {questions.map((q) => (
                    <div
                      key={q.id}
                      className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5"
                    >
                      <div className="mb-1.5 flex flex-wrap items-center gap-2">
                        <label
                          htmlFor={`editor-question-${q.id}`}
                          className="rounded-md bg-indigo-100 px-2 py-0.5 text-xs font-bold tabular-nums text-[#4F46E5]"
                        >
                          {q.id}
                        </label>
                        {Array.isArray(q.relatedRequirementIds) &&
                          q.relatedRequirementIds.length > 0 && (
                            <span className="text-[11px] font-medium text-[#64748B]">
                              Related: {q.relatedRequirementIds.join(', ')}
                            </span>
                          )}
                      </div>
                      <textarea
                        id={`editor-question-${q.id}`}
                        rows={2}
                        value={q.question}
                        onChange={(event) => onUpdateQuestion(q.id, event.target.value)}
                        placeholder="Clarification question for the client"
                        className="w-full resize-y rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-[#4F46E5] focus:outline-none focus:ring-2 focus:ring-indigo-200"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 5. Deliverables Editor (Titles + live completion checkboxes) */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
                <h3 className="flex items-center gap-2 text-sm font-bold text-[#111827]">
                  <ListChecks className="h-4 w-4 text-[#4F46E5]" aria-hidden="true" />
                  Deliverables ({deliverables.length})
                </h3>
                <span className="text-xs font-medium tabular-nums text-[#64748B]">
                  {completedDeliverables} completed · {remainingDeliverables} remaining
                </span>
              </div>

              {deliverables.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-[#F8FAFC] px-4 py-5 text-center text-sm text-[#64748B]">
                  No deliverables available to edit.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {deliverables.map((d) => (
                    <div
                      key={d.id}
                      className={`flex flex-col gap-2 rounded-xl border p-3 sm:flex-row sm:items-center sm:gap-3 ${
                        d.done
                          ? 'border-green-200 bg-green-50/40'
                          : 'border-slate-200 bg-[#F8FAFC]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <input
                          id={`editor-deliverable-check-${d.id}`}
                          type="checkbox"
                          checked={Boolean(d.done)}
                          onChange={() => onToggleDeliverable(d.id)}
                          aria-label={`Mark deliverable ${d.id} as ${d.done ? 'pending' : 'completed'}`}
                          className="h-4 w-4 shrink-0 cursor-pointer rounded border-slate-300 accent-[#4F46E5] focus:ring-2 focus:ring-indigo-500"
                        />
                        <span className="rounded bg-slate-200/80 px-1.5 py-0.5 text-[11px] font-bold tabular-nums text-[#111827]">
                          {d.id}
                        </span>
                      </div>

                      <div className="min-w-0 flex-1">
                        <label htmlFor={`editor-deliverable-title-${d.id}`} className="sr-only">
                          Deliverable {d.id} title
                        </label>
                        <input
                          id={`editor-deliverable-title-${d.id}`}
                          type="text"
                          value={d.title}
                          onChange={(event) => onUpdateDeliverableTitle(d.id, event.target.value)}
                          placeholder="Deliverable title"
                          className={`w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-[#4F46E5] focus:outline-none focus:ring-2 focus:ring-indigo-200 ${
                            d.done ? 'text-[#64748B] line-through' : 'font-medium text-[#111827]'
                          }`}
                        />
                      </div>

                      <span
                        className={`self-start rounded-full border px-2 py-0.5 text-[11px] font-semibold sm:self-auto ${
                          d.done
                            ? 'border-green-200 bg-green-50 text-[#16A34A]'
                            : 'border-slate-200 bg-white text-[#64748B]'
                        }`}
                      >
                        {d.done ? 'Completed' : 'Pending'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                Exact text copied by “Copy Brief”
              </span>
              <span className="text-xs text-[#64748B] tabular-nums">
                {formattedBrief.length} characters
              </span>
            </div>
            <pre className="max-h-[520px] overflow-auto rounded-xl border border-slate-200 bg-slate-950 p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap text-slate-100 sm:text-[13px]">
              {formattedBrief}
            </pre>
          </div>
        )}
      </div>
    </section>
  );
}
