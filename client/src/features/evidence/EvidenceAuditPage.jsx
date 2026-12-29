import React, { useMemo, useState } from 'react';
import {
  ShieldCheck,
  Lock,
  Quote,
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  Sparkles,
  ArrowRight,
  GitCommitHorizontal,
} from 'lucide-react';
import Card from '../../components/ui/Card.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Button from '../../components/ui/Button.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import { splitTextByEvidence } from '../../utils/evidenceHelpers';
import { STATUS_META } from '../../utils/statusConfig';
import { ROUTES } from '../../app/routes';

const STATUS_ICONS = {
  CONFIRMED: CheckCircle2,
  UNCLEAR: HelpCircle,
  MISSING: AlertTriangle,
};

export default function EvidenceAuditPage({ analysis, localDrafts, onNavigate }) {
  const requirements = useMemo(
    () => (Array.isArray(analysis?.requirements) ? analysis.requirements : []),
    [analysis]
  );
  const questions = useMemo(
    () => (Array.isArray(analysis?.clientQuestions) ? analysis.clientQuestions : []),
    [analysis]
  );

  const [selectedReqId, setSelectedReqId] = useState(null);

  const activeReq = useMemo(() => {
    if (requirements.length === 0) return null;
    if (selectedReqId) {
      const found = requirements.find((r) => r.id === selectedReqId);
      if (found) return found;
    }
    return requirements.find((r) => r.evidence && r.evidence.trim()) || requirements[0];
  }, [requirements, selectedReqId]);

  const highlightedSegments = useMemo(
    () => splitTextByEvidence(analysis?.originalRequest || '', activeReq?.evidence || ''),
    [analysis?.originalRequest, activeReq?.evidence]
  );

  const hasExactMatchInSource = highlightedSegments.some((seg) => seg.match);

  if (!analysis) {
    return (
      <EmptyState
        icon={ShieldCheck}
        title="No Analysis Available for Evidence Audit"
        description="Analyze a client request first to verify every extracted requirement against the exact original text."
        primaryAction={{
          label: 'Start New Analysis',
          icon: Sparkles,
          onClick: () => onNavigate(ROUTES.NEW_ANALYSIS),
        }}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Audit Integrity Banner */}
      <div className="flex flex-col gap-2 rounded-2xl border border-indigo-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-[#4F46E5]">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#111827]">
              Read-Only Evidence Traceability Audit
            </h2>
            <p className="text-xs leading-relaxed text-[#64748B] sm:text-sm">
              Original client text and source quotes are strictly locked here so verified evidence cannot be silently altered. Select any requirement to highlight its quote in the source request.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="indigo">
            <Lock className="h-3 w-3" aria-hidden="true" />
            Source Locked
          </Badge>
          <Button
            variant="outline"
            size="sm"
            onClick={() => onNavigate(ROUTES.DECISIONS)}
          >
            <GitCommitHorizontal className="h-3.5 w-3.5 text-[#7C3AED]" aria-hidden="true" />
            Decision Trail
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        </div>
      </div>

      {requirements.length === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          title="No Requirements to Audit"
          description="The backend returned an empty requirements list for this request."
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Original Request with Live Quote Highlighting */}
          <div className="lg:col-span-5">
            <Card className="sticky top-20 space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3">
                <div>
                  <h3 className="text-sm font-bold text-[#111827]">
                    Original Client Request
                  </h3>
                  <p className="text-xs text-[#64748B]">
                    {activeReq
                      ? `Highlighting evidence for ${activeReq.id}`
                      : 'Source text'}
                  </p>
                </div>
                <Badge tone="neutral">
                  <Lock className="h-3 w-3" aria-hidden="true" />
                  Unchanged
                </Badge>
              </div>

              <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 text-sm leading-relaxed whitespace-pre-wrap text-[#111827]">
                {highlightedSegments.length === 0 ? (
                  <span className="italic text-[#64748B]">
                    No original client request text recorded.
                  </span>
                ) : (
                  highlightedSegments.map((seg, idx) =>
                    seg.match ? (
                      <mark
                        key={idx}
                        className="rounded bg-indigo-100 px-1 py-0.5 font-semibold text-[#4F46E5] ring-1 ring-indigo-300"
                      >
                        {seg.text}
                      </mark>
                    ) : (
                      <span key={idx}>{seg.text}</span>
                    )
                  )
                )}
              </div>

              {activeReq && (
                <div className="text-xs text-[#64748B]">
                  {!activeReq.evidence?.trim() ? (
                    <span className="inline-flex items-center gap-1.5 font-medium text-[#E11D48]">
                      <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                      {activeReq.id} has no supporting quote in the source text.
                    </span>
                  ) : hasExactMatchInSource ? (
                    <span className="inline-flex items-center gap-1.5 font-medium text-[#16A34A]">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Exact quote located inside original client request.
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 font-medium text-[#D97706]">
                      <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                      Quote text for {activeReq.id} does not match an exact verbatim substring of the original request.
                    </span>
                  )}
                </div>
              )}
            </Card>
          </div>

          {/* Right: Requirement Evidence Cards */}
          <div className="space-y-4 lg:col-span-7">
            {requirements.map((req) => {
              const meta = STATUS_META[req.status] || STATUS_META.UNCLEAR;
              const Icon = STATUS_ICONS[req.status] || HelpCircle;
              const hasEvidence = Boolean(req.evidence && req.evidence.trim());
              const isSelected = activeReq?.id === req.id;
              const exactSubstringMatch =
                hasEvidence &&
                splitTextByEvidence(analysis.originalRequest, req.evidence).some((s) => s.match);

              const unsupportedWarning =
                !hasEvidence || !exactSubstringMatch;
              const linkedQs = questions.filter(
                (q) =>
                  Array.isArray(q.relatedRequirementIds) &&
                  q.relatedRequirementIds.includes(req.id)
              );
              const ledgerDecision = localDrafts?.decisionLedger?.[req.id]?.decision;

              return (
                <button
                  key={req.id}
                  type="button"
                  onClick={() => setSelectedReqId(req.id)}
                  className={`w-full rounded-2xl border border-l-4 ${meta.cardBorderClass} bg-white p-5 text-left shadow-xs transition focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                    isSelected
                      ? 'border-indigo-400 ring-2 ring-indigo-200'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-[#111827] px-2 py-0.5 text-xs font-bold text-white">
                        {req.id}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.badgeClass}`}
                      >
                        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                        {req.status}
                      </span>
                    </div>

                    {unsupportedWarning && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#D97706]">
                        <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                        {!hasEvidence ? 'Missing Evidence' : 'Unmatched Substring'}
                      </span>
                    )}
                  </div>

                  <h4 className="mt-2.5 text-base font-bold text-[#111827]">
                    {req.title?.trim() || 'Untitled requirement'}
                  </h4>

                  <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
                    {req.reason?.trim() || 'No explanation provided.'}
                  </p>

                  {/* Backend verification output ONLY when supplied */}
                  {req.verification && (
                    <div className="mt-3 rounded-xl border border-violet-200 bg-violet-50/50 px-3.5 py-2 text-xs text-[#7C3AED]">
                      <strong>Verification service result:</strong>{' '}
                      {typeof req.verification === 'string'
                        ? req.verification
                        : req.verification.note
                          ? `${req.verification.status || 'CHECKED'} — ${req.verification.note}`
                          : JSON.stringify(req.verification)}
                    </div>
                  )}

                  <div className={`mt-3 rounded-xl border px-3.5 py-2.5 ${meta.evidenceBgClass}`}>
                    <div className="mb-1 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                      <span className="inline-flex items-center gap-1">
                        <Quote className="h-3.5 w-3.5" aria-hidden="true" />
                        Source Quote
                      </span>
                      <span className="inline-flex items-center gap-1 text-[10px] text-[#64748B]">
                        <Lock className="h-3 w-3" aria-hidden="true" />
                        Read-only
                      </span>
                    </div>
                    {hasEvidence ? (
                      <blockquote className="text-sm italic text-[#111827]">
                        “{req.evidence.trim()}”
                      </blockquote>
                    ) : (
                      <p className="text-xs italic text-[#E11D48]">
                        No source quote supports this requirement.
                      </p>
                    )}
                  </div>

                  {/* Compact Evidence-to-Decision Trail strip */}
                  <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px] text-[#64748B]">
                    <span>
                      Questions: <strong className="text-[#111827]">{linkedQs.length}</strong>
                    </span>
                    <span>·</span>
                    <span>
                      Decision:{' '}
                      <strong className="text-[#4F46E5]">
                        {ledgerDecision ? ledgerDecision.replace(/_/g, ' ') : 'Pending'}
                      </strong>
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
