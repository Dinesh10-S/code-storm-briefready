import React, { useState } from 'react';
import {
  CheckCircle2,
  HelpCircle,
  AlertTriangle,
  FileText,
  Lock,
  ChevronDown,
  ChevronUp,
  Layers,
  ShieldCheck,
  ShieldAlert,
  AlertOctagon,
  Columns2,
  Lightbulb,
} from 'lucide-react';
import RequirementCard from './RequirementCard.jsx';
import { STATUS_META, STATUS_ORDER } from '../utils/statusConfig';

const CATEGORY_ICONS = {
  CONFIRMED: CheckCircle2,
  UNCLEAR: HelpCircle,
  MISSING: AlertTriangle,
};

export default function AnalysisResults({
  analysis,
  onUpdateRequirement,
  suggestionDecisions = {},
  onSetSuggestionDecision,
  activeFilter,
  onFilterChange,
  onOpenEvidenceAudit,
  onOpenBriefBuilder,
}) {
  const [showOriginalRequest, setShowOriginalRequest] = useState(true);
  const [showBeforeAfter, setShowBeforeAfter] = useState(false);

  const requirements = Array.isArray(analysis.requirements) ? analysis.requirements : [];
  const deliverables = Array.isArray(analysis.deliverables) ? analysis.deliverables : [];
  const suggestedRequirements = Array.isArray(analysis.suggestedRequirements)
    ? analysis.suggestedRequirements
    : [];
  const contradictions = Array.isArray(analysis.contradictions) ? analysis.contradictions : [];
  const doNotAssume = Array.isArray(analysis.doNotAssume) ? analysis.doNotAssume : [];
  const developerRisks = Array.isArray(analysis.developerRisks) ? analysis.developerRisks : [];
  const evidenceAudit = analysis.meta?.evidenceAudit || null;

  const counts = {
    ALL: requirements.length,
    CONFIRMED: requirements.filter((r) => r.status === 'CONFIRMED').length,
    UNCLEAR: requirements.filter((r) => r.status === 'UNCLEAR').length,
    MISSING: requirements.filter((r) => r.status === 'MISSING').length,
  };

  const deliverablesDone = deliverables.filter((d) => d.done).length;

  const visibleStatuses =
    activeFilter === 'ALL' ? STATUS_ORDER : STATUS_ORDER.filter((s) => s === activeFilter);

  return (
    <section aria-labelledby="analysis-results-heading" className="space-y-6">
      {/* Header + Quick Workspace Actions */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="mb-1.5 inline-flex items-center gap-1.5 rounded-full border border-green-200 bg-green-50 px-2.5 py-0.5 text-xs font-semibold text-[#16A34A]">
            Analysis Complete
          </span>
          <h2
            id="analysis-results-heading"
            className="text-xl font-bold tracking-tight text-[#111827] sm:text-2xl"
          >
            Requirement Analysis Breakdown
          </h2>
          <p className="mt-0.5 text-sm text-[#64748B]">
            Review each requirement alongside its exact client evidence. Click{' '}
            <span className="font-medium text-[#111827]">Edit</span> to refine titles or explanations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700">
            <Layers className="h-3.5 w-3.5 text-[#4F46E5]" aria-hidden="true" />
            <span className="tabular-nums">
              Deliverables: {deliverablesDone}/{deliverables.length} done
            </span>
          </span>
          {evidenceAudit && (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-green-200 bg-green-50 px-3 py-1.5 text-xs font-semibold text-[#16A34A] tabular-nums">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              {evidenceAudit.verifiedQuotes} quote{evidenceAudit.verifiedQuotes === 1 ? '' : 's'} verified
            </span>
          )}
          <button
            type="button"
            onClick={() => setShowBeforeAfter((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#111827] transition hover:border-indigo-300 hover:text-[#4F46E5] focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <Columns2 className="h-3.5 w-3.5 text-[#4F46E5]" aria-hidden="true" />
            {showBeforeAfter ? 'Hide Before/After' : 'Before vs After'}
          </button>
          {onOpenEvidenceAudit && (
            <button
              type="button"
              onClick={onOpenEvidenceAudit}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#111827] transition hover:border-indigo-300 hover:text-[#4F46E5] focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-[#7C3AED]" aria-hidden="true" />
              Evidence Audit
            </button>
          )}
          {onOpenBriefBuilder && (
            <button
              type="button"
              onClick={onOpenBriefBuilder}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#4F46E5] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              Open Brief Builder
            </button>
          )}
        </div>
      </div>

      {/* AI-Generated Brief Summary */}
      <div className="rounded-2xl border border-indigo-200/80 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#4F46E5]">
            AI-Generated Brief Summary
          </p>
          {analysis.meta?.model && (
            <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-[#64748B]">
              {analysis.meta.provider ? `${analysis.meta.provider.toUpperCase()} · ` : ''}
              {analysis.meta.model}
            </span>
          )}
        </div>
        <p className="mt-1.5 text-sm leading-relaxed text-[#111827] sm:text-[15px]">
          {analysis.summary?.trim() || 'No summary returned by the analysis service.'}
        </p>
      </div>

      {/* Before vs After Comparison */}
      {showBeforeAfter && (
        <div className="grid grid-cols-1 gap-4 rounded-2xl border border-indigo-200 bg-indigo-50/30 p-5 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
              Before — Raw Client Request
            </p>
            <p className="mt-2 whitespace-pre-wrap text-sm italic leading-relaxed text-slate-700">
              “{analysis.originalRequest?.trim() || 'No original request text.'}”
            </p>
          </div>
          <div className="rounded-xl border border-indigo-200 bg-white p-4 space-y-2">
            <p className="text-xs font-bold uppercase tracking-wider text-[#4F46E5]">
              After — Structured Project Brief
            </p>
            <p className="text-sm font-medium text-[#111827]">
              {analysis.summary?.trim() || 'Structured scope extracted.'}
            </p>
            <div className="flex flex-wrap gap-2 pt-1 text-xs font-semibold tabular-nums">
              <span className="rounded-full bg-green-50 px-2.5 py-0.5 text-[#16A34A] border border-green-200">
                {counts.CONFIRMED} Confirmed
              </span>
              <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[#D97706] border border-amber-200">
                {counts.UNCLEAR} Unclear
              </span>
              <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-[#E11D48] border border-rose-200">
                {counts.MISSING} Missing
              </span>
              {contradictions.length > 0 && (
                <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-rose-800 border border-rose-300">
                  {contradictions.length} Conflict{contradictions.length === 1 ? '' : 's'}
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Detected Contradictions (only rendered when supplied by backend) */}
      {contradictions.length > 0 && (
        <div className="rounded-2xl border border-rose-300 bg-rose-50/70 p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertOctagon className="h-5 w-5 text-[#E11D48]" aria-hidden="true" />
              <h3 className="text-base font-bold text-rose-950">
                Detected Contradictions ({contradictions.length})
              </h3>
            </div>
            <span className="rounded-full border border-rose-300 bg-white px-2.5 py-0.5 text-xs font-semibold text-[#E11D48]">
              Action required before coding
            </span>
          </div>
          <div className="space-y-3">
            {contradictions.map((c, idx) => (
              <div key={c.id || idx} className="rounded-xl border border-rose-200 bg-white p-4 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded bg-[#E11D48] px-2 py-0.5 text-xs font-bold text-white">
                    {c.id || `C${idx + 1}`}
                  </span>
                  <h4 className="text-sm font-bold text-[#111827]">{c.title || 'Conflicting requirements'}</h4>
                  {c.severity && (
                    <span className="rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                      {c.severity}
                    </span>
                  )}
                  {c.verificationStatus && (
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                        c.verificationStatus === 'VERIFIED'
                          ? 'border-green-200 bg-green-50 text-[#16A34A]'
                          : 'border-amber-200 bg-amber-50 text-[#D97706]'
                      }`}
                    >
                      {c.verificationStatus === 'VERIFIED'
                        ? 'Both quotes verified'
                        : 'Partial quote match'}
                    </span>
                  )}
                </div>
                {c.description && <p className="text-sm text-slate-700">{c.description}</p>}
                {Array.isArray(c.conflictingStatements) && c.conflictingStatements.length > 0 && (
                  <ul className="space-y-1 border-l-2 border-rose-300 pl-3 text-xs italic text-slate-700">
                    {c.conflictingStatements.map((stmt, sIdx) => (
                      <li key={sIdx}>“{stmt}”</li>
                    ))}
                  </ul>
                )}
                {c.clarificationQuestion && (
                  <p className="rounded-lg bg-indigo-50/60 px-3 py-2 text-xs text-[#111827]">
                    <strong className="text-[#4F46E5]">Ask client:</strong> {c.clarificationQuestion}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* AI Suggested Requirements (strictly separate from client-confirmed requirements) */}
      {suggestedRequirements.length > 0 && (
        <div className="rounded-2xl border border-violet-200 bg-violet-50/40 p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Lightbulb className="h-5 w-5 text-[#7C3AED]" aria-hidden="true" />
              <div>
                <h3 className="text-base font-bold text-[#111827]">
                  AI Suggested Requirements ({suggestedRequirements.length})
                </h3>
                <p className="text-xs text-[#64748B]">
                  Inferred ideas NOT requested by the client. Review locally before adding to scope.
                </p>
              </div>
            </div>
            <span className="rounded-full border border-violet-300 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#7C3AED]">
              AI Suggestion — Not Confirmed
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {suggestedRequirements.map((sug, idx) => {
              const sugId = sug.id || `S${idx + 1}`;
              const decision = suggestionDecisions[sugId] || '';
              return (
                <div
                  key={sugId}
                  className={`flex flex-col justify-between gap-3 rounded-xl border bg-white p-4 ${
                    decision === 'ACCEPT'
                      ? 'border-green-300 ring-1 ring-green-200'
                      : decision === 'REJECT'
                        ? 'border-slate-200 opacity-70'
                        : decision === 'CLARIFY'
                          ? 'border-amber-300 ring-1 ring-amber-200'
                          : 'border-violet-200'
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-[#7C3AED] px-2 py-0.5 text-xs font-bold text-white">
                        {sugId}
                      </span>
                      <span className="rounded-full border border-violet-200 bg-violet-50 px-2 py-0.5 text-[10px] font-semibold text-[#7C3AED]">
                        AI Suggestion
                      </span>
                      {sug.category && (
                        <span className="rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-700">
                          {sug.category}
                        </span>
                      )}
                      {sug.priority && (
                        <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                          {sug.priority}
                        </span>
                      )}
                    </div>
                    <h4
                      className={`text-sm font-bold text-[#111827] ${
                        decision === 'REJECT' ? 'line-through text-slate-500' : ''
                      }`}
                    >
                      {sug.title}
                    </h4>
                    {sug.rationale && (
                      <p className="text-xs leading-relaxed text-slate-600">{sug.rationale}</p>
                    )}
                  </div>

                  {onSetSuggestionDecision && (
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                      <span className="text-[11px] font-medium text-[#64748B]">
                        {decision
                          ? `Local choice: ${decision === 'ACCEPT' ? 'Accepted for discussion' : decision === 'CLARIFY' ? 'Ask client' : 'Dismissed'}`
                          : 'Not yet triaged'}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {[
                          { key: 'ACCEPT', label: 'Accept', activeClass: 'bg-[#16A34A] text-white border-[#16A34A]' },
                          { key: 'CLARIFY', label: 'Clarify', activeClass: 'bg-[#D97706] text-white border-[#D97706]' },
                          { key: 'REJECT', label: 'Reject', activeClass: 'bg-slate-700 text-white border-slate-700' },
                        ].map((btn) => (
                          <button
                            key={btn.key}
                            type="button"
                            onClick={() => onSetSuggestionDecision(sugId, btn.key)}
                            aria-pressed={decision === btn.key}
                            className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition focus:outline-none focus:ring-2 focus:ring-indigo-400 ${
                              decision === btn.key
                                ? btn.activeClass
                                : 'border-slate-200 bg-[#F8FAFC] text-slate-700 hover:border-indigo-300'
                            }`}
                          >
                            {btn.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Do Not Assume & Developer Risks (only rendered when supplied by backend) */}
      {(doNotAssume.length > 0 || developerRisks.length > 0) && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {doNotAssume.length > 0 && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50/40 p-5 space-y-2.5">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-[#D97706]" aria-hidden="true" />
                <h3 className="text-sm font-bold text-[#111827]">
                  Do Not Assume ({doNotAssume.length})
                </h3>
              </div>
              <ul className="space-y-1.5 text-sm text-slate-700 list-disc pl-5">
                {doNotAssume.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
          )}

          {developerRisks.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2.5">
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-[#7C3AED]" aria-hidden="true" />
                <h3 className="text-sm font-bold text-[#111827]">
                  Developer Risks ({developerRisks.length})
                </h3>
              </div>
              <ul className="space-y-2">
                {developerRisks.map((rk, idx) => (
                  <li key={rk.id || idx} className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-[#111827]">{rk.title}</span>
                      {rk.severity && (
                        <span className="rounded-full border border-violet-200 bg-violet-50 px-2 py-0.5 text-[10px] font-semibold text-[#7C3AED]">
                          {rk.severity}
                        </span>
                      )}
                    </div>
                    {rk.detail && <p className="mt-1 text-slate-600">{rk.detail}</p>}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Dynamic Counts Summary Grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4" role="group" aria-label="Requirement status summary">
        <button
          type="button"
          onClick={() => onFilterChange('ALL')}
          className={`rounded-xl border p-4 text-left transition focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
            activeFilter === 'ALL'
              ? 'border-[#4F46E5] bg-[#4F46E5] text-white shadow-xs'
              : 'border-slate-200 bg-white text-[#111827] hover:border-indigo-300'
          }`}
          aria-pressed={activeFilter === 'ALL'}
        >
          <p
            className={`text-xs font-semibold uppercase tracking-wider ${
              activeFilter === 'ALL' ? 'text-indigo-100' : 'text-[#64748B]'
            }`}
          >
            Total
          </p>
          <p className="mt-1.5 text-3xl font-bold tabular-nums">{counts.ALL}</p>
          <p
            className={`mt-1 text-xs ${
              activeFilter === 'ALL' ? 'text-indigo-100' : 'text-[#64748B]'
            }`}
          >
            All requirements
          </p>
        </button>

        {STATUS_ORDER.map((statusKey) => {
          const meta = STATUS_META[statusKey];
          const Icon = CATEGORY_ICONS[statusKey];
          const isActive = activeFilter === statusKey;
          return (
            <button
              key={statusKey}
              type="button"
              onClick={() => onFilterChange(statusKey)}
              className={`rounded-xl border p-4 text-left transition focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                meta.metricBgClass
              } ${isActive ? 'ring-2 ring-[#4F46E5] shadow-xs' : ''}`}
              aria-pressed={isActive}
            >
              <div className="flex items-center justify-between gap-2">
                <p className={`text-xs font-semibold uppercase tracking-wider ${meta.metricTextClass}`}>
                  {meta.label}
                </p>
                <Icon className={`h-4 w-4 ${meta.metricTextClass}`} aria-hidden="true" />
              </div>
              <p className={`mt-1.5 text-3xl font-bold tabular-nums ${meta.metricTextClass}`}>
                {counts[statusKey]}
              </p>
              <p className="mt-1 text-xs text-[#64748B]">
                {counts.ALL > 0 ? `${Math.round((counts[statusKey] / counts.ALL) * 100)}% of total` : '0% of total'}
              </p>
            </button>
          );
        })}
      </div>

      {/* Original Client Request (Always identifiable and read-only) */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-xs">
        <button
          type="button"
          onClick={() => setShowOriginalRequest((prev) => !prev)}
          className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-indigo-500 sm:px-5"
          aria-expanded={showOriginalRequest}
        >
          <div className="flex flex-wrap items-center gap-2">
            <FileText className="h-4 w-4 text-[#4F46E5]" aria-hidden="true" />
            <span className="text-sm font-semibold text-[#111827]">Original Client Request</span>
            <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
              <Lock className="h-3 w-3" aria-hidden="true" />
              Unchanged source
            </span>
          </div>
          {showOriginalRequest ? (
            <ChevronUp className="h-4 w-4 text-slate-500" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4 text-slate-500" aria-hidden="true" />
          )}
        </button>
        {showOriginalRequest && (
          <div className="border-t border-slate-200 bg-[#F8FAFC] px-4 py-3.5 sm:px-5">
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
              {analysis.originalRequest?.trim() || 'No original request text recorded.'}
            </p>
          </div>
        )}
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Filter requirements by status">
        {[
          { key: 'ALL', label: `All (${counts.ALL})` },
          { key: 'CONFIRMED', label: `Confirmed (${counts.CONFIRMED})` },
          { key: 'UNCLEAR', label: `Unclear (${counts.UNCLEAR})` },
          { key: 'MISSING', label: `Missing (${counts.MISSING})` },
        ].map((tab) => {
          const isSelected = activeFilter === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => onFilterChange(tab.key)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition focus:outline-none focus:ring-2 focus:ring-indigo-500 sm:text-sm ${
                isSelected
                  ? 'bg-[#4F46E5] text-white shadow-xs'
                  : 'border border-slate-200 bg-white text-slate-700 hover:border-indigo-300 hover:text-[#4F46E5]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Global empty state when backend returns empty requirements array */}
      {requirements.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center">
          <p className="text-base font-semibold text-[#111827]">
            No requirements were returned for this request
          </p>
          <p className="mx-auto mt-1 max-w-md text-sm text-[#64748B]">
            The backend completed successfully with an empty requirements list. Try providing more project detail or review the clarification questions and deliverables.
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          {visibleStatuses.map((statusKey) => {
            const meta = STATUS_META[statusKey];
            const Icon = CATEGORY_ICONS[statusKey];
            const groupItems = requirements.filter((r) => r.status === statusKey);

            return (
              <div key={statusKey} className="space-y-3" id={`section-${statusKey.toLowerCase()}`}>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border ${meta.sectionAccentClass}`}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div>
                      <h3 className="text-base font-bold text-[#111827] sm:text-lg">
                        {meta.heading}{' '}
                        <span className="ml-1 text-sm font-semibold tabular-nums text-[#64748B]">
                          ({groupItems.length})
                        </span>
                      </h3>
                      <p className="text-xs text-[#64748B]">{meta.shortDesc}</p>
                    </div>
                  </div>
                </div>

                {groupItems.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 bg-white px-4 py-5 text-sm text-[#64748B]">
                    {meta.emptyMessage}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                    {groupItems.map((req) => (
                      <RequirementCard
                        key={req.id}
                        requirement={req}
                        onUpdate={onUpdateRequirement}
                      />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
