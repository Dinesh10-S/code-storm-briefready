import React, { useEffect, useRef } from 'react';
import { Check } from 'lucide-react';
import { WORKFLOW_STAGES, getStageForRoute } from '../../utils/workflowHelpers';

export default function WorkflowStepper({
  activeRoute,
  completedStages = {},
  onNavigate,
}) {
  const currentStageId = getStageForRoute(activeRoute);
  const activeStepRef = useRef(null);

  useEffect(() => {
    const el = activeStepRef.current;
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [currentStageId, activeRoute]);

  return (
    <nav
      aria-label="Five-stage guided project workflow"
      className="border-b border-slate-200 bg-white/80 px-4 py-2.5 sm:px-6 lg:px-8"
    >
      <ol className="mx-auto flex max-w-7xl items-center gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {WORKFLOW_STAGES.map((stage, idx) => {
          const isCurrent = stage.id === currentStageId;
          const isDone = Boolean(completedStages[stage.id]);

          return (
            <li key={stage.id} className="flex shrink-0 items-center gap-2">
              <button
                ref={isCurrent ? activeStepRef : null}
                type="button"
                onClick={() => onNavigate(stage.route)}
                title={stage.shortDesc}
                aria-current={isCurrent ? 'step' : undefined}
                className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold transition focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                  isCurrent
                    ? 'border-[#4F46E5] bg-indigo-50 text-[#4F46E5]'
                    : isDone
                      ? 'border-green-200 bg-green-50/70 text-[#16A34A] hover:bg-green-50'
                      : 'border-slate-200 bg-[#F8FAFC] text-[#64748B] hover:border-slate-300 hover:text-[#111827]'
                }`}
              >
                <span
                  className={`flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold tabular-nums ${
                    isCurrent
                      ? 'bg-[#4F46E5] text-white'
                      : isDone
                        ? 'bg-[#16A34A] text-white'
                        : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {isDone && !isCurrent ? (
                    <Check className="h-2.5 w-2.5" aria-hidden="true" />
                  ) : (
                    stage.step
                  )}
                </span>
                <span className="whitespace-nowrap">{stage.label}</span>
              </button>

              {idx < WORKFLOW_STAGES.length - 1 && (
                <span className="text-slate-300 select-none" aria-hidden="true">
                  /
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
