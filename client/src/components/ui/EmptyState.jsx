import React from 'react';
import Button from './Button.jsx';

export default function EmptyState({
  icon: Icon,
  badge,
  title,
  description,
  primaryAction,
  secondaryAction,
  integrationNote,
}) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center shadow-xs sm:px-8">
      {Icon && (
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-[#4F46E5]">
          <Icon className="h-6 w-6" aria-hidden="true" />
        </div>
      )}

      {badge && (
        <span className="mb-2 inline-flex items-center rounded-full border border-violet-200 bg-violet-50 px-3 py-0.5 text-xs font-semibold text-[#7C3AED]">
          {badge}
        </span>
      )}

      <h3 className="text-lg font-bold tracking-tight text-[#111827]">{title}</h3>

      {description && (
        <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-[#64748B]">
          {description}
        </p>
      )}

      {integrationNote && (
        <div className="mx-auto mt-4 max-w-xl rounded-xl border border-slate-200 bg-[#F8FAFC] px-4 py-3 text-left text-xs leading-relaxed text-slate-600">
          {integrationNote}
        </div>
      )}

      {(primaryAction || secondaryAction) && (
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {primaryAction && (
            <Button
              variant="primary"
              onClick={primaryAction.onClick}
              disabled={primaryAction.disabled}
            >
              {primaryAction.icon && <primaryAction.icon className="h-4 w-4" aria-hidden="true" />}
              {primaryAction.label}
            </Button>
          )}
          {secondaryAction && (
            <Button
              variant="outline"
              onClick={secondaryAction.onClick}
              disabled={secondaryAction.disabled}
            >
              {secondaryAction.icon && (
                <secondaryAction.icon className="h-4 w-4" aria-hidden="true" />
              )}
              {secondaryAction.label}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
