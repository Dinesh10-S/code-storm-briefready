import React, { useMemo, useState } from 'react';
import {
  Scale,
  Clock,
  ArrowRight,
  Sparkles,
  Quote,
  Lock,
  MessageSquareQuote,
  CheckCircle2,
  FileText,
  GitCommitHorizontal,
} from 'lucide-react';
import Card from '../../components/ui/Card.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Button from '../../components/ui/Button.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import { STATUS_META } from '../../utils/statusConfig';
import { ROUTES } from '../../app/routes';

const LEDGER_DECISIONS = [
  { value: '', label: 'Unrecorded (Pending)' },
  { value: 'CONFIRMED_IN_CALL', label: 'Clarified in Client Call (Local Draft)' },
  { value: 'DEFERRED_PHASE_2', label: 'Deferred to Phase 2 (Local Draft)' },
  { value: 'OUT_OF_SCOPE', label: 'Excluded / Out of Scope (Local Draft)' },
  { value: 'NEEDS_FOLLOW_UP', label: 'Needs Client Follow-Up (Local Draft)' },
];

export default function DecisionLedgerPage({
  analysis,
  localDrafts,
  activeProjectName,
  versions = [],
  onUpdateDecisionLedger,
  onNavigate,
}) {
  const [activeTab, setActiveTab] = useState('ledger'); // 'ledger' | 'trail' | 'timeline'

  const requirements = useMemo(
    () => (Array.isArray(analysis?.requirements) ? analysis.requirements : []),
    [analysis]
  );
  const questions = useMemo(
    () => (Array.isArray(analysis?.clientQuestions) ? analysis.clientQuestions : []),
    [analysis]
  );
  const decisionLedger = localDrafts?.decisionLedger || {};

  // Chronological real event stream derived strictly from actual session & local actions
  const timelineEvents = useMemo(() => {
    const events = [];
    if (analysis?.originalRequest) {
      events.push({
        id: 'ev-request',
        kind: 'Request Received',
        title: 'Original client request entered',
        detail: `${analysis.originalRequest.slice(0, 140)}${analysis.originalRequest.length > 140 ? '…' : ''}`,
        timestamp: null,
        badgeTone: 'indigo',
      });
    }
    if (analysis) {
      events.push({
        id: 'ev-analysis',
        kind: 'Backend Analysis',
        title: `Extracted ${requirements.length} requirements & ${questions.length} clarification questions`,
        detail: analysis.summary || 'Structured project brief generated.',
        timestamp: null,
        badgeTone: 'confirmed',
      });
    }

    (localDrafts?.intentEvents || []).forEach((ev, idx) => {
      events.push({
        id: ev.id || `intent-${idx}`,
        kind: ev.kind || 'Local Draft Event',
        title: ev.title,
        detail: ev.detail || '',
        timestamp: ev.timestamp || null,
        badgeTone: 'unclear',
      });
    });

    Object.entries(decisionLedger).forEach(([reqId, entry]) => {
      if (entry?.decision) {
        events.push({
          id: `dec-${reqId}`,
          kind: 'Local Decision',
          title: `${reqId}: ${entry.decision.replace(/_/g, ' ')}`,
          detail: entry.rationale || 'No rationale recorded.',
          timestamp: entry.updatedAt || null,
          badgeTone: 'violet',
        });
      }
    });

    versions.forEach((v) => {
      events.push({
        id: `ver-${v.id}`,
        kind: 'Local Version',
        title: `Saved v${v.versionNumber} (${v.label})`,
        detail: v.summary || '',
        timestamp: v.savedAt,
        badgeTone: 'neutral',
      });
    });

    return events;
  }, [analysis, requirements.length, questions.length, localDrafts?.intentEvents, decisionLedger, versions]);

  if (!analysis) {
    return (
      <EmptyState
        icon={Scale}
        title="No Active Session for Decision Ledger"
        description="Analyze a client request first to track local decisions, inspect the Evidence-to-Decision Trail, and review the Client Intent Timeline."
        primaryAction={{
          label: 'Start New Analysis',
          icon: Sparkles,
          onClick: () => onNavigate(ROUTES.NEW_ANALYSIS),
        }}
      />
    );
  }

  const recordedCount = Object.values(decisionLedger).filter((d) => Boolean(d?.decision)).length;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col gap-3 rounded-2xl border border-indigo-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="indigo">Local Decision Ledger</Badge>
            <Badge tone="unclear">Local drafts — AI status stays locked</Badge>
            {activeProjectName && <Badge tone="neutral">{activeProjectName}</Badge>}
          </div>
          <h2 className="text-base font-bold text-[#111827] sm:text-lg">
            Evidence-to-Decision Trail &amp; Intent History
          </h2>
          <p className="text-xs text-[#64748B]">
            Record scope decisions locally alongside original client evidence. Recording a local decision never mutates backend AI classifications (
            <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px] text-slate-700">CONFIRMED</code>
            {' / '}
            <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px] text-slate-700">UNCLEAR</code>
            {' / '}
            <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px] text-slate-700">MISSING</code>
            ).
          </p>
        </div>

        <div className="text-xs font-semibold tabular-nums text-[#4F46E5]">
          {recordedCount} of {requirements.length} decisions logged
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div
        className="inline-flex flex-wrap rounded-xl border border-slate-200 bg-white p-1 shadow-xs"
        role="tablist"
        aria-label="Decision workspace views"
      >
        {[
          { id: 'ledger', label: `Decision Ledger (${recordedCount})`, icon: Scale },
          { id: 'trail', label: `Evidence-to-Decision Trail (${requirements.length})`, icon: GitCommitHorizontal },
          { id: 'timeline', label: `Client Intent Timeline (${timelineEvents.length})`, icon: Clock },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                active
                  ? 'bg-[#4F46E5] text-white'
                  : 'text-[#64748B] hover:bg-slate-100 hover:text-[#111827]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab 1: Decision Ledger */}
      {activeTab === 'ledger' && (
        <div className="space-y-4">
          {requirements.length === 0 ? (
            <EmptyState
              icon={Scale}
              title="No Requirements in Session"
              description="No extracted requirements exist to record decisions against."
            />
          ) : (
            requirements.map((req) => {
              const entry = decisionLedger[req.id] || {
                decision: '',
                rationale: '',
                owner: '',
              };
              const meta = STATUS_META[req.status] || STATUS_META.UNCLEAR;

              return (
                <Card key={req.id} className={`border-l-4 ${meta.cardBorderClass} space-y-3`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-[#111827] px-2 py-0.5 text-xs font-bold text-white">
                        {req.id}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.badgeClass}`}
                      >
                        <Lock className="h-3 w-3" aria-hidden="true" />
                        AI Status: {req.status}
                      </span>
                      <h3 className="text-sm font-bold text-[#111827]">{req.title}</h3>
                    </div>

                    {entry.decision && (
                      <Badge tone="violet">Local Decision Logged</Badge>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
                    <div className="md:col-span-4">
                      <label
                        htmlFor={`ledger-decision-${req.id}`}
                        className="mb-1 block text-xs font-semibold text-[#64748B]"
                      >
                        Local Decision
                      </label>
                      <select
                        id={`ledger-decision-${req.id}`}
                        value={entry.decision || ''}
                        onChange={(e) =>
                          onUpdateDecisionLedger(req.id, { decision: e.target.value })
                        }
                        className="w-full rounded-xl border border-slate-300 bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#111827] focus:border-[#4F46E5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-200"
                      >
                        {LEDGER_DECISIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="md:col-span-3">
                      <label
                        htmlFor={`ledger-owner-${req.id}`}
                        className="mb-1 block text-xs font-semibold text-[#64748B]"
                      >
                        Decision Owner (Optional)
                      </label>
                      <input
                        id={`ledger-owner-${req.id}`}
                        type="text"
                        value={entry.owner || ''}
                        onChange={(e) =>
                          onUpdateDecisionLedger(req.id, { owner: e.target.value })
                        }
                        placeholder="e.g. Client / PM"
                        className="w-full rounded-xl border border-slate-300 bg-[#F8FAFC] px-3 py-2 text-xs text-[#111827] focus:border-[#4F46E5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-200"
                      />
                    </div>

                    <div className="md:col-span-5">
                      <label
                        htmlFor={`ledger-rationale-${req.id}`}
                        className="mb-1 block text-xs font-semibold text-[#64748B]"
                      >
                        Rationale / Scope Note
                      </label>
                      <input
                        id={`ledger-rationale-${req.id}`}
                        type="text"
                        value={entry.rationale || ''}
                        onChange={(e) =>
                          onUpdateDecisionLedger(req.id, { rationale: e.target.value })
                        }
                        placeholder="Document why this scope decision was recorded..."
                        className="w-full rounded-xl border border-slate-300 bg-[#F8FAFC] px-3 py-2 text-xs text-[#111827] focus:border-[#4F46E5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-200"
                      />
                    </div>
                  </div>
                </Card>
              );
            })
          )}
        </div>
      )}

      {/* Tab 2: Evidence-to-Decision Trail */}
      {activeTab === 'trail' && (
        <div className="space-y-4">
          {requirements.map((req) => {
            const linkedQuestions = questions.filter(
              (q) =>
                Array.isArray(q.relatedRequirementIds) &&
                q.relatedRequirementIds.includes(req.id)
            );
            const ledgerEntry = decisionLedger[req.id];
            const reviewDecision = localDrafts?.reviewDecisions?.[req.id];
            const meta = STATUS_META[req.status] || STATUS_META.UNCLEAR;

            return (
              <Card key={req.id} className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-[#111827] px-2 py-0.5 text-xs font-bold text-white">
                      {req.id}
                    </span>
                    <h3 className="text-sm font-bold text-[#111827]">{req.title}</h3>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onNavigate(ROUTES.EVIDENCE)}
                  >
                    Audit Quote
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                </div>

                {/* Traceability Pipeline */}
                <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
                  <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3">
                    <p className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                      <Quote className="h-3 w-3" aria-hidden="true" />
                      1. Source Evidence
                    </p>
                    <p className="mt-1 text-xs italic text-[#111827]">
                      {req.evidence?.trim()
                        ? `“${req.evidence.trim()}”`
                        : 'No verbatim quote in original request.'}
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3">
                    <p className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                      <Lock className="h-3 w-3" aria-hidden="true" />
                      2. Classification
                    </p>
                    <span
                      className={`mt-1.5 inline-flex rounded-full border px-2 py-0.5 text-xs font-semibold ${meta.badgeClass}`}
                    >
                      {req.status}
                    </span>
                    <p className="mt-1 text-[11px] text-[#64748B] line-clamp-2">{req.reason}</p>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3">
                    <p className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                      <MessageSquareQuote className="h-3 w-3" aria-hidden="true" />
                      3. Linked Questions ({linkedQuestions.length})
                    </p>
                    {linkedQuestions.length === 0 ? (
                      <p className="mt-1 text-xs text-[#64748B]">No linked questions.</p>
                    ) : (
                      <ul className="mt-1 space-y-1 text-xs text-[#111827]">
                        {linkedQuestions.map((q) => (
                          <li key={q.id}>
                            <strong className="text-[#4F46E5]">{q.id}:</strong> {q.question}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3">
                    <p className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                      <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                      4. Local Decision &amp; Brief
                    </p>
                    <p className="mt-1 text-xs font-semibold text-[#111827]">
                      {ledgerEntry?.decision
                        ? ledgerEntry.decision.replace(/_/g, ' ')
                        : reviewDecision || 'Awaiting local decision'}
                    </p>
                    {ledgerEntry?.rationale && (
                      <p className="mt-1 text-[11px] text-[#64748B]">{ledgerEntry.rationale}</p>
                    )}
                    <p className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-[#4F46E5]">
                      <FileText className="h-3 w-3" aria-hidden="true" />
                      Included in Brief ({req.status})
                    </p>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Tab 3: Client Intent Timeline */}
      {activeTab === 'timeline' && (
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
            <div>
              <h3 className="text-base font-bold text-[#111827]">
                Client Intent &amp; Session Timeline
              </h3>
              <p className="text-xs text-[#64748B]">
                Chronological trace of real session events, saved versions, and recorded local decisions (no synthetic events).
              </p>
            </div>
            <Badge tone="neutral">Real Session Events</Badge>
          </div>

          <ol className="relative ml-3 border-l border-slate-200 space-y-5 pl-6">
            {timelineEvents.map((ev) => (
              <li key={ev.id} className="relative">
                <span className="absolute -left-[29px] top-1 flex h-3 w-3 rounded-full border-2 border-white bg-[#4F46E5]" />
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={ev.badgeTone}>{ev.kind}</Badge>
                  {ev.timestamp && (
                    <span className="text-[11px] tabular-nums text-[#64748B]">
                      {new Date(ev.timestamp).toLocaleString()}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-sm font-bold text-[#111827]">{ev.title}</p>
                {ev.detail && <p className="mt-0.5 text-xs text-[#64748B]">{ev.detail}</p>}
              </li>
            ))}
          </ol>
        </Card>
      )}
    </div>
  );
}
