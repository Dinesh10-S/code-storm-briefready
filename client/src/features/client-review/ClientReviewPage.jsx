import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ClipboardCheck,
  Sparkles,
  CheckCircle2,
  HelpCircle,
  AlertTriangle,
  Copy,
  Check,
  AlertCircle,
  HardDrive,
} from 'lucide-react';
import Card from '../../components/ui/Card.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Button from '../../components/ui/Button.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import { copyTextToClipboard, formatReviewSummary } from '../../utils/briefFormatter';
import { STATUS_META } from '../../utils/statusConfig';
import { ROUTES } from '../../app/routes';

const DECISION_OPTIONS = [
  {
    value: 'ACCEPTED',
    label: 'Accepted',
    activeClass: 'bg-[#16A34A] text-white border-[#16A34A]',
  },
  {
    value: 'UNRESOLVED',
    label: 'Unresolved',
    activeClass: 'bg-[#D97706] text-white border-[#D97706]',
  },
  {
    value: 'REJECTED',
    label: 'Rejected',
    activeClass: 'bg-[#E11D48] text-white border-[#E11D48]',
  },
];

export default function ClientReviewPage({
  analysis,
  projectName,
  projectType,
  localDrafts,
  onSetReviewDecision,
  onSetReviewNote,
  onSetOverallReviewNote,
  onNavigate,
}) {
  const [copyState, setCopyState] = useState('idle');
  const [copyError, setCopyError] = useState('');
  const timerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const reviewDecisions = localDrafts?.reviewDecisions || {};
  const reviewNotes = localDrafts?.reviewNotes || {};
  const overallReviewNote = localDrafts?.overallReviewNote || '';

  const reviewSummaryText = useMemo(
    () =>
      formatReviewSummary(analysis, {
        projectName,
        reviewDecisions,
        reviewNotes,
        overallReviewNote,
      }),
    [analysis, projectName, reviewDecisions, reviewNotes, overallReviewNote]
  );

  if (!analysis) {
    return (
      <EmptyState
        icon={ClipboardCheck}
        title="No Project Brief Ready for Client Review"
        description="Analyze a client request first to mark local review decisions, add review notes, and prepare a review summary."
        primaryAction={{
          label: 'Start New Analysis',
          icon: Sparkles,
          onClick: () => onNavigate(ROUTES.NEW_ANALYSIS),
        }}
      />
    );
  }

  const requirements = Array.isArray(analysis.requirements) ? analysis.requirements : [];
  const questions = Array.isArray(analysis.clientQuestions) ? analysis.clientQuestions : [];

  const allReviewItems = [...requirements, ...questions];
  const decisionCounts = allReviewItems.reduce(
    (acc, item) => {
      const dec = reviewDecisions[item.id] || 'UNRESOLVED';
      acc[dec] = (acc[dec] || 0) + 1;
      return acc;
    },
    { ACCEPTED: 0, UNRESOLVED: 0, REJECTED: 0 }
  );

  const handleCopyReview = async () => {
    setCopyError('');
    if (timerRef.current) clearTimeout(timerRef.current);

    try {
      await copyTextToClipboard(reviewSummaryText);
      setCopyState('copied');
      timerRef.current = setTimeout(() => setCopyState('idle'), 3000);
    } catch (err) {
      setCopyState('error');
      setCopyError(err?.message || 'Unable to copy review summary.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Honest Local Review Draft Header */}
      <div className="flex flex-col gap-3 rounded-2xl border border-indigo-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-[#4F46E5]">
            <HardDrive className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-[#111827]">
                Client Review Draft Workflow
              </h2>
              <Badge tone="unclear">Locally recorded draft</Badge>
              {projectType && <Badge tone="indigo">{projectType}</Badge>}
              {analysis.approvalStatus && (
                <Badge tone="confirmed">Backend status: {analysis.approvalStatus}</Badge>
              )}
            </div>
            <p className="mt-0.5 text-xs text-[#64748B] sm:text-sm">
              Decisions and notes below are saved locally on this device to prepare a review summary. This screen does not submit electronic signatures or official client approval to a server.
            </p>
          </div>
        </div>

        <Button variant="primary" size="md" onClick={handleCopyReview}>
          {copyState === 'copied' ? (
            <>
              <Check className="h-4 w-4" aria-hidden="true" />
              Copied Review Summary!
            </>
          ) : (
            <>
              <Copy className="h-4 w-4" aria-hidden="true" />
              Copy Review Summary
            </>
          )}
        </Button>
      </div>

      {copyState === 'copied' && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-start gap-2 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm font-medium text-green-900"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#16A34A]" aria-hidden="true" />
          <span>Complete local review summary copied to clipboard.</span>
        </div>
      )}

      {copyError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-[#E11D48]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{copyError}</span>
        </div>
      )}

      {/* Decision Summary Counters */}
      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        <Card padding="p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#16A34A]">
            Accepted (Local)
          </p>
          <p className="mt-1 text-2xl font-extrabold tabular-nums text-[#16A34A]">
            {decisionCounts.ACCEPTED}
          </p>
        </Card>
        <Card padding="p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#D97706]">
            Unresolved (Local)
          </p>
          <p className="mt-1 text-2xl font-extrabold tabular-nums text-[#D97706]">
            {decisionCounts.UNRESOLVED}
          </p>
        </Card>
        <Card padding="p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#E11D48]">
            Rejected (Local)
          </p>
          <p className="mt-1 text-2xl font-extrabold tabular-nums text-[#E11D48]">
            {decisionCounts.REJECTED}
          </p>
        </Card>
      </div>

      {/* Brief Summary Reference */}
      <Card>
        <p className="text-xs font-semibold uppercase tracking-wider text-[#4F46E5]">
          Generated Brief Summary
        </p>
        <p className="mt-1.5 text-sm leading-relaxed text-[#111827]">
          {analysis.summary?.trim() || 'No project summary provided.'}
        </p>
      </Card>

      {/* Requirement Review Decisions */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
          <h3 className="text-base font-bold text-[#111827]">
            Requirements Review ({requirements.length})
          </h3>
          <span className="text-xs text-[#64748B]">Locally recorded draft decisions</span>
        </div>

        {requirements.length === 0 ? (
          <p className="text-sm text-[#64748B]">No requirements to review.</p>
        ) : (
          <div className="space-y-3">
            {requirements.map((req) => {
              const decision = reviewDecisions[req.id] || 'UNRESOLVED';
              const meta = STATUS_META[req.status] || STATUS_META.UNCLEAR;

              return (
                <div
                  key={req.id}
                  className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-3"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded bg-[#111827] px-2 py-0.5 text-xs font-bold text-white">
                          {req.id}
                        </span>
                        <span
                          className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
                        >
                          {req.status}
                        </span>
                      </div>
                      <p className="text-sm font-bold text-[#111827]">{req.title}</p>
                      <p className="text-xs text-[#64748B]">{req.reason}</p>
                    </div>

                    <div
                      className="inline-flex shrink-0 flex-wrap gap-1.5"
                      role="group"
                      aria-label={`Review decision for ${req.id}`}
                    >
                      {DECISION_OPTIONS.map((opt) => {
                        const isActive = decision === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => onSetReviewDecision(req.id, opt.value)}
                            aria-pressed={isActive}
                            className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                              isActive
                                ? opt.activeClass
                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor={`review-note-${req.id}`}
                      className="mb-1 block text-[11px] font-semibold text-[#64748B]"
                    >
                      Review Note for {req.id} (Local draft)
                    </label>
                    <input
                      id={`review-note-${req.id}`}
                      type="text"
                      value={reviewNotes[req.id] || ''}
                      onChange={(e) => onSetReviewNote(req.id, e.target.value)}
                      placeholder="Add client feedback or decision rationale..."
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-[#111827] focus:border-[#4F46E5] focus:outline-none focus:ring-2 focus:ring-indigo-200"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Clarification Questions Review */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
          <h3 className="flex items-center gap-2 text-base font-bold text-[#111827]">
            <HelpCircle className="h-4 w-4 text-[#4F46E5]" aria-hidden="true" />
            Clarification Questions Review ({questions.length})
          </h3>
          <span className="text-xs text-[#64748B]">Locally recorded draft decisions</span>
        </div>

        {questions.length === 0 ? (
          <p className="text-sm text-[#64748B]">No clarification questions to review.</p>
        ) : (
          <div className="space-y-3">
            {questions.map((q) => {
              const decision = reviewDecisions[q.id] || 'UNRESOLVED';

              return (
                <div
                  key={q.id}
                  className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-3"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="space-y-1">
                      <span className="rounded bg-indigo-100 px-2 py-0.5 text-xs font-bold text-[#4F46E5]">
                        {q.id}
                      </span>
                      <p className="text-sm font-medium text-[#111827]">{q.question}</p>
                    </div>

                    <div
                      className="inline-flex shrink-0 flex-wrap gap-1.5"
                      role="group"
                      aria-label={`Review decision for ${q.id}`}
                    >
                      {DECISION_OPTIONS.map((opt) => {
                        const isActive = decision === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => onSetReviewDecision(q.id, opt.value)}
                            aria-pressed={isActive}
                            className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                              isActive
                                ? opt.activeClass
                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor={`review-note-${q.id}`}
                      className="mb-1 block text-[11px] font-semibold text-[#64748B]"
                    >
                      Response / Note for {q.id} (Local draft)
                    </label>
                    <input
                      id={`review-note-${q.id}`}
                      type="text"
                      value={reviewNotes[q.id] || ''}
                      onChange={(e) => onSetReviewNote(q.id, e.target.value)}
                      placeholder="Record tentative answer or review note..."
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-[#111827] focus:border-[#4F46E5] focus:outline-none focus:ring-2 focus:ring-indigo-200"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Overall Review Note & Copyable Summary Preview */}
      <Card className="space-y-4">
        <div>
          <label
            htmlFor="overall-review-note"
            className="mb-1.5 block text-sm font-bold text-[#111827]"
          >
            Overall Review Note (Local Draft)
          </label>
          <textarea
            id="overall-review-note"
            rows={3}
            value={overallReviewNote}
            onChange={(e) => onSetOverallReviewNote(e.target.value)}
            placeholder="Summarize overall scope sign-off notes, follow-up call date, or conditions..."
            className="w-full resize-y rounded-xl border border-slate-300 bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#111827] focus:border-[#4F46E5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-200"
          />
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
              Prepared Review Summary Preview
            </span>
            <Badge tone="neutral">Local review draft</Badge>
          </div>
          <pre className="max-h-72 overflow-auto rounded-xl border border-slate-200 bg-slate-950 p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap text-slate-100">
            {reviewSummaryText}
          </pre>
        </div>

        <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/60 px-4 py-3 text-xs text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]" aria-hidden="true" />
          <span>
            Official client approval, timestamped e-signatures, and server persistence require backend endpoints (<code>POST /api/reviews</code>). Decisions recorded here are local drafts only.
          </span>
        </div>
      </Card>
    </div>
  );
}
