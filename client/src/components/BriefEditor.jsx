import React, { useMemo, useState } from 'react';
import {
  Copy,
  Check,
  FileEdit,
  Eye,
  AlertCircle,
  Lock,
} from 'lucide-react';
import { formatBriefForCopy, copyTextToClipboard } from '../utils/briefFormatter';

export default function BriefEditor({
  analysis,
  onUpdateSummary,
}) {
  const [viewMode, setViewMode] = useState('edit'); // 'edit' | 'preview'
  const [copyState, setCopyState] = useState('idle'); // 'idle' | 'copied' | 'error'
  const [copyError, setCopyError] = useState('');

  const formattedBrief = useMemo(() => formatBriefForCopy(analysis), [analysis]);

  const requirements = Array.isArray(analysis.requirements) ? analysis.requirements : [];
  const confirmedCount = requirements.filter((r) => r.status === 'CONFIRMED').length;
  const unclearCount = requirements.filter((r) => r.status === 'UNCLEAR').length;
  const missingCount = requirements.filter((r) => r.status === 'MISSING').length;
  const deliverables = Array.isArray(analysis.deliverables) ? analysis.deliverables : [];
  const completedDeliverables = deliverables.filter((d) => d.done).length;

  const handleCopy = async () => {
    setCopyError('');
    try {
      await copyTextToClipboard(formattedBrief);
      setCopyState('copied');
      setTimeout(() => {
        setCopyState('idle');
      }, 2500);
    } catch (err) {
      setCopyState('error');
      setCopyError(err?.message || 'Unable to copy brief. Please select and copy from Preview.');
    }
  };

  return (
    <section
      id="final-brief-editor"
      aria-labelledby="brief-editor-heading"
      className="scroll-mt-24 rounded-2xl border border-navy-200/80 bg-white shadow-sm ring-1 ring-navy-900/5"
    >
      {/* Header Banner */}
      <div className="flex flex-col gap-4 rounded-t-2xl border-b border-slate-200 bg-navy-900 px-5 py-5 text-white sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <span className="mb-1.5 inline-flex items-center gap-1.5 rounded-full border border-teal-400/40 bg-teal-500/15 px-2.5 py-0.5 text-xs font-semibold text-teal-300">
            Step 3 of 3
          </span>
          <h2 id="brief-editor-heading" className="text-xl font-bold tracking-tight">
            Editable Project Brief
          </h2>
          <p className="mt-1 text-xs text-slate-300 sm:text-sm">
            Refine the summary and copy the final brief with all edited requirements, original evidence, questions, and checklist states.
          </p>
        </div>

        <button
          type="button"
          onClick={handleCopy}
          className={`inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold shadow-sm transition focus:outline-none focus:ring-2 focus:ring-teal-300 focus:ring-offset-2 focus:ring-offset-navy-900 sm:w-auto ${
            copyState === 'copied'
              ? 'bg-emerald-500 text-white hover:bg-emerald-500'
              : 'bg-teal-500 text-navy-950 hover:bg-teal-400'
          }`}
        >
          {copyState === 'copied' ? (
            <>
              <Check className="h-4 w-4" aria-hidden="true" />
              <span>Copied Brief!</span>
            </>
          ) : (
            <>
              <Copy className="h-4 w-4" aria-hidden="true" />
              <span>Copy Brief</span>
            </>
          )}
        </button>
      </div>

      {/* Mode Switcher + Snapshot */}
      <div className="flex flex-col gap-3 border-b border-slate-200 bg-slate-50 px-5 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="inline-flex w-fit shrink-0 rounded-lg border border-slate-200 bg-white p-1" role="tablist" aria-label="Brief editor view mode">
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'edit'}
            onClick={() => setViewMode('edit')}
            className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition focus:outline-none focus:ring-2 focus:ring-teal-500 ${
              viewMode === 'edit'
                ? 'bg-navy-900 text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-navy-900'
            }`}
          >
            <FileEdit className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Edit Summary
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'preview'}
            onClick={() => setViewMode('preview')}
            className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition focus:outline-none focus:ring-2 focus:ring-teal-500 ${
              viewMode === 'preview'
                ? 'bg-navy-900 text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-navy-900'
            }`}
          >
            <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="sm:hidden">Preview</span>
            <span className="hidden sm:inline">Copy Output Preview</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-medium tabular-nums">
          <span className="rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-teal-800">
            {confirmedCount} Confirmed
          </span>
          <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-amber-800">
            {unclearCount} Unclear
          </span>
          <span className="rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-rose-800">
            {missingCount} Missing
          </span>
          <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-navy-800">
            {completedDeliverables}/{deliverables.length} Deliverables
          </span>
        </div>
      </div>

      <div className="p-5 sm:p-6">
        {copyError && (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
            <span>{copyError}</span>
          </div>
        )}

        {viewMode === 'edit' ? (
          <div className="space-y-4">
            <div>
              <label
                htmlFor="brief-summary-textarea"
                className="mb-1.5 block text-sm font-semibold text-navy-900"
              >
                Project Summary
              </label>
              <textarea
                id="brief-summary-textarea"
                rows={4}
                value={analysis.summary}
                onChange={(event) => onUpdateSummary(event.target.value)}
                placeholder="Write a concise summary of the client project scope, goals, and key constraints..."
                className="w-full resize-y rounded-xl border border-slate-300 bg-slate-50/70 px-4 py-3 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 transition focus:border-teal-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-200 sm:text-[15px]"
              />
              <p className="mt-1.5 flex items-center gap-1.5 text-xs text-slate-500">
                <Lock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                Changes to summary, requirements, questions, and deliverables automatically sync to the Copy Brief output. Original client request and evidence stay untouched.
              </p>
            </div>
          </div>
        ) : (
          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Exact text copied by “Copy Brief”
              </span>
              <span className="text-xs text-slate-500 tabular-nums">
                {formattedBrief.length} characters
              </span>
            </div>
            <pre className="max-h-[460px] overflow-auto rounded-xl border border-slate-200 bg-slate-950 p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap text-slate-100 sm:text-[13px]">
              {formattedBrief}
            </pre>
          </div>
        )}
      </div>
    </section>
  );
}
