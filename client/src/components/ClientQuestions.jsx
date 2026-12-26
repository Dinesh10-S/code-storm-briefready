import React, { useState } from 'react';
import { MessageSquareQuote, Pencil, Check, Link2 } from 'lucide-react';
import { STATUS_META } from '../utils/statusConfig';

export default function ClientQuestions({ questions, requirements, onUpdateQuestion }) {
  const [editingId, setEditingId] = useState(null);

  const reqStatusMap = new Map(
    (Array.isArray(requirements) ? requirements : []).map((r) => [r.id, r.status])
  );

  const items = Array.isArray(questions) ? questions : [];

  return (
    <section
      aria-labelledby="client-questions-heading"
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6"
    >
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-[#4F46E5]">
            <MessageSquareQuote className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2
              id="client-questions-heading"
              className="text-lg font-bold tracking-tight text-[#111827]"
            >
              Clarification Questions{' '}
              <span className="ml-1 text-sm font-semibold tabular-nums text-[#64748B]">
                ({items.length})
              </span>
            </h2>
            <p className="text-xs text-[#64748B] sm:text-sm">
              Questions to send to the client to resolve unclear and missing scope items.
            </p>
          </div>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 bg-[#F8FAFC] px-4 py-6 text-center text-sm text-[#64748B]">
          No clarification questions were returned for this request.
        </div>
      ) : (
        <ul className="space-y-3">
          {items.map((item) => {
            const isEditing = editingId === item.id;
            const relatedIds = Array.isArray(item.relatedRequirementIds)
              ? item.relatedRequirementIds
              : [];
            const reasonText = item.whyItMatters || item.reason;

            return (
              <li
                key={item.id}
                className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5 transition hover:border-slate-300 sm:p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 flex-1 items-start gap-2.5">
                    <span className="mt-0.5 shrink-0 rounded-md bg-indigo-100 px-2 py-0.5 text-xs font-bold tabular-nums text-[#4F46E5]">
                      {item.id}
                    </span>

                    <div className="min-w-0 flex-1">
                      {isEditing ? (
                        <div>
                          <label htmlFor={`question-input-${item.id}`} className="sr-only">
                            Edit question {item.id}
                          </label>
                          <textarea
                            id={`question-input-${item.id}`}
                            rows={2}
                            value={item.question}
                            onChange={(event) =>
                              onUpdateQuestion(item.id, event.target.value)
                            }
                            className="w-full resize-y rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#111827] focus:border-[#4F46E5] focus:outline-none focus:ring-2 focus:ring-indigo-200"
                            placeholder="Enter clarification question"
                          />
                        </div>
                      ) : (
                        <p className="text-sm leading-relaxed text-[#111827]">
                          {item.question?.trim() || 'Untitled question'}
                        </p>
                      )}

                      {reasonText && (
                        <p className="mt-1.5 text-xs text-[#64748B]">
                          <strong className="text-slate-700">Why it matters:</strong> {reasonText}
                        </p>
                      )}

                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        {relatedIds.length > 0 && (
                          <>
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#64748B]">
                              <Link2 className="h-3 w-3" aria-hidden="true" />
                              Related:
                            </span>
                            {relatedIds.map((reqId) => {
                              const status = reqStatusMap.get(reqId);
                              const meta = status ? STATUS_META[status] : null;
                              return (
                                <span
                                  key={reqId}
                                  title={status ? `${reqId} (${status})` : reqId}
                                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                                    meta
                                      ? meta.badgeClass
                                      : 'border-slate-200 bg-white text-slate-600'
                                  }`}
                                >
                                  {meta && (
                                    <span
                                      className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`}
                                      aria-hidden="true"
                                    />
                                  )}
                                  {reqId}
                                </span>
                              );
                            })}
                          </>
                        )}

                        {item.priority && (
                          <span className="rounded-full border border-violet-200 bg-violet-50 px-2 py-0.5 text-[11px] font-semibold text-[#7C3AED]">
                            Priority: {item.priority}
                          </span>
                        )}

                        {typeof item.resolved === 'boolean' && (
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                              item.resolved
                                ? 'border-green-200 bg-green-50 text-[#16A34A]'
                                : 'border-amber-200 bg-amber-50 text-[#D97706]'
                            }`}
                          >
                            {item.resolved ? 'Resolved' : 'Unresolved'}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setEditingId(isEditing ? null : item.id)}
                    aria-label={isEditing ? `Save question ${item.id}` : `Edit question ${item.id}`}
                    className={`inline-flex shrink-0 items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                      isEditing
                        ? 'border-indigo-300 bg-indigo-50 text-[#4F46E5] hover:bg-indigo-100'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                    }`}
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
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
