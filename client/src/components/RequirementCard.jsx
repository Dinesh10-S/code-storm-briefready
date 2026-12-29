import React, { useState } from 'react';
import {
  CheckCircle2,
  HelpCircle,
  AlertTriangle,
  Quote,
  Pencil,
  Check,
  Lock,
  Copy,
} from 'lucide-react';
import { PRIORITY_META, STATUS_META } from '../utils/statusConfig';
import { copyTextToClipboard } from '../utils/briefFormatter';

const STATUS_ICONS = {
  CONFIRMED: CheckCircle2,
  UNCLEAR: HelpCircle,
  MISSING: AlertTriangle,
};

export default function RequirementCard({ requirement, onUpdate }) {
  const [isEditing, setIsEditing] = useState(false);
  const [copiedQuote, setCopiedQuote] = useState(false);
  const meta = STATUS_META[requirement.status] || STATUS_META.UNCLEAR;
  const StatusIcon = STATUS_ICONS[requirement.status] || HelpCircle;
  const hasEvidence = Boolean(requirement.evidence && requirement.evidence.trim());
  const priorityMeta = requirement.priority ? PRIORITY_META[requirement.priority] : null;
  const verificationStatus =
    requirement.verification && typeof requirement.verification === 'object'
      ? requirement.verification.status
      : null;

  const handleCopyQuote = async () => {
    const text = `[${requirement.id}] ${requirement.title || 'Requirement'} (${requirement.status})${
      hasEvidence ? ` — Evidence: "${requirement.evidence.trim()}"` : ''
    }`;
    try {
      await copyTextToClipboard(text);
      setCopiedQuote(true);
      setTimeout(() => setCopiedQuote(false), 1800);
    } catch {
      // ignore if clipboard blocked
    }
  };

  const handleTitleChange = (event) => {
    onUpdate(requirement.id, { title: event.target.value });
  };

  const handleReasonChange = (event) => {
    onUpdate(requirement.id, { reason: event.target.value });
  };

  return (
    <article
      className={`rounded-xl border border-slate-200 border-l-4 ${meta.cardBorderClass} bg-white p-4 shadow-xs transition hover:shadow-sm sm:p-5`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-md bg-[#111827] px-2 py-0.5 text-xs font-semibold tabular-nums text-white">
            {requirement.id}
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.badgeClass}`}
          >
            <StatusIcon className="h-3.5 w-3.5" aria-hidden="true" />
            {requirement.status}
          </span>
          {requirement.priority && (
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                priorityMeta ? priorityMeta.badgeClass : 'border-slate-200 bg-slate-100 text-slate-700'
              }`}
            >
              Priority: {priorityMeta ? priorityMeta.label : requirement.priority}
            </span>
          )}
          {requirement.confidence && (
            <span
              className="inline-flex items-center rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#4F46E5]"
              title="AI classification confidence"
            >
              {requirement.confidence} confidence
            </span>
          )}
          {requirement.missingType && requirement.status === 'MISSING' && (
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                requirement.missingType === 'ESSENTIAL'
                  ? 'border-rose-200 bg-rose-50 text-rose-700'
                  : 'border-slate-200 bg-slate-50 text-slate-600'
              }`}
              title="Whether this unanswered decision blocks initial scoping"
            >
              {requirement.missingType === 'ESSENTIAL' ? 'Essential decision' : 'Optional detail'}
            </span>
          )}
          {requirement.category && (
            <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700">
              {requirement.category}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleCopyQuote}
            title="Copy requirement ID, status, and evidence quote"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-100 hover:text-[#111827] focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            {copiedQuote ? (
              <>
                <Check className="h-3 w-3 text-[#16A34A]" aria-hidden="true" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" aria-hidden="true" />
                <span className="hidden sm:inline">Quote</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setIsEditing((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
              isEditing
                ? 'border-indigo-300 bg-indigo-50 text-[#4F46E5] hover:bg-indigo-100'
                : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-slate-100'
            }`}
            aria-expanded={isEditing}
          >
            {isEditing ? (
              <>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                Done
              </>
            ) : (
              <>
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                Edit
              </>
            )}
          </button>
        </div>
      </div>

      {/* Title & Explanation (editable without altering AI status classification) */}
      <div className="mt-3 space-y-3">
        {isEditing ? (
          <>
            <div>
              <label
                htmlFor={`req-title-${requirement.id}`}
                className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[#64748B]"
              >
                Requirement Title
              </label>
              <input
                id={`req-title-${requirement.id}`}
                type="text"
                value={requirement.title}
                onChange={handleTitleChange}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-[#111827] focus:border-[#4F46E5] focus:outline-none focus:ring-2 focus:ring-indigo-200"
                placeholder="Enter requirement title"
              />
            </div>

            <div>
              <label
                htmlFor={`req-reason-${requirement.id}`}
                className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[#64748B]"
              >
                Explanation
              </label>
              <textarea
                id={`req-reason-${requirement.id}`}
                rows={3}
                value={requirement.reason}
                onChange={handleReasonChange}
                className="w-full resize-y rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm leading-relaxed text-slate-700 focus:border-[#4F46E5] focus:outline-none focus:ring-2 focus:ring-indigo-200"
                placeholder="Explain why this requirement is classified this way"
              />
            </div>

            <p className="text-[11px] text-[#64748B]">
              Edits update your brief text only. Classification status (
              <span className="font-semibold">{requirement.status}</span>) and original evidence remain locked.
            </p>
          </>
        ) : (
          <>
            <h4 className="text-base font-semibold leading-snug text-[#111827]">
              {requirement.title?.trim() || 'Untitled requirement'}
            </h4>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                Explanation
              </p>
              <p className="mt-0.5 text-sm leading-relaxed text-slate-700">
                {requirement.reason?.trim() || 'No explanation provided.'}
              </p>
            </div>
            {requirement.whyItMatters && (
              <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs text-slate-700">
                <strong className="text-[#111827]">Why it matters:</strong> {requirement.whyItMatters}
              </div>
            )}
          </>
        )}
      </div>

      {/* Original client evidence (read-only & unmistakably preserved) */}
      <div className={`mt-4 rounded-lg border px-3.5 py-2.5 ${meta.evidenceBgClass}`}>
        <div className="mb-1 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
            <Quote className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
            Original Client Evidence
          </span>
          <span className="inline-flex items-center gap-1 text-[10px] font-medium text-[#64748B]">
            {requirement.evidenceQuality?.score !== undefined && (
              <span
                className="rounded border border-indigo-200 bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700"
                title="Transparent evidence score: exact/normalized quote, semantic relevance, explicitness, completeness, and unsupported inference penalties."
              >
                Evidence {requirement.evidenceQuality.score}/100
              </span>
            )}
            {verificationStatus === 'VERIFIED' ? (
              <span className="rounded bg-green-100 px-1.5 py-0.5 text-[10px] font-semibold text-[#16A34A]">
                Verified quote
              </span>
            ) : verificationStatus === 'UNVERIFIED' ? (
              <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-[#D97706]">
                Unverified quote
              </span>
            ) : null}
            <Lock className="h-3 w-3" aria-hidden="true" />
            Read-only
          </span>
        </div>
        {hasEvidence ? (
          <blockquote className="text-sm italic leading-relaxed text-[#111827]">
            “{requirement.evidence.trim()}”
          </blockquote>
        ) : (
          <p className="text-xs italic text-[#64748B]">
            No supporting evidence found in the original client request.
          </p>
        )}
      </div>
    </article>
  );
}
