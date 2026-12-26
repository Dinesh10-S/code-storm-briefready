import React, { useState } from 'react';
import { ListChecks, Pencil, Check } from 'lucide-react';

export default function DeliverablesChecklist({
  deliverables,
  onToggleDeliverable,
  onUpdateDeliverableTitle,
}) {
  const [editingId, setEditingId] = useState(null);
  const items = Array.isArray(deliverables) ? deliverables : [];
  const completedCount = items.filter((item) => item.done).length;
  const remainingCount = items.length - completedCount;
  const progressPercent = items.length > 0 ? Math.round((completedCount / items.length) * 100) : 0;

  return (
    <section
      aria-labelledby="deliverables-checklist-heading"
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6"
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-[#4F46E5]">
            <ListChecks className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2
              id="deliverables-checklist-heading"
              className="text-lg font-bold tracking-tight text-[#111827]"
            >
              Deliverables Checklist
            </h2>
            <p className="text-xs text-[#64748B] sm:text-sm">
              Track completion and refine deliverable titles before copying the brief.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold tabular-nums">
          <span className="rounded-full border border-green-200 bg-green-50 px-3 py-1 text-[#16A34A]">
            {completedCount} completed
          </span>
          <span className="rounded-full border border-slate-200 bg-[#F8FAFC] px-3 py-1 text-slate-700">
            {remainingCount} remaining
          </span>
        </div>
      </div>

      {items.length > 0 && (
        <div className="mb-4">
          <div
            className="h-2 w-full overflow-hidden rounded-full bg-slate-100"
            role="progressbar"
            aria-valuenow={progressPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Deliverables completion progress"
          >
            <div
              className="h-full rounded-full bg-[#4F46E5] transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <div className="mt-1.5 flex items-center justify-between text-[11px] font-medium tabular-nums text-[#64748B]">
            <span>
              {completedCount} of {items.length} done
            </span>
            <span>{progressPercent}% complete</span>
          </div>
        </div>
      )}

      {items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 bg-[#F8FAFC] px-4 py-6 text-center text-sm text-[#64748B]">
          No deliverables were returned for this request.
        </div>
      ) : (
        <ul className="space-y-2.5">
          {items.map((item) => {
            const isEditing = editingId === item.id;

            return (
              <li
                key={item.id}
                className={`flex items-start gap-3 rounded-xl border p-3 transition sm:p-3.5 ${
                  item.done
                    ? 'border-green-200 bg-green-50/40'
                    : 'border-slate-200 bg-[#F8FAFC] hover:border-slate-300'
                }`}
              >
                <div className="flex flex-1 items-start gap-3">
                  <input
                    id={`deliverable-check-${item.id}`}
                    type="checkbox"
                    checked={Boolean(item.done)}
                    onChange={() => onToggleDeliverable(item.id)}
                    className="mt-1 h-4 w-4 shrink-0 cursor-pointer rounded border-slate-300 accent-[#4F46E5] focus:ring-2 focus:ring-indigo-500"
                  />

                  <div className="min-w-0 flex-1">
                    {isEditing ? (
                      <div>
                        <label htmlFor={`deliverable-title-${item.id}`} className="sr-only">
                          Edit deliverable {item.id}
                        </label>
                        <input
                          id={`deliverable-title-${item.id}`}
                          type="text"
                          value={item.title}
                          onChange={(event) =>
                            onUpdateDeliverableTitle(item.id, event.target.value)
                          }
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-[#111827] focus:border-[#4F46E5] focus:outline-none focus:ring-2 focus:ring-indigo-200"
                          placeholder="Enter deliverable title"
                        />
                      </div>
                    ) : (
                      <label
                        htmlFor={`deliverable-check-${item.id}`}
                        className={`flex cursor-pointer flex-wrap items-center gap-2 text-sm leading-relaxed ${
                          item.done ? 'text-[#64748B] line-through' : 'font-medium text-[#111827]'
                        }`}
                      >
                        <span className="inline-block rounded bg-slate-200/80 px-1.5 py-0.5 text-[11px] font-bold tabular-nums text-[#111827] no-underline">
                          {item.id}
                        </span>
                        <span>{item.title?.trim() || 'Untitled deliverable'}</span>
                      </label>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setEditingId(isEditing ? null : item.id)}
                  aria-label={
                    isEditing ? `Save deliverable ${item.id}` : `Edit deliverable ${item.id}`
                  }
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
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
