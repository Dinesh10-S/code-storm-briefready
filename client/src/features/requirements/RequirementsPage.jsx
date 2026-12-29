import React, { useMemo, useState } from 'react';
import {
  Search,
  LayoutGrid,
  Table2,
  Sparkles,
  CheckCircle2,
  HelpCircle,
  AlertTriangle,
  Quote,
  Lock,
  MessageSquareQuote,
  GitBranch,
  X,
} from 'lucide-react';
import Card from '../../components/ui/Card.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Button from '../../components/ui/Button.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import RequirementCard from '../../components/RequirementCard.jsx';
import { filterAndSortRequirements } from '../../utils/evidenceHelpers';
import { PRIORITY_META, STATUS_META } from '../../utils/statusConfig';
import { ROUTES } from '../../app/routes';

const STATUS_ICONS = {
  CONFIRMED: CheckCircle2,
  UNCLEAR: HelpCircle,
  MISSING: AlertTriangle,
};

export default function RequirementsPage({
  analysis,
  searchQuery,
  onSearchChange,
  onUpdateRequirement,
  onNavigate,
  defaultViewMode = 'table',
}) {
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('id'); // 'id' | 'title'
  const [viewMode, setViewMode] = useState(defaultViewMode); // 'table' | 'board'
  const [selectedId, setSelectedId] = useState(null);

  const requirements = useMemo(
    () => (Array.isArray(analysis?.requirements) ? analysis.requirements : []),
    [analysis]
  );
  const questions = useMemo(
    () => (Array.isArray(analysis?.clientQuestions) ? analysis.clientQuestions : []),
    [analysis]
  );

  const filtered = useMemo(
    () =>
      filterAndSortRequirements(requirements, {
        searchQuery,
        statusFilter,
        sortBy,
      }),
    [requirements, searchQuery, statusFilter, sortBy]
  );

  const selectedReqIndex = useMemo(() => {
    if (!selectedId) return -1;
    return filtered.findIndex((r) => r.id === selectedId);
  }, [filtered, selectedId]);

  const selectedReq = useMemo(() => {
    if (!selectedId) return null;
    return requirements.find((r) => r.id === selectedId) || null;
  }, [requirements, selectedId]);

  const linkedQuestions = useMemo(() => {
    if (!selectedReq) return [];
    return questions.filter(
      (q) =>
        Array.isArray(q.relatedRequirementIds) &&
        q.relatedRequirementIds.includes(selectedReq.id)
    );
  }, [questions, selectedReq]);

  if (!analysis) {
    return (
      <EmptyState
        icon={Sparkles}
        title="No Requirements Extracted Yet"
        description="Run a client request analysis first to search, filter, sort, and inspect requirements."
        primaryAction={{
          label: 'Start New Analysis',
          icon: Sparkles,
          onClick: () => onNavigate(ROUTES.NEW_ANALYSIS),
        }}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Toolbar: Search, Filter, Sort, View Toggle */}
      <Card padding="p-4 sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search by ID, title, explanation, or evidence…"
              aria-label="Search requirements"
              className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] py-2 pl-9 pr-3 text-sm text-[#111827] placeholder:text-slate-400 focus:border-[#4F46E5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-200"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Filter requirements by status">
              {['ALL', 'CONFIRMED', 'UNCLEAR', 'MISSING'].map((status) => (
                <button
                  key={status}
                  type="button"
                  role="tab"
                  aria-selected={statusFilter === status}
                  onClick={() => setStatusFilter(status)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                    statusFilter === status
                      ? 'bg-[#4F46E5] text-white'
                      : 'border border-slate-200 bg-[#F8FAFC] text-slate-700 hover:border-indigo-300'
                  }`}
                >
                  {status === 'ALL' ? 'All' : STATUS_META[status].label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <label htmlFor="req-sort-select" className="text-xs font-medium text-[#64748B]">
                Sort:
              </label>
              <select
                id="req-sort-select"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="rounded-lg border border-slate-200 bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-medium text-[#111827] focus:border-[#4F46E5] focus:outline-none focus:ring-2 focus:ring-indigo-200"
              >
                <option value="id">Identifier (ID)</option>
                <option value="title">Title (A–Z)</option>
              </select>
            </div>

            <div className="inline-flex rounded-lg border border-slate-200 bg-[#F8FAFC] p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                aria-label="Table view"
                aria-pressed={viewMode === 'table'}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold ${
                  viewMode === 'table'
                    ? 'bg-white text-[#4F46E5] shadow-xs'
                    : 'text-[#64748B] hover:text-[#111827]'
                }`}
              >
                <Table2 className="h-3.5 w-3.5" aria-hidden="true" />
                Table
              </button>
              <button
                type="button"
                onClick={() => setViewMode('board')}
                aria-label="Card board view"
                aria-pressed={viewMode === 'board'}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold ${
                  viewMode === 'board'
                    ? 'bg-white text-[#4F46E5] shadow-xs'
                    : 'text-[#64748B] hover:text-[#111827]'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                Cards
              </button>
            </div>
          </div>
        </div>
      </Card>

      {requirements.length === 0 ? (
        <EmptyState
          icon={Sparkles}
          title="No Requirements Returned"
          description="The backend completed analysis with an empty requirements array."
          primaryAction={{
            label: 'Analyze Another Request',
            onClick: () => onNavigate(ROUTES.NEW_ANALYSIS),
          }}
        />
      ) : filtered.length === 0 ? (
        <Card className="text-center py-10">
          <p className="text-sm font-semibold text-[#111827]">
            No requirements match your current search or filter.
          </p>
          <Button
            variant="outline"
            size="sm"
            className="mt-3"
            onClick={() => {
              onSearchChange('');
              setStatusFilter('ALL');
            }}
          >
            Reset Filters
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          {/* Main Table or Card List */}
          <div className={selectedReq ? 'xl:col-span-7' : 'xl:col-span-12'}>
            {viewMode === 'table' ? (
              <Card padding="p-0" className="overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead className="border-b border-slate-200 bg-[#F8FAFC] text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                      <tr>
                        <th className="px-4 py-3">ID</th>
                        <th className="px-4 py-3">Requirement</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Priority</th>
                        <th className="px-4 py-3 text-right">Details</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {filtered.map((req) => {
                        const meta = STATUS_META[req.status] || STATUS_META.UNCLEAR;
                        const Icon = STATUS_ICONS[req.status] || HelpCircle;
                        const isSelected = selectedReq?.id === req.id;
                        const priorityMeta = req.priority
                          ? PRIORITY_META[req.priority]
                          : null;

                        return (
                          <tr
                            key={req.id}
                            className={`transition hover:bg-slate-50 ${
                              isSelected ? 'bg-indigo-50/50' : ''
                            }`}
                          >
                            <td className="px-4 py-3 align-top">
                              <span className="rounded bg-[#111827] px-2 py-0.5 text-xs font-semibold tabular-nums text-white">
                                {req.id}
                              </span>
                            </td>
                            <td className="px-4 py-3 align-top">
                              <p className="font-semibold text-[#111827]">
                                {req.title?.trim() || 'Untitled requirement'}
                              </p>
                              <p className="mt-0.5 line-clamp-2 text-xs text-[#64748B]">
                                {req.reason?.trim() || 'No explanation provided.'}
                              </p>
                            </td>
                            <td className="px-4 py-3 align-top whitespace-nowrap">
                              <span
                                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.badgeClass}`}
                              >
                                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                                {req.status}
                              </span>
                            </td>
                            <td className="px-4 py-3 align-top whitespace-nowrap">
                              {req.priority ? (
                                <span
                                  className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                                    priorityMeta
                                      ? priorityMeta.badgeClass
                                      : 'border-slate-200 bg-slate-100 text-slate-700'
                                  }`}
                                >
                                  {priorityMeta ? priorityMeta.label : req.priority}
                                </span>
                              ) : (
                                <span className="text-xs text-slate-400">Not supplied</span>
                              )}
                            </td>
                            <td className="px-4 py-3 align-top text-right whitespace-nowrap">
                              <Button
                                variant={isSelected ? 'primary' : 'outline'}
                                size="sm"
                                onClick={() =>
                                  setSelectedId(isSelected ? null : req.id)
                                }
                              >
                                {isSelected ? 'Close' : 'Inspect'}
                              </Button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </Card>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {filtered.map((req) => (
                  <div key={req.id} className="space-y-2">
                    <RequirementCard
                      requirement={req}
                      onUpdate={onUpdateRequirement}
                    />
                    <div className="flex justify-end">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          setSelectedId(selectedReq?.id === req.id ? null : req.id)
                        }
                      >
                        {selectedReq?.id === req.id ? 'Hide Detail Panel' : 'Open Detail Panel'}
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Expandable / Side Detail Panel */}
          {selectedReq && (
            <aside
              aria-label={`Requirement ${selectedReq.id} detail panel`}
              className="xl:col-span-5"
            >
              <Card className="sticky top-20 space-y-5 border-indigo-200">
                <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-[#111827] px-2 py-0.5 text-xs font-bold text-white">
                        {selectedReq.id}
                      </span>
                      <Badge
                        tone={
                          selectedReq.status === 'CONFIRMED'
                            ? 'confirmed'
                            : selectedReq.status === 'UNCLEAR'
                              ? 'unclear'
                              : 'missing'
                        }
                      >
                        <Lock className="h-3 w-3" aria-hidden="true" />
                        Status: {selectedReq.status}
                      </Badge>
                    </div>
                    <p className="mt-1.5 text-xs text-[#64748B]">
                      Status and Priority are tracked separately. Status remains locked to the analysis classification.
                    </p>
                  </div>

                  <div className="flex items-center gap-1">
                    {filtered.length > 1 && selectedReqIndex >= 0 && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            const prevIdx =
                              (selectedReqIndex - 1 + filtered.length) % filtered.length;
                            setSelectedId(filtered[prevIdx].id);
                          }}
                          aria-label="Previous requirement"
                          title="Previous requirement"
                          className="rounded-lg border border-slate-200 px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
                        >
                          Prev
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const nextIdx = (selectedReqIndex + 1) % filtered.length;
                            setSelectedId(filtered[nextIdx].id);
                          }}
                          aria-label="Next requirement"
                          title="Next requirement"
                          className="rounded-lg border border-slate-200 px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
                        >
                          Next
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => setSelectedId(null)}
                      aria-label="Close detail panel"
                      className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-[#111827]"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {/* Editable Title & Explanation */}
                <div className="space-y-3">
                  <div>
                    <label
                      htmlFor="detail-panel-title"
                      className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#64748B]"
                    >
                      Title (Editable)
                    </label>
                    <input
                      id="detail-panel-title"
                      type="text"
                      value={selectedReq.title}
                      onChange={(e) =>
                        onUpdateRequirement(selectedReq.id, { title: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-300 bg-[#F8FAFC] px-3 py-2 text-sm font-semibold text-[#111827] focus:border-[#4F46E5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-200"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="detail-panel-reason"
                      className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#64748B]"
                    >
                      Explanation (Editable)
                    </label>
                    <textarea
                      id="detail-panel-reason"
                      rows={3}
                      value={selectedReq.reason}
                      onChange={(e) =>
                        onUpdateRequirement(selectedReq.id, { reason: e.target.value })
                      }
                      className="w-full resize-y rounded-xl border border-slate-300 bg-[#F8FAFC] px-3 py-2 text-sm text-slate-800 focus:border-[#4F46E5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-200"
                    />
                  </div>
                </div>

                {/* Priority (only when supplied by backend) */}
                <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                    Priority (Blocker / High / Later)
                  </p>
                  <p className="mt-1 text-sm font-medium text-[#111827]">
                    {selectedReq.priority
                      ? PRIORITY_META[selectedReq.priority]?.label || selectedReq.priority
                      : 'Not supplied by backend for this requirement.'}
                  </p>
                </div>

                {/* Supporting Evidence (Read-only) */}
                <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5">
                  <div className="mb-1 flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                      <Quote className="h-3.5 w-3.5" aria-hidden="true" />
                      Supporting Evidence
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] text-[#64748B]">
                      <Lock className="h-3 w-3" aria-hidden="true" />
                      Read-only
                    </span>
                  </div>
                  <p className="text-sm italic text-[#111827]">
                    {selectedReq.evidence?.trim()
                      ? `“${selectedReq.evidence.trim()}”`
                      : 'No supporting evidence quote in the original client request.'}
                  </p>
                </div>

                {/* Linked Client Questions */}
                <div className="space-y-2">
                  <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                    <MessageSquareQuote className="h-3.5 w-3.5 text-[#4F46E5]" aria-hidden="true" />
                    Linked Client Questions ({linkedQuestions.length})
                  </h4>
                  {linkedQuestions.length === 0 ? (
                    <p className="text-xs text-[#64748B]">
                      No client questions are linked to {selectedReq.id}.
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {linkedQuestions.map((q) => (
                        <li
                          key={q.id}
                          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-[#111827]"
                        >
                          <strong className="text-[#4F46E5]">{q.id}:</strong> {q.question}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Dependencies & Impacts (only when supplied by backend) */}
                <div className="space-y-1.5 border-t border-slate-200 pt-3">
                  <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                    <GitBranch className="h-3.5 w-3.5 text-[#7C3AED]" aria-hidden="true" />
                    Dependencies &amp; Impact
                  </h4>
                  {selectedReq.dependencies?.length ||
                  selectedReq.blockedBy?.length ||
                  selectedReq.blocks?.length ||
                  selectedReq.impacts ? (
                    <div className="space-y-1 text-xs text-slate-700">
                      {selectedReq.dependencies?.length > 0 && (
                        <p>Dependencies: {selectedReq.dependencies.join(', ')}</p>
                      )}
                      {selectedReq.blockedBy?.length > 0 && (
                        <p>Blocked by: {selectedReq.blockedBy.join(', ')}</p>
                      )}
                      {selectedReq.blocks?.length > 0 && (
                        <p>Blocks: {selectedReq.blocks.join(', ')}</p>
                      )}
                    </div>
                  ) : (
                    <p className="text-xs text-[#64748B]">
                      No dependency or impact metadata supplied by backend yet.
                    </p>
                  )}
                </div>
              </Card>
            </aside>
          )}
        </div>
      )}
    </div>
  );
}
