import React, { useMemo, useState } from 'react';
import {
  Radar,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  ArrowRight,
  Sparkles,
  GitCompare,
  Info,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import Card from '../../components/ui/Card.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Button from '../../components/ui/Button.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import {
  computeScopeRadar,
  evaluateReadinessGate,
  generateGapAndRiskSuggestions,
} from '../../utils/scopeIntelligence';
import { ROUTES } from '../../app/routes';

export default function ScopeIntelligencePage({
  analysis,
  localDrafts,
  onToggleAcknowledgeRisk,
  onNavigate,
}) {
  const [expandedDiffs, setExpandedDiffs] = useState({});
  const baseline = localDrafts?.baselineSnapshot || null;

  const toggleDiff = (key) => {
    setExpandedDiffs((prev) => ({ ...prev, [key]: !prev[key] }));
  };
  const acknowledgedRisks = localDrafts?.acknowledgedRisks || {};

  const radar = useMemo(
    () => computeScopeRadar(baseline, analysis),
    [baseline, analysis]
  );

  const gate = useMemo(
    () => (analysis ? evaluateReadinessGate(analysis, localDrafts) : null),
    [analysis, localDrafts]
  );

  const riskSuggestions = useMemo(
    () => generateGapAndRiskSuggestions(analysis, localDrafts),
    [analysis, localDrafts]
  );

  if (!analysis) {
    return (
      <EmptyState
        icon={Radar}
        title="No Active Session for Scope Intelligence"
        description="Analyze a client request first to monitor Scope Change Radar, evaluate the Scope Readiness Gate, and inspect local gap & risk prompts."
        primaryAction={{
          label: 'Start New Analysis',
          icon: Sparkles,
          onClick: () => onNavigate(ROUTES.NEW_ANALYSIS),
        }}
      />
    );
  }

  const verdictTone =
    gate.verdict === 'READY'
      ? 'confirmed'
      : gate.verdict === 'BLOCKED'
        ? 'missing'
        : 'unclear';
  const verdictLabel =
    gate.verdict === 'READY'
      ? 'Ready for Handoff'
      : gate.verdict === 'BLOCKED'
        ? 'Blocked by Missing / Unconfirmed Scope'
        : 'Needs Clarification';

  return (
    <div className="space-y-6">
      {/* Scope Readiness Gate */}
      <Card className="space-y-5">
        <div className="flex flex-col gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={verdictTone}>{verdictLabel}</Badge>
              <span className="text-xs font-semibold tabular-nums text-[#64748B]">
                Checks passed: {gate.passedCount}/{gate.totalChecks} ({gate.readinessScore}%)
              </span>
            </div>
            <h2 className="mt-1.5 text-lg font-bold text-[#111827]">
              Scope Readiness Gate
            </h2>
            <p className="text-xs text-[#64748B]">
              This is the share of readiness checks passed, not a project completion percentage. Missing scope can still block handoff even when most checks pass.
            </p>
          </div>

          <Button
            variant="primary"
            size="sm"
            onClick={() => onNavigate(ROUTES.DEVELOPER_READINESS)}
          >
            Developer Readiness
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        </div>

        <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              gate.verdict === 'READY'
                ? 'bg-[#16A34A]'
                : gate.verdict === 'BLOCKED'
                  ? 'bg-[#E11D48]'
                  : 'bg-[#D97706]'
            }`}
            style={{ width: `${gate.readinessScore}%` }}
          />
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {gate.checks.map((check) => (
            <div
              key={check.id}
              className={`flex flex-col justify-between gap-2 rounded-xl border p-3.5 ${
                check.passed
                  ? 'border-green-200 bg-green-50/40'
                  : 'border-amber-200 bg-amber-50/40'
              }`}
            >
              <div className="flex items-start gap-2.5">
                {check.passed ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#16A34A]" aria-hidden="true" />
                ) : (
                  <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]" aria-hidden="true" />
                )}
                <div>
                  <p className="text-xs font-bold text-[#111827]">{check.label}</p>
                  <p className="mt-0.5 text-xs text-[#64748B]">{check.detail}</p>
                </div>
              </div>
              {!check.passed && (
                <button
                  type="button"
                  onClick={() => onNavigate(check.route)}
                  className="self-start text-xs font-semibold text-[#4F46E5] hover:underline focus:outline-none focus:underline"
                >
                  Resolve →
                </button>
              )}
            </div>
          ))}
        </div>
      </Card>

      {/* Scope Change Radar */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2.5">
            <GitCompare className="h-5 w-5 text-[#4F46E5]" aria-hidden="true" />
            <div>
              <h3 className="text-base font-bold text-[#111827]">Scope Change Radar</h3>
              <p className="text-xs text-[#64748B]">
                Compares your live edited brief against the original API baseline snapshot.
              </p>
            </div>
          </div>
          <Badge tone={radar.totalChanges > 0 ? 'indigo' : 'neutral'}>
            {radar.hasBaseline
              ? `${radar.totalChanges} field change${radar.totalChanges === 1 ? '' : 's'} detected`
              : 'Baseline unavailable'}
          </Badge>
        </div>

        {!radar.hasBaseline ? (
          <div className="flex items-start gap-2 rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 text-xs text-[#64748B]">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#4F46E5]" aria-hidden="true" />
            <span>
              Original API baseline snapshot was not captured for this earlier saved session. Run a new analysis or save a baseline version in Version History to track future diffs.
            </span>
          </div>
        ) : radar.totalChanges === 0 ? (
          <p className="text-sm text-[#64748B]">
            No edits made yet compared to the original backend analysis snapshot.
          </p>
        ) : (
          <div className="space-y-3 text-xs">
            {radar.summaryChanged && (
              <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 px-3.5 py-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>
                    <strong className="text-[#4F46E5]">Project Summary edited</strong> since original analysis.
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleDiff('summary')}
                    aria-expanded={Boolean(expandedDiffs.summary)}
                    className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#4F46E5] hover:bg-indigo-50 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    {expandedDiffs.summary ? (
                      <>
                        Hide Diff
                        <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                      </>
                    ) : (
                      <>
                        Inspect Diff
                        <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                      </>
                    )}
                  </button>
                </div>

                {expandedDiffs.summary && (
                  <div className="mt-3 grid grid-cols-1 gap-3 border-t border-indigo-200/70 pt-3 md:grid-cols-2">
                    <div className="rounded-lg border border-slate-200 bg-white p-3">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                        Previous (Original Baseline)
                      </p>
                      <p className="mt-1 whitespace-pre-wrap text-xs text-slate-600">
                        {radar.previousSummary || 'Empty'}
                      </p>
                    </div>
                    <div className="rounded-lg border border-indigo-200 bg-white p-3">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#4F46E5]">
                        Current (Live Edited)
                      </p>
                      <p className="mt-1 whitespace-pre-wrap text-xs font-medium text-[#111827]">
                        {radar.currentSummary || 'Empty'}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}

            {radar.requirementChanges.map((rc) => {
              const key = `req-${rc.id}`;
              const isOpen = Boolean(expandedDiffs[key]);
              return (
                <div
                  key={rc.id}
                  className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span>
                      <strong>[{rc.id}]</strong> {rc.title} — edited{' '}
                      <span className="font-semibold text-[#4F46E5]">
                        {rc.fields.join(' & ')}
                      </span>{' '}
                      (AI status &amp; evidence locked).
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleDiff(key)}
                      aria-expanded={isOpen}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#4F46E5] hover:bg-indigo-50 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      {isOpen ? (
                        <>
                          Hide Diff
                          <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                        </>
                      ) : (
                        <>
                          Inspect Diff
                          <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                        </>
                      )}
                    </button>
                  </div>

                  {isOpen && rc.previous && rc.current && (
                    <div className="mt-3 grid grid-cols-1 gap-3 border-t border-slate-200 pt-3 md:grid-cols-2">
                      <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-1">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                          Previous (Original Baseline)
                        </p>
                        <p className="font-semibold text-slate-700">{rc.previous.title}</p>
                        <p className="text-slate-600">{rc.previous.reason}</p>
                      </div>
                      <div className="rounded-lg border border-indigo-200 bg-white p-3 space-y-1">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-[#4F46E5]">
                          Current (Live Edited)
                        </p>
                        <p className="font-semibold text-[#111827]">{rc.current.title}</p>
                        <p className="text-slate-800">{rc.current.reason}</p>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

            {radar.questionChanges.map((qc) => {
              const key = `q-${qc.id}`;
              const isOpen = Boolean(expandedDiffs[key]);
              return (
                <div
                  key={qc.id}
                  className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span>
                      <strong>[{qc.id}]</strong> question wording updated: {qc.question}
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleDiff(key)}
                      aria-expanded={isOpen}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#4F46E5] hover:bg-indigo-50 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      {isOpen ? (
                        <>
                          Hide Diff
                          <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                        </>
                      ) : (
                        <>
                          Inspect Diff
                          <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                        </>
                      )}
                    </button>
                  </div>

                  {isOpen && (
                    <div className="mt-3 grid grid-cols-1 gap-3 border-t border-slate-200 pt-3 md:grid-cols-2">
                      <div className="rounded-lg border border-slate-200 bg-white p-3">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                          Previous (Original Baseline)
                        </p>
                        <p className="mt-1 text-slate-600">{qc.previous}</p>
                      </div>
                      <div className="rounded-lg border border-indigo-200 bg-white p-3">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-[#4F46E5]">
                          Current (Live Edited)
                        </p>
                        <p className="mt-1 font-medium text-[#111827]">{qc.current}</p>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

            {radar.deliverableChanges.map((dc) => {
              const key = `d-${dc.id}`;
              const isOpen = Boolean(expandedDiffs[key]);
              return (
                <div
                  key={dc.id}
                  className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span>
                      <strong>[{dc.id}]</strong> {dc.title} — {dc.changes.join(', ')}.
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleDiff(key)}
                      aria-expanded={isOpen}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#4F46E5] hover:bg-indigo-50 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      {isOpen ? (
                        <>
                          Hide Diff
                          <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                        </>
                      ) : (
                        <>
                          Inspect Diff
                          <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                        </>
                      )}
                    </button>
                  </div>

                  {isOpen && dc.previous && dc.current && (
                    <div className="mt-3 grid grid-cols-1 gap-3 border-t border-slate-200 pt-3 md:grid-cols-2">
                      <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-1">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                          Previous (Original Baseline)
                        </p>
                        <p className="text-slate-700">{dc.previous.title}</p>
                        <p className="text-[11px] text-slate-500">
                          Status: {dc.previous.done ? 'Completed' : 'Pending'}
                        </p>
                      </div>
                      <div className="rounded-lg border border-indigo-200 bg-white p-3 space-y-1">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-[#4F46E5]">
                          Current (Live Edited)
                        </p>
                        <p className="font-medium text-[#111827]">{dc.current.title}</p>
                        <p className="text-[11px] text-[#4F46E5]">
                          Status: {dc.current.done ? 'Completed' : 'Pending'}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Potential Gap and Risk Suggestions */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="h-5 w-5 text-[#D97706]" aria-hidden="true" />
            <div>
              <h3 className="text-base font-bold text-[#111827]">
                Potential Gap &amp; Risk Suggestions ({riskSuggestions.length})
              </h3>
              <p className="text-xs text-[#64748B]">
                Rule-based client-side checks on unlinked missing items, unclear payment/compliance phrases, and deliverables.
              </p>
            </div>
          </div>
          <Badge tone="unclear">Local heuristic check — not AI output</Badge>
        </div>

        {riskSuggestions.length === 0 ? (
          <div className="flex items-center gap-2 rounded-xl border border-green-200 bg-green-50/40 px-4 py-3 text-sm text-[#16A34A]">
            <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>No obvious heuristic scope gaps detected.</span>
          </div>
        ) : (
          <div className="space-y-3">
            {riskSuggestions.map((risk) => {
              const isAck = Boolean(acknowledgedRisks[risk.id]);
              return (
                <div
                  key={risk.id}
                  className={`flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between ${
                    isAck
                      ? 'border-slate-200 bg-slate-50/70 opacity-80'
                      : 'border-amber-200 bg-amber-50/40'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        tone={
                          risk.severity === 'high'
                            ? 'missing'
                            : risk.severity === 'medium'
                              ? 'unclear'
                              : 'neutral'
                        }
                      >
                        {risk.severity.toUpperCase()} PRIORITY CHECK
                      </Badge>
                      {isAck && <Badge tone="confirmed">Acknowledged Locally</Badge>}
                    </div>
                    <p className="text-sm font-bold text-[#111827]">{risk.title}</p>
                    <p className="text-xs text-[#64748B]">{risk.detail}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onToggleAcknowledgeRisk(risk.id)}
                    >
                      {isAck ? 'Reopen Check' : 'Acknowledge'}
                    </Button>
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => onNavigate(risk.recommendedRoute)}
                    >
                      {risk.actionLabel}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
