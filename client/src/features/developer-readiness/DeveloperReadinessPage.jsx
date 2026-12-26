import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckSquare,
  Sparkles,
  Plus,
  Trash2,
  Copy,
  Check,
  CheckCircle2,
  AlertTriangle,
  FileCode2,
  ListChecks,
} from 'lucide-react';
import Card from '../../components/ui/Card.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Button from '../../components/ui/Button.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import {
  buildAcceptanceCriteriaStarter,
  computeTraceabilityCoverage,
  formatDeveloperHandoffPack,
} from '../../utils/developerReadiness';
import { evaluateReadinessGate } from '../../utils/scopeIntelligence';
import { copyTextToClipboard } from '../../utils/briefFormatter';
import { STATUS_META } from '../../utils/statusConfig';
import { ROUTES } from '../../app/routes';

export default function DeveloperReadinessPage({
  analysis,
  projectName,
  projectType,
  localDrafts,
  onAddAcceptanceCriterion,
  onUpdateAcceptanceCriterion,
  onRemoveAcceptanceCriterion,
  onAddTestCase,
  onToggleTestCaseStatus,
  onRemoveTestCase,
  onNavigate,
}) {
  const [activeTab, setActiveTab] = useState('testability'); // 'testability' | 'traceability' | 'handoff'
  const [newTestTitles, setNewTestTitles] = useState({});
  const [handoffCopied, setHandoffCopied] = useState(false);
  const [handoffCopyError, setHandoffCopyError] = useState('');
  const timerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const requirements = useMemo(
    () => (Array.isArray(analysis?.requirements) ? analysis.requirements : []),
    [analysis]
  );

  const acceptanceDrafts = localDrafts?.acceptanceDrafts || {};
  const testCases = localDrafts?.testCases || {};

  const traceability = useMemo(
    () => computeTraceabilityCoverage(requirements, acceptanceDrafts, testCases),
    [requirements, acceptanceDrafts, testCases]
  );

  const readiness = useMemo(
    () => (analysis ? evaluateReadinessGate(analysis, localDrafts) : null),
    [analysis, localDrafts]
  );

  const handoffText = useMemo(
    () =>
      formatDeveloperHandoffPack(analysis, {
        projectName,
        projectType,
        localDrafts,
        readiness,
      }),
    [analysis, projectName, projectType, localDrafts, readiness]
  );

  if (!analysis) {
    return (
      <EmptyState
        icon={CheckSquare}
        title="No Active Session for Developer Readiness"
        description="Analyze a client request first to run the Requirement Testability Checker, generate Acceptance Criteria drafts, map Test Traceability, and copy a Developer Handoff Pack."
        primaryAction={{
          label: 'Start New Analysis',
          icon: Sparkles,
          onClick: () => onNavigate(ROUTES.NEW_ANALYSIS),
        }}
      />
    );
  }

  const handleCopyHandoff = async () => {
    setHandoffCopyError('');
    if (timerRef.current) clearTimeout(timerRef.current);
    try {
      await copyTextToClipboard(handoffText);
      setHandoffCopied(true);
      timerRef.current = setTimeout(() => setHandoffCopied(false), 3000);
    } catch (err) {
      setHandoffCopied(false);
      setHandoffCopyError(
        err?.message || 'Unable to copy Handoff Pack. Please copy manually from the preview below.'
      );
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Metrics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card padding="p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
            Requirements with Acceptance Criteria
          </p>
          <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-[#4F46E5]">
            {traceability.criteriaCoveredCount} / {traceability.totalRequirements}
          </p>
          <p className="mt-1 text-xs text-[#64748B]">Local draft criteria attached</p>
        </Card>

        <Card padding="p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
            Full Req-to-Test Traceability
          </p>
          <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-[#16A34A]">
            {traceability.coveragePercent}%
          </p>
          <p className="mt-1 text-xs text-[#64748B]">
            {traceability.fullyCoveredCount} of {traceability.totalRequirements} covered by AC + Test
          </p>
        </Card>

        <Card padding="p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
            Scope Readiness Verdict
          </p>
          <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-[#111827]">
            {readiness?.readinessScore ?? 0}%
          </p>
          <p className="mt-1 text-xs text-[#64748B]">{readiness?.verdict}</p>
        </Card>
      </div>

      {/* Sub-navigation Tabs */}
      <div
        className="inline-flex flex-wrap rounded-xl border border-slate-200 bg-white p-1 shadow-xs"
        role="tablist"
        aria-label="Developer readiness views"
      >
        {[
          { id: 'testability', label: 'Testability & Acceptance Criteria', icon: CheckSquare },
          { id: 'traceability', label: 'Req-to-Test Traceability', icon: ListChecks },
          { id: 'handoff', label: 'Developer Handoff Pack', icon: FileCode2 },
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

      {/* Tab 1: Requirement Testability Checker & Acceptance Criteria Builder */}
      {activeTab === 'testability' && (
        <div className="space-y-4">
          {traceability.rows.map(({ requirement, criteria, testability }) => {
            const meta = STATUS_META[requirement.status] || STATUS_META.UNCLEAR;
            const testabilityTone = testability.isReady
              ? 'confirmed'
              : testability.verdict === 'Missing Criteria'
                ? 'indigo'
                : 'unclear';

            return (
              <Card key={requirement.id} className={`border-l-4 ${meta.cardBorderClass} space-y-4`}>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-[#111827] px-2 py-0.5 text-xs font-bold text-white">
                        {requirement.id}
                      </span>
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.badgeClass}`}
                      >
                        {requirement.status}
                      </span>
                      <Badge tone={testabilityTone}>
                        {testability.isReady ? (
                          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                        ) : (
                          <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                        )}
                        {testability.verdict} (Local heuristic)
                      </Badge>
                    </div>
                    <h3 className="text-base font-bold text-[#111827]">
                      {requirement.title}
                    </h3>
                    <p className="text-xs text-[#64748B]">{requirement.reason}</p>
                  </div>

                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      onAddAcceptanceCriterion(
                        requirement.id,
                        buildAcceptanceCriteriaStarter(requirement)
                      )
                    }
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    Generate Given/When/Then Draft
                  </Button>
                </div>

                {/* Testability Diagnostics */}
                {testability.issues.length > 0 && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50/40 px-3.5 py-2.5 text-xs text-amber-900">
                    <p className="font-semibold">Testability Checks:</p>
                    <ul className="mt-1 list-disc pl-4 space-y-0.5">
                      {testability.issues.map((issue, i) => (
                        <li key={i}>{issue}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Editable Local Acceptance Criteria Drafts */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                      Acceptance Criteria Drafts ({criteria.length})
                    </p>
                    <span className="text-[11px] text-[#64748B]">Saved locally on this device</span>
                  </div>

                  {criteria.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-slate-200 bg-[#F8FAFC] px-3.5 py-3 text-xs text-[#64748B]">
                      No local acceptance criteria yet. Click &ldquo;Generate Given/When/Then Draft&rdquo; to seed an editable template.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {criteria.map((ac) => (
                        <div key={ac.id} className="flex items-start gap-2">
                          <label htmlFor={`ac-input-${ac.id}`} className="sr-only">
                            Acceptance criterion for {requirement.id}
                          </label>
                          <textarea
                            id={`ac-input-${ac.id}`}
                            rows={2}
                            value={ac.text}
                            onChange={(e) =>
                              onUpdateAcceptanceCriterion(requirement.id, ac.id, e.target.value)
                            }
                            className="flex-1 resize-y rounded-xl border border-slate-300 bg-[#F8FAFC] px-3 py-2 text-xs text-[#111827] focus:border-[#4F46E5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-200"
                          />
                          <Button
                            variant="danger"
                            size="sm"
                            onClick={() => onRemoveAcceptanceCriterion(requirement.id, ac.id)}
                            aria-label={`Remove acceptance criterion ${ac.id}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Tab 2: Requirement-to-Test Traceability Matrix */}
      {activeTab === 'traceability' && (
        <Card padding="p-0" className="overflow-hidden">
          <div className="border-b border-slate-200 bg-[#F8FAFC] px-5 py-3.5">
            <h3 className="text-sm font-bold text-[#111827]">
              Requirement-to-Test Traceability Matrix
            </h3>
            <p className="text-xs text-[#64748B]">
              Link local test case drafts directly to each requirement and toggle completion state.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="border-b border-slate-200 bg-white font-semibold uppercase tracking-wider text-[#64748B]">
                <tr>
                  <th className="px-4 py-3">Req</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">AC Drafts</th>
                  <th className="px-4 py-3">Local Test Cases</th>
                  <th className="px-4 py-3">Coverage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {traceability.rows.map(({ requirement, criteria, tests, isCovered }) => {
                  const meta = STATUS_META[requirement.status] || STATUS_META.UNCLEAR;
                  const draftTitle = newTestTitles[requirement.id] || '';

                  return (
                    <tr key={requirement.id} className="align-top">
                      <td className="px-4 py-3">
                        <span className="rounded bg-[#111827] px-2 py-0.5 font-bold text-white">
                          {requirement.id}
                        </span>
                        <p className="mt-1 font-semibold text-[#111827]">{requirement.title}</p>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`inline-flex rounded-full border px-2 py-0.5 font-semibold ${meta.badgeClass}`}
                        >
                          {requirement.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 tabular-nums font-semibold text-[#4F46E5]">
                        {criteria.length} criteria
                      </td>
                      <td className="px-4 py-3 space-y-2 min-w-[260px]">
                        {tests.map((tc) => (
                          <div
                            key={tc.id}
                            className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-[#F8FAFC] px-2.5 py-1.5"
                          >
                            <button
                              type="button"
                              onClick={() => onToggleTestCaseStatus(requirement.id, tc.id)}
                              className="flex items-center gap-2 text-left"
                            >
                              <Badge tone={tc.status === 'READY' ? 'confirmed' : 'neutral'}>
                                {tc.status || 'DRAFT'}
                              </Badge>
                              <span className="text-[#111827]">{tc.title}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onRemoveTestCase(requirement.id, tc.id)}
                              aria-label={`Delete test case ${tc.title}`}
                              className="text-slate-400 hover:text-[#E11D48]"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        ))}

                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            if (!draftTitle.trim()) return;
                            onAddTestCase(requirement.id, draftTitle.trim());
                            setNewTestTitles((prev) => ({ ...prev, [requirement.id]: '' }));
                          }}
                          className="flex items-center gap-1.5"
                        >
                          <input
                            type="text"
                            value={draftTitle}
                            onChange={(e) =>
                              setNewTestTitles((prev) => ({
                                ...prev,
                                [requirement.id]: e.target.value,
                              }))
                            }
                            placeholder={`Add test case for ${requirement.id}…`}
                            aria-label={`New test case for ${requirement.id}`}
                            className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs focus:border-[#4F46E5] focus:outline-none"
                          />
                          <Button type="submit" variant="outline" size="sm">
                            Add
                          </Button>
                        </form>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <Badge tone={isCovered ? 'confirmed' : 'unclear'}>
                          {isCovered ? 'Covered' : 'Incomplete'}
                        </Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Tab 3: Developer Handoff Pack */}
      {activeTab === 'handoff' && (
        <Card className="space-y-4">
          <div className="flex flex-col gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-base font-bold text-[#111827]">
                Developer Handoff Pack
              </h3>
              <p className="text-xs text-[#64748B]">
                Bundles confirmed scope, open items, draft dependencies, acceptance criteria, test cases, and deliverables for engineering kickoff.
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => onNavigate(ROUTES.EXPORT)}>
                Export PDF / DOCX
              </Button>
              <Button variant="primary" size="sm" onClick={handleCopyHandoff}>
                {handoffCopied ? (
                  <>
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    Copied Handoff Pack!
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    Copy Handoff Pack
                  </>
                )}
              </Button>
            </div>
          </div>

          {handoffCopied && (
            <div
              role="status"
              aria-live="polite"
              className="flex items-start gap-2 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm font-medium text-green-900"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#16A34A]" aria-hidden="true" />
              <span>
                Developer Handoff Pack copied to clipboard with confirmed scope, open items, acceptance criteria, test cases, and deliverables.
              </span>
            </div>
          )}

          {handoffCopyError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-[#E11D48]"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{handoffCopyError}</span>
            </div>
          )}

          <pre className="max-h-[520px] overflow-auto rounded-xl border border-slate-200 bg-slate-950 p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap text-slate-100">
            {handoffText}
          </pre>
        </Card>
      )}
    </div>
  );
}
