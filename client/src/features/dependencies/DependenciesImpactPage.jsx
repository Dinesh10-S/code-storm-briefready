import React, { useMemo, useState } from 'react';
import {
  GitBranch,
  Sparkles,
  ShieldAlert,
  Plus,
  Trash2,
  ArrowRight,
  AlertTriangle,
  Info,
} from 'lucide-react';
import Card from '../../components/ui/Card.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Button from '../../components/ui/Button.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import { PRIORITY_META, STATUS_META } from '../../utils/statusConfig';
import { detectDependencyConflicts } from '../../utils/scopeIntelligence';
import { ROUTES } from '../../app/routes';

const IMPACT_DIMENSIONS = [
  { key: 'design', label: 'Design Impact' },
  { key: 'data', label: 'Data Impact' },
  { key: 'cost', label: 'Cost Impact' },
  { key: 'schedule', label: 'Schedule Impact' },
  { key: 'integrations', label: 'Integrations Impact' },
];

const RELATION_LABELS = {
  DEPENDS_ON: 'Depends on',
  BLOCKED_BY: 'Blocked by',
  BLOCKS: 'Blocks',
};

export default function DependenciesImpactPage({
  analysis,
  localDrafts,
  onAddDraftDependency,
  onRemoveDraftDependency,
  onUpdateDraftImpactNote,
  onInspectRequirement,
  onNavigate,
}) {
  const requirements = useMemo(
    () => (Array.isArray(analysis?.requirements) ? analysis.requirements : []),
    [analysis]
  );

  const [fromReqId, setFromReqId] = useState(requirements[0]?.id || '');
  const [relationType, setRelationType] = useState('DEPENDS_ON');
  const [toReqId, setToReqId] = useState(requirements[1]?.id || requirements[0]?.id || '');
  const [depNote, setDepNote] = useState('');
  const [formError, setFormError] = useState('');

  if (!analysis) {
    return (
      <EmptyState
        icon={GitBranch}
        title="No Active Analysis for Dependencies & Impact"
        description="Analyze a client request first to view backend-supplied dependencies or map local draft relationships between extracted requirements."
        primaryAction={{
          label: 'Start New Analysis',
          icon: Sparkles,
          onClick: () => onNavigate(ROUTES.NEW_ANALYSIS),
        }}
      />
    );
  }

  const reqMap = new Map(requirements.map((r) => [r.id, r]));

  // Backend-supplied fields (only rendered when actually supplied)
  const reqWithBackendData = requirements.filter(
    (r) =>
      (r.dependencies && r.dependencies.length > 0) ||
      (r.blockedBy && r.blockedBy.length > 0) ||
      (r.blocks && r.blocks.length > 0) ||
      Boolean(r.impacts) ||
      Boolean(r.priority)
  );
  const hasGlobalDeps = Array.isArray(analysis.dependencies) && analysis.dependencies.length > 0;
  const hasGlobalImpacts = Boolean(analysis.impacts && Object.keys(analysis.impacts).length > 0);
  const hasBackendData = reqWithBackendData.length > 0 || hasGlobalDeps || hasGlobalImpacts;

  const draftDependencies = Array.isArray(localDrafts?.dependencies)
    ? localDrafts.dependencies
    : [];
  const draftImpacts = localDrafts?.impactNotes || {};
  const conflicts = detectDependencyConflicts(requirements, draftDependencies);

  const effectiveFrom = reqMap.has(fromReqId) ? fromReqId : requirements[0]?.id || '';
  const effectiveTo = reqMap.has(toReqId)
    ? toReqId
    : requirements[1]?.id || requirements[0]?.id || '';

  const handleCreateDraft = (event) => {
    event.preventDefault();
    setFormError('');

    if (requirements.length < 2) {
      setFormError('At least two requirements are needed to link a dependency.');
      return;
    }
    if (!effectiveFrom || !effectiveTo) {
      setFormError('Select both source and target requirements.');
      return;
    }
    if (effectiveFrom === effectiveTo) {
      setFormError('A requirement cannot depend on itself. Choose two different requirements.');
      return;
    }

    onAddDraftDependency({
      fromRequirementId: effectiveFrom,
      relationType,
      toRequirementId: effectiveTo,
      note: depNote.trim(),
    });
    setDepNote('');
  };

  return (
    <div className="space-y-6">
      {/* Scope & Status vs Priority Guidance */}
      <div className="flex items-start gap-3 rounded-2xl border border-indigo-200 bg-white p-4 shadow-xs sm:px-5">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#4F46E5]" aria-hidden="true" />
        <div className="text-xs leading-relaxed text-[#64748B] sm:text-sm">
          <p className="font-semibold text-[#111827]">
            Dependency &amp; Impact Workspace
          </p>
          <p className="mt-0.5">
            Backend-supplied relationships and priorities (<code className="text-xs">BLOCKER | HIGH | LATER</code>) are shown separately from requirement status (<code className="text-xs">CONFIRMED | UNCLEAR | MISSING</code>). Manual entries you add here are clearly marked <strong className="text-[#111827]">Local draft — not submitted</strong> and are never labeled as AI-detected.
          </p>
        </div>
      </div>

      {/* Automated Conflict & Cycle Review */}
      {conflicts.length > 0 && (
        <Card className="border-rose-200 bg-rose-50/50 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[#E11D48]">
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              Dependency Conflicts Detected ({conflicts.length})
            </h2>
            <Badge tone="missing">Review Required</Badge>
          </div>
          <ul className="space-y-1.5 text-xs text-rose-900">
            {conflicts.map((conflict) => (
              <li key={conflict.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/80 px-3 py-2 border border-rose-200">
                <span>
                  <strong>{conflict.kind}:</strong> {conflict.message}
                </span>
                <div className="flex gap-1.5">
                  {conflict.requirementIds.map((reqId) => (
                    <button
                      key={reqId}
                      type="button"
                      onClick={() => onInspectRequirement(reqId)}
                      className="rounded bg-[#111827] px-2 py-0.5 text-[11px] font-bold text-white hover:bg-[#4F46E5]"
                    >
                      {reqId}
                    </button>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {/* Section 1: Backend-Supplied Dependencies & Impacts */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-[#111827]">
            Backend-Supplied Relationships &amp; Impacts
          </h2>
          <Badge tone={hasBackendData ? 'confirmed' : 'neutral'}>
            {hasBackendData ? 'Supplied by Backend' : 'Awaiting Backend Fields'}
          </Badge>
        </div>

        {!hasBackendData ? (
          <EmptyState
            icon={GitBranch}
            badge="Awaiting Backend Data"
            title="No AI-Detected Dependencies or Impacts Supplied"
            description="The /api/analyze response did not include dependencies, blockedBy, blocks, priority, or impacts fields. You can create manual local draft relationships and impact notes below."
          />
        ) : (
          <div className="space-y-4">
            {hasGlobalImpacts && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
                {IMPACT_DIMENSIONS.map((dim) => (
                  <Card key={dim.key} padding="p-4">
                    <div className="flex items-center justify-between gap-1">
                      <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                        {dim.label}
                      </p>
                    </div>
                    <p className="mt-2 text-sm font-medium text-[#111827]">
                      {analysis.impacts?.[dim.key] || 'Not specified'}
                    </p>
                  </Card>
                ))}
              </div>
            )}

            {reqWithBackendData.length > 0 && (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {reqWithBackendData.map((req) => {
                  const statusMeta = STATUS_META[req.status] || STATUS_META.UNCLEAR;
                  const priorityMeta = req.priority ? PRIORITY_META[req.priority] : null;
                  const relatedLinks = [
                    ...(req.dependencies || []).map((id) => ({ type: 'Depends on', id })),
                    ...(req.blockedBy || []).map((id) => ({ type: 'Blocked by', id })),
                    ...(req.blocks || []).map((id) => ({ type: 'Blocks', id })),
                  ];

                  return (
                    <Card key={req.id} className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onInspectRequirement(req.id)}
                            className="rounded bg-[#111827] px-2 py-0.5 text-xs font-bold text-white hover:bg-[#4F46E5] focus:outline-none focus:ring-2 focus:ring-indigo-500"
                          >
                            {req.id}
                          </button>
                          <span
                            className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${statusMeta.badgeClass}`}
                          >
                            Status: {req.status}
                          </span>
                          {req.priority && (
                            <span
                              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                                priorityMeta
                                  ? priorityMeta.badgeClass
                                  : 'border-slate-200 bg-slate-100 text-slate-700'
                              }`}
                            >
                              {req.priority === 'BLOCKER' && (
                                <ShieldAlert className="h-3 w-3" aria-hidden="true" />
                              )}
                              Priority: {priorityMeta ? priorityMeta.label : req.priority}
                            </span>
                          )}
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => onInspectRequirement(req.id)}
                        >
                          Open Req
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                      </div>

                      <p className="text-sm font-bold text-[#111827]">{req.title}</p>

                      {relatedLinks.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {relatedLinks.map((link, idx) => (
                            <button
                              key={`${link.type}-${link.id}-${idx}`}
                              type="button"
                              onClick={() => onInspectRequirement(link.id)}
                              className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-medium text-[#4F46E5] hover:bg-indigo-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                            >
                              <span>{link.type}:</span>
                              <strong>{link.id}</strong>
                            </button>
                          ))}
                        </div>
                      )}

                      {req.impacts && (
                        <div className="grid grid-cols-1 gap-1.5 rounded-xl bg-[#F8FAFC] p-3 text-xs text-slate-700 sm:grid-cols-2">
                          {IMPACT_DIMENSIONS.map((dim) =>
                            req.impacts[dim.key] ? (
                              <p key={dim.key}>
                                <strong>{dim.label}:</strong> {req.impacts[dim.key]}
                              </p>
                            ) : null
                          )}
                        </div>
                      )}
                    </Card>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Section 2: Manual Draft Dependency Relationships */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
          <div>
            <h3 className="text-base font-bold text-[#111827]">
              Manual Draft Relationships ({draftDependencies.length})
            </h3>
            <p className="text-xs text-[#64748B]">
              Link requirements locally on this device to map blockers or execution order.
            </p>
          </div>
          <Badge tone="unclear">Local draft — not submitted</Badge>
        </div>

        {requirements.length < 2 ? (
          <p className="text-sm text-[#64748B]">
            At least two extracted requirements are needed to create a manual dependency link.
          </p>
        ) : (
          <form onSubmit={handleCreateDraft} className="space-y-3">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
              <div className="md:col-span-4">
                <label
                  htmlFor="dep-from-select"
                  className="mb-1 block text-xs font-semibold text-[#64748B]"
                >
                  Source Requirement
                </label>
                <select
                  id="dep-from-select"
                  value={effectiveFrom}
                  onChange={(e) => setFromReqId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#111827] focus:border-[#4F46E5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-200"
                >
                  {requirements.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.id} — {r.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-3">
                <label
                  htmlFor="dep-relation-select"
                  className="mb-1 block text-xs font-semibold text-[#64748B]"
                >
                  Relationship
                </label>
                <select
                  id="dep-relation-select"
                  value={relationType}
                  onChange={(e) => setRelationType(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#111827] focus:border-[#4F46E5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-200"
                >
                  <option value="DEPENDS_ON">Depends on</option>
                  <option value="BLOCKED_BY">Blocked by</option>
                  <option value="BLOCKS">Blocks</option>
                </select>
              </div>

              <div className="md:col-span-5">
                <label
                  htmlFor="dep-to-select"
                  className="mb-1 block text-xs font-semibold text-[#64748B]"
                >
                  Target Requirement
                </label>
                <select
                  id="dep-to-select"
                  value={effectiveTo}
                  onChange={(e) => setToReqId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#111827] focus:border-[#4F46E5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-200"
                >
                  {requirements.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.id} — {r.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="flex-1">
                <label
                  htmlFor="dep-note-input"
                  className="mb-1 block text-xs font-semibold text-[#64748B]"
                >
                  Relationship Note (Optional)
                </label>
                <input
                  id="dep-note-input"
                  type="text"
                  value={depNote}
                  onChange={(e) => setDepNote(e.target.value)}
                  placeholder="e.g. Payment gateway choice affects checkout UI flow"
                  className="w-full rounded-xl border border-slate-300 bg-[#F8FAFC] px-3 py-2 text-sm text-[#111827] focus:border-[#4F46E5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-200"
                />
              </div>
              <Button type="submit" variant="primary" size="md">
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add Draft Dependency
              </Button>
            </div>

            {formError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-[#E11D48]"
              >
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{formError}</span>
              </div>
            )}
          </form>
        )}

        {draftDependencies.length > 0 && (
          <ul className="space-y-2.5 pt-2">
            {draftDependencies.map((dep) => {
              const fromReq = reqMap.get(dep.fromRequirementId);
              const toReq = reqMap.get(dep.toRequirementId);

              return (
                <li
                  key={dep.id}
                  className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <Badge tone="unclear">Local draft — not submitted</Badge>
                      <button
                        type="button"
                        onClick={() => onInspectRequirement(dep.fromRequirementId)}
                        className="rounded bg-[#111827] px-2 py-0.5 font-bold text-white hover:bg-[#4F46E5]"
                      >
                        {dep.fromRequirementId}
                      </button>
                      <span className="font-semibold text-[#4F46E5]">
                        {RELATION_LABELS[dep.relationType] || dep.relationType}
                      </span>
                      <button
                        type="button"
                        onClick={() => onInspectRequirement(dep.toRequirementId)}
                        className="rounded bg-[#111827] px-2 py-0.5 font-bold text-white hover:bg-[#4F46E5]"
                      >
                        {dep.toRequirementId}
                      </button>
                    </div>
                    <p className="text-xs text-[#64748B]">
                      {fromReq?.title || dep.fromRequirementId} →{' '}
                      {toReq?.title || dep.toRequirementId}
                    </p>
                    {dep.note && (
                      <p className="text-xs text-[#111827]">Note: {dep.note}</p>
                    )}
                  </div>

                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => onRemoveDraftDependency(dep.id)}
                    aria-label={`Remove dependency ${dep.fromRequirementId} to ${dep.toRequirementId}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Remove
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      {/* Section 3: Local Draft Impact Notes */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
          <div>
            <h3 className="text-base font-bold text-[#111827]">
              Draft Delivery Impact Notes
            </h3>
            <p className="text-xs text-[#64748B]">
              Record manual assessment notes across design, data, cost, schedule, and integrations.
            </p>
          </div>
          <Badge tone="unclear">Local draft — not submitted</Badge>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {IMPACT_DIMENSIONS.map((dim) => (
            <div key={dim.key}>
              <label
                htmlFor={`draft-impact-${dim.key}`}
                className="mb-1 block text-xs font-semibold text-[#64748B]"
              >
                {dim.label}
              </label>
              <textarea
                id={`draft-impact-${dim.key}`}
                rows={2}
                value={draftImpacts[dim.key] || ''}
                onChange={(e) => onUpdateDraftImpactNote(dim.key, e.target.value)}
                placeholder={`Add local draft ${dim.label.toLowerCase()} note...`}
                className="w-full resize-y rounded-xl border border-slate-300 bg-[#F8FAFC] px-3 py-2 text-sm text-[#111827] placeholder:text-slate-400 focus:border-[#4F46E5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
