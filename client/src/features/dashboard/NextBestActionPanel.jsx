import React from 'react';
import { ArrowRight, Compass, Sparkles } from 'lucide-react';
import Card from '../../components/ui/Card.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Button from '../../components/ui/Button.jsx';

export default function NextBestActionPanel({
  nextBestAction,
  hasAnalysis,
  onNavigate,
  onOpenSample,
}) {
  if (!nextBestAction) return null;

  const toneBadge =
    nextBestAction.tone === 'confirmed'
      ? 'confirmed'
      : nextBestAction.tone === 'amber'
        ? 'unclear'
        : 'indigo';

  return (
    <Card className="border-indigo-200 bg-gradient-to-r from-white via-white to-indigo-50/40">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-indigo-50 text-[#4F46E5] ring-1 ring-indigo-200/70">
            <Compass className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={toneBadge}>Next Best Action</Badge>
              <span className="text-xs font-medium text-[#64748B]">
                Guided workflow recommendation
              </span>
            </div>
            <h3 className="text-base font-bold text-[#111827] sm:text-lg">
              {nextBestAction.title}
            </h3>
            <p className="max-w-2xl text-sm text-[#64748B]">{nextBestAction.description}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {!hasAnalysis && onOpenSample && (
            <Button variant="outline" size="md" onClick={onOpenSample}>
              <Sparkles className="h-4 w-4 text-[#7C3AED]" aria-hidden="true" />
              View Sample Preview
            </Button>
          )}
          <Button
            variant="primary"
            size="md"
            onClick={() => onNavigate(nextBestAction.route)}
          >
            {nextBestAction.ctaLabel}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </Card>
  );
}
