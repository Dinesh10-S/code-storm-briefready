import React, { useMemo, useState } from 'react';
import {
  History,
  Sparkles,
  Save,
  RotateCcw,
  GitCompare,
  Eye,
  Clock,
  CheckCircle2,
  AlertTriangle,
  HardDrive,
} from 'lucide-react';
import Card from '../../components/ui/Card.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Button from '../../components/ui/Button.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import { ROUTES } from '../../app/routes';

function formatSavedTime(iso) {
  if (!iso) return 'Unknown date';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Unknown date';
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function summarizeCounts(snapshot) {
  const reqs = Array.isArray(snapshot?.requirements) ? snapshot.requirements : [];
  const delivs = Array.isArray(snapshot?.deliverables) ? snapshot.deliverables : [];
  return {
    total: reqs.length,
    confirmed: reqs.filter((r) => r.status === 'CONFIRMED').length,
    unclear: reqs.filter((r) => r.status === 'UNCLEAR').length,
    missing: reqs.filter((r) => r.status === 'MISSING').length,
    doneDeliverables: delivs.filter((d) => d.done).length,
    totalDeliverables: delivs.length,
  };
}

export default function VersionHistoryPage({
  analysis,
  versions,
  activeProjectName,
  onSaveVersion,
  onRestoreVersion,
  onNavigate,
}) {
  const [versionLabel, setVersionLabel] = useState('');
  const [selectedId, setSelectedId] = useState(null);
  const [compareAId, setCompareAId] = useState('');
  const [compareBId, setCompareBId] = useState('');
  const [confirmRestoreId, setConfirmRestoreId] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const selectedVersion = useMemo(() => {
    if (versions.length === 0) return null;
    return versions.find((v) => v.id === selectedId) || versions[0];
  }, [versions, selectedId]);

  const versionA = useMemo(() => {
    if (versions.length < 2) return null;
    return versions.find((v) => v.id === compareAId) || versions[1];
  }, [versions, compareAId]);

  const versionB = useMemo(() => {
    if (versions.length < 2) return null;
    return versions.find((v) => v.id === compareBId) || versions[0];
  }, [versions, compareBId]);

  const comparisonDiff = useMemo(() => {
    if (!versionA || !versionB) return null;
    const snapA = versionA.analysisSnapshot;
    const snapB = versionB.analysisSnapshot;
    const summaryChanged = (snapA.summary || '') !== (snapB.summary || '');

    const reqMapA = new Map((snapA.requirements || []).map((r) => [r.id, r]));
    const reqMapB = new Map((snapB.requirements || []).map((r) => [r.id, r]));
    const allReqIds = Array.from(new Set([...reqMapA.keys(), ...reqMapB.keys()]));

    const requirementChanges = [];
    for (const id of allReqIds) {
      const a = reqMapA.get(id);
      const b = reqMapB.get(id);
      if (!a) {
        requirementChanges.push(`${id} added (${b.title})`);
      } else if (!b) {
        requirementChanges.push(`${id} removed (${a.title})`);
      } else {
        if (a.title !== b.title) {
          requirementChanges.push(`${id} title updated: "${a.title}" → "${b.title}"`);
        }
        if (a.reason !== b.reason) {
          requirementChanges.push(`${id} explanation updated`);
        }
      }
    }

    const qMapA = new Map((snapA.clientQuestions || []).map((q) => [q.id, q.question]));
    const qMapB = new Map((snapB.clientQuestions || []).map((q) => [q.id, q.question]));
    const questionChanges = [];
    for (const id of new Set([...qMapA.keys(), ...qMapB.keys()])) {
      if (qMapA.get(id) !== qMapB.get(id)) {
        questionChanges.push(`${id} wording updated`);
      }
    }

    const dMapA = new Map((snapA.deliverables || []).map((d) => [d.id, d]));
    const dMapB = new Map((snapB.deliverables || []).map((d) => [d.id, d]));
    const deliverableChanges = [];
    for (const id of new Set([...dMapA.keys(), ...dMapB.keys()])) {
      const a = dMapA.get(id);
      const b = dMapB.get(id);
      if (a && b) {
        if (a.title !== b.title) deliverableChanges.push(`${id} title updated`);
        if (Boolean(a.done) !== Boolean(b.done)) {
          deliverableChanges.push(
            `${id} status: ${a.done ? 'Completed' : 'Pending'} → ${b.done ? 'Completed' : 'Pending'}`
          );
        }
      }
    }

    return {
      summaryChanged,
      summaryA: snapA.summary || '',
      summaryB: snapB.summary || '',
      requirementChanges,
      questionChanges,
      deliverableChanges,
    };
  }, [versionA, versionB]);

  const handleSaveSubmit = (event) => {
    event.preventDefault();
    setFeedback(null);
    try {
      const created = onSaveVersion(versionLabel);
      setVersionLabel('');
      setSelectedId(created.id);
      setFeedback({
        type: 'success',
        text: `Saved local Version ${created.versionNumber} (${created.label}) on this device.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err?.message || 'Unable to save version snapshot.',
      });
    }
  };

  const handleRestore = (version) => {
    onRestoreVersion(version.id);
    setConfirmRestoreId(null);
    setFeedback({
      type: 'success',
      text: `Restored Version ${version.versionNumber} (${version.label}) into your active editor draft. You can continue editing now.`,
    });
  };

  return (
    <div className="space-y-6">
      {/* Honest Local Versioning Notice */}
      <div className="flex flex-col gap-2 rounded-2xl border border-indigo-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-[#4F46E5]">
            <HardDrive className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-bold text-[#111827]">
                Local Version History{activeProjectName ? ` · ${activeProjectName}` : ''}
              </h2>
              <Badge tone="indigo">Local versions — saved on this device</Badge>
            </div>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Version snapshots are stored separately from your active draft in browser local storage until VP connects server versioning endpoints. No synthetic versions are fabricated.
            </p>
          </div>
        </div>
      </div>

      {/* Save Version Control */}
      <Card className="space-y-4">
        <h3 className="text-base font-bold text-[#111827]">Save a Snapshot Version</h3>
        {analysis ? (
          <form onSubmit={handleSaveSubmit} className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label
                htmlFor="version-label-input"
                className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#64748B]"
              >
                Version Label (Optional)
              </label>
              <input
                id="version-label-input"
                type="text"
                value={versionLabel}
                onChange={(e) => setVersionLabel(e.target.value)}
                placeholder="e.g. Pre-client call draft"
                className="w-full rounded-xl border border-slate-300 bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#111827] placeholder:text-slate-400 focus:border-[#4F46E5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
            </div>
            <Button type="submit" variant="primary" size="md">
              <Save className="h-4 w-4" aria-hidden="true" />
              Save Version
            </Button>
          </form>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-slate-200 bg-[#F8FAFC] p-4">
            <p className="text-sm text-[#64748B]">
              Run an analysis first to save version snapshots of your brief.
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => onNavigate(ROUTES.NEW_ANALYSIS)}
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              New Analysis
            </Button>
          </div>
        )}

        {feedback && (
          <div
            role={feedback.type === 'error' ? 'alert' : 'status'}
            className={`flex items-start gap-2 rounded-xl border px-4 py-3 text-sm ${
              feedback.type === 'error'
                ? 'border-rose-200 bg-rose-50 text-[#E11D48]'
                : 'border-green-200 bg-green-50 text-green-900'
            }`}
          >
            {feedback.type === 'error' ? (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#16A34A]" aria-hidden="true" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}
      </Card>

      {versions.length === 0 ? (
        <EmptyState
          icon={History}
          badge="Local version storage"
          title="No Saved Versions Yet"
          description="Click Save Version above whenever you want to snapshot your current edited brief, compare revisions later, or restore a previous state."
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Version List */}
          <div className="space-y-3 lg:col-span-5">
            <h3 className="text-sm font-bold uppercase tracking-wider text-[#64748B]">
              Saved Versions ({versions.length})
            </h3>

            {versions.map((ver) => {
              const counts = summarizeCounts(ver.analysisSnapshot);
              const isSelected = selectedVersion?.id === ver.id;
              const isRestoring = confirmRestoreId === ver.id;

              return (
                <Card
                  key={ver.id}
                  padding="p-4"
                  className={`space-y-3 ${
                    isSelected ? 'border-[#4F46E5] ring-2 ring-indigo-100' : ''
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-[#111827] px-2 py-0.5 text-xs font-bold tabular-nums text-white">
                        v{ver.versionNumber}
                      </span>
                      <span className="text-sm font-bold text-[#111827]">{ver.label}</span>
                    </div>
                    <Badge tone="neutral">Local version</Badge>
                  </div>

                  <p className="flex items-center gap-1.5 text-[11px] text-[#64748B]">
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    {formatSavedTime(ver.savedAt)}
                  </p>

                  <p className="line-clamp-2 text-xs text-slate-700">
                    {ver.summary || 'No project summary.'}
                  </p>

                  <div className="flex flex-wrap gap-2 text-[11px] font-semibold tabular-nums text-[#64748B]">
                    <span className="text-[#16A34A]">{counts.confirmed} Confirmed</span>
                    <span className="text-[#D97706]">{counts.unclear} Unclear</span>
                    <span className="text-[#E11D48]">{counts.missing} Missing</span>
                    <span>
                      · {counts.doneDeliverables}/{counts.totalDeliverables} Deliverables
                    </span>
                  </div>

                  {isRestoring ? (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
                      <p className="text-xs font-semibold text-amber-900">
                        Restore v{ver.versionNumber}? This replaces your current unsaved editor changes with this snapshot.
                      </p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => handleRestore(ver)}
                        >
                          Confirm Restore
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setConfirmRestoreId(null)}
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <Button
                        variant={isSelected ? 'primary' : 'outline'}
                        size="sm"
                        onClick={() => setSelectedId(ver.id)}
                      >
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        View Snapshot
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setConfirmRestoreId(ver.id)}
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        Restore
                      </Button>
                    </div>
                  )}
                </Card>
              );
            })}
          </div>

          {/* Right: Snapshot Inspector + Version Comparison */}
          <div className="space-y-6 lg:col-span-7">
            {selectedVersion && (
              <Card className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                  <div>
                    <h3 className="text-base font-bold text-[#111827]">
                      Snapshot: v{selectedVersion.versionNumber} — {selectedVersion.label}
                    </h3>
                    <p className="text-xs text-[#64748B]">
                      Saved {formatSavedTime(selectedVersion.savedAt)} (read-only snapshot)
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onNavigate(ROUTES.BRIEF)}
                  >
                    Open Active Brief
                  </Button>
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                    Summary Snapshot
                  </p>
                  <p className="mt-1 rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 text-sm text-[#111827]">
                    {selectedVersion.analysisSnapshot.summary || 'No summary.'}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                    Requirements ({selectedVersion.analysisSnapshot.requirements?.length || 0})
                  </p>
                  <ul className="mt-1.5 space-y-1.5">
                    {(selectedVersion.analysisSnapshot.requirements || []).map((req) => (
                      <li
                        key={req.id}
                        className="rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs"
                      >
                        <strong className="text-[#111827]">
                          [{req.id}] {req.title}
                        </strong>{' '}
                        <span className="text-[#64748B]">({req.status})</span>
                        <p className="mt-0.5 text-[#64748B]">{req.reason}</p>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                    Deliverables ({selectedVersion.analysisSnapshot.deliverables?.length || 0})
                  </p>
                  <ul className="mt-1.5 space-y-1 text-xs text-slate-700">
                    {(selectedVersion.analysisSnapshot.deliverables || []).map((d) => (
                      <li key={d.id}>
                        {d.done ? '[x]' : '[ ]'} [{d.id}] {d.title}
                      </li>
                    ))}
                  </ul>
                </div>
              </Card>
            )}

            {/* Version Compare Tool */}
            <Card className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                <h3 className="flex items-center gap-2 text-base font-bold text-[#111827]">
                  <GitCompare className="h-4 w-4 text-[#4F46E5]" aria-hidden="true" />
                  Compare Two Versions
                </h3>
              </div>

              {versions.length < 2 ? (
                <p className="text-sm text-[#64748B]">
                  Save at least 2 versions to compare changes side by side.
                </p>
              ) : (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="compare-version-a"
                        className="mb-1 block text-xs font-semibold text-[#64748B]"
                      >
                        Base Version (A)
                      </label>
                      <select
                        id="compare-version-a"
                        value={versionA?.id || ''}
                        onChange={(e) => setCompareAId(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#111827] focus:border-[#4F46E5] focus:bg-white focus:outline-none"
                      >
                        {versions.map((v) => (
                          <option key={v.id} value={v.id}>
                            v{v.versionNumber} — {v.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="compare-version-b"
                        className="mb-1 block text-xs font-semibold text-[#64748B]"
                      >
                        Compared Version (B)
                      </label>
                      <select
                        id="compare-version-b"
                        value={versionB?.id || ''}
                        onChange={(e) => setCompareBId(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#111827] focus:border-[#4F46E5] focus:bg-white focus:outline-none"
                      >
                        {versions.map((v) => (
                          <option key={v.id} value={v.id}>
                            v{v.versionNumber} — {v.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {comparisonDiff && (
                    <div className="space-y-3 rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 text-xs">
                      {!comparisonDiff.summaryChanged &&
                      comparisonDiff.requirementChanges.length === 0 &&
                      comparisonDiff.questionChanges.length === 0 &&
                      comparisonDiff.deliverableChanges.length === 0 ? (
                        <p className="text-[#64748B]">
                          No differences detected between v{versionA?.versionNumber} and v{versionB?.versionNumber}.
                        </p>
                      ) : (
                        <>
                          {comparisonDiff.summaryChanged && (
                            <div className="space-y-1">
                              <p className="font-bold text-[#4F46E5]">Summary Changed</p>
                              <p className="text-[#64748B]">
                                <strong>v{versionA?.versionNumber}:</strong> {comparisonDiff.summaryA}
                              </p>
                              <p className="text-[#111827]">
                                <strong>v{versionB?.versionNumber}:</strong> {comparisonDiff.summaryB}
                              </p>
                            </div>
                          )}

                          {comparisonDiff.requirementChanges.length > 0 && (
                            <div>
                              <p className="font-bold text-[#111827]">Requirement Changes</p>
                              <ul className="mt-1 list-disc pl-4 space-y-0.5 text-slate-700">
                                {comparisonDiff.requirementChanges.map((msg, i) => (
                                  <li key={i}>{msg}</li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {comparisonDiff.questionChanges.length > 0 && (
                            <div>
                              <p className="font-bold text-[#111827]">Question Changes</p>
                              <ul className="mt-1 list-disc pl-4 space-y-0.5 text-slate-700">
                                {comparisonDiff.questionChanges.map((msg, i) => (
                                  <li key={i}>{msg}</li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {comparisonDiff.deliverableChanges.length > 0 && (
                            <div>
                              <p className="font-bold text-[#111827]">Deliverable Changes</p>
                              <ul className="mt-1 list-disc pl-4 space-y-0.5 text-slate-700">
                                {comparisonDiff.deliverableChanges.map((msg, i) => (
                                  <li key={i}>{msg}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </div>
              )}
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
