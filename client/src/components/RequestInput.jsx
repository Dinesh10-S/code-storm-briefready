import React from 'react';
import {
  AlertCircle,
  Loader2,
  Sparkles,
  Trash2,
  RefreshCw,
  X,
} from 'lucide-react';
import { PROJECT_TYPES } from '../utils/statusConfig';
import { MAX_REQUEST_TEXT_CHARS } from '../services/api';

const SAMPLE_PROMPTS = [
  {
    label: 'Bakery website',
    projectType: 'Website',
    text: 'We run a local bakery called Sweet Crust and need a modern website before Diwali. Customers should browse cakes and pastries, check prices, and place pickup orders. Maybe online payments too, not sure yet. It must look great on phones.',
  },
  {
    label: 'Contradictory brief',
    projectType: 'Website',
    text: 'We want a completely public website where anyone on Google can browse every page and article without signing up. Also, for security, all pages on the site must require users to log in before viewing any content.',
  },
  {
    label: 'Vague business app',
    projectType: 'Business application',
    text: 'I need an app for my growing business to handle everything better for my team and customers. Something fast, modern, and easy to use. Let me know cost and how soon you can finish.',
  },
  {
    label: 'Portfolio website',
    projectType: 'Website',
    text: 'Build a personal portfolio website for a product designer with Home, Work (6 case studies with image galleries and outcomes), About, and a Contact form sending emails to me. Use a minimal white and charcoal theme, mobile responsive, SEO metadata, and launch on Vercel within 3 weeks.',
  },
];

export default function RequestInput({
  value,
  onChange,
  projectType = 'Website',
  onProjectTypeChange,
  onSubmit,
  onCancel,
  onClear,
  isLoading,
  validationError,
  apiError,
  hasResults,
}) {
  const wordCount = value.trim() ? value.trim().split(/\s+/).length : 0;
  const charCount = value.length;
  const isOverLimit = charCount > MAX_REQUEST_TEXT_CHARS;
  const isNearLimit = charCount > MAX_REQUEST_TEXT_CHARS * 0.85;

  const handleKeyDown = (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter' && !isLoading) {
      event.preventDefault();
      onSubmit();
    }
  };

  return (
    <section
      aria-labelledby="request-input-heading"
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-7"
    >
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-[#4F46E5]">
            Requirement Discovery
          </span>
          <h2
            id="request-input-heading"
            className="text-xl font-bold tracking-tight text-[#111827] sm:text-2xl"
          >
            {hasResults ? 'Run Another Client Request Analysis' : 'Analyze a Client Project Request'}
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-[#64748B]">
            Paste any client email, chat transcript, or brief below. BriefReady calls{' '}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-700">
              POST /api/analyze
            </code>{' '}
            to separate <span className="font-semibold text-[#16A34A]">Confirmed</span>,{' '}
            <span className="font-semibold text-[#D97706]">Unclear</span>, and{' '}
            <span className="font-semibold text-[#E11D48]">Missing</span> requirements with exact source evidence.
          </p>
        </div>

        <div className="hidden items-center gap-2 text-xs text-[#64748B] lg:flex">
          <kbd className="rounded border border-slate-300 bg-slate-100 px-1.5 py-0.5 font-sans font-medium text-slate-700">
            Ctrl
          </kbd>
          <span>+</span>
          <kbd className="rounded border border-slate-300 bg-slate-100 px-1.5 py-0.5 font-sans font-medium text-slate-700">
            Enter
          </kbd>
          <span>to analyze</span>
        </div>
      </div>

      {/* Project type metadata selector (session label only; preserves POST /api/analyze contract) & starter prompts */}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-[#64748B]">Sample requests:</span>
          {SAMPLE_PROMPTS.map((sample) => (
            <button
              key={sample.label}
              type="button"
              disabled={isLoading}
              onClick={() => {
                onChange(sample.text);
                if (onProjectTypeChange && sample.projectType) {
                  onProjectTypeChange(sample.projectType);
                }
              }}
              className="rounded-full border border-slate-200 bg-[#F8FAFC] px-3 py-1 text-xs font-medium text-[#111827] transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-[#4F46E5] focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {sample.label}
            </button>
          ))}
        </div>

        {onProjectTypeChange && (
          <div className="flex items-center gap-2">
            <label
              htmlFor="project-type-select"
              className="text-xs font-medium text-[#64748B] whitespace-nowrap"
            >
              Project type:
            </label>
            <select
              id="project-type-select"
              value={projectType}
              disabled={isLoading}
              onChange={(event) => onProjectTypeChange(event.target.value)}
              className="rounded-lg border border-slate-200 bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-medium text-[#111827] focus:border-[#4F46E5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-200 disabled:opacity-60"
            >
              {PROJECT_TYPES.map((typeOption) => (
                <option key={typeOption} value={typeOption}>
                  {typeOption}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit();
        }}
        noValidate
      >
        <label htmlFor="client-request-textarea" className="sr-only">
          Client project request
        </label>
        <div className="relative">
          <textarea
            id="client-request-textarea"
            name="requestText"
            rows={hasResults ? 4 : 6}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isLoading}
            aria-invalid={Boolean(validationError)}
            aria-describedby={validationError ? 'request-validation-error' : 'request-helper-text'}
            placeholder="Paste the client's raw request here — e.g. 'We need a website for our bakery with online ordering, mobile support, and maybe payments before next month...'"
            className={`w-full resize-y rounded-xl border bg-[#F8FAFC] px-4 py-3.5 text-sm leading-relaxed text-[#111827] placeholder:text-slate-400 transition focus:bg-white focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:opacity-70 sm:text-[15px] ${
              validationError
                ? 'border-rose-400 focus:border-[#E11D48] focus:ring-rose-200'
                : 'border-slate-300 focus:border-[#4F46E5] focus:ring-indigo-200'
            }`}
          />
        </div>

        <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div id="request-helper-text" className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#64748B]">
            <span
              className={`tabular-nums ${
                isOverLimit
                  ? 'font-semibold text-[#E11D48]'
                  : isNearLimit
                    ? 'font-medium text-[#D97706]'
                    : ''
              }`}
            >
              {wordCount} {wordCount === 1 ? 'word' : 'words'} · {charCount.toLocaleString()} / {MAX_REQUEST_TEXT_CHARS.toLocaleString()} chars
            </span>
            {value.length > 0 && !isLoading && (
              <button
                type="button"
                onClick={onClear}
                className="inline-flex items-center gap-1 font-medium text-[#64748B] transition hover:text-[#E11D48] focus:outline-none focus:underline"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Clear input
              </button>
            )}
          </div>

          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
            {isLoading && onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-300 sm:w-auto"
              >
                <X className="h-4 w-4" aria-hidden="true" />
                Cancel
              </button>
            )}
            <button
              type="submit"
              disabled={isLoading || isOverLimit}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#4F46E5] px-6 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:bg-indigo-400 sm:w-auto"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Analyzing Request…</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  <span>Analyze Request</span>
                </>
              )}
            </button>
          </div>
        </div>

        {validationError && (
          <div
            id="request-validation-error"
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-[#E11D48]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{validationError}</span>
          </div>
        )}

        {apiError && (
          <div
            role="alert"
            className="mt-4 flex flex-col gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3.5 text-sm text-rose-900 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#E11D48]" aria-hidden="true" />
              <div>
                <p className="font-semibold text-rose-900">Unable to complete analysis</p>
                <p className="mt-0.5 text-rose-800">{apiError}</p>
              </div>
            </div>
            <button
              type="submit"
              disabled={isLoading}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#E11D48] transition hover:bg-rose-100 focus:outline-none focus:ring-2 focus:ring-rose-400 disabled:opacity-50"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry
            </button>
          </div>
        )}
      </form>
    </section>
  );
}
