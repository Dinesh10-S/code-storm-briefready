import React from 'react';
import {
  CheckCircle2,
  HelpCircle,
  AlertTriangle,
  Sparkles,
  FolderKanban,
  MessageSquareQuote,
  ArrowRight,
  ShieldAlert,
  FileText,
  Clock,
} from 'lucide-react';
import Card from '../../components/ui/Card.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Button from '../../components/ui/Button.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import NextBestActionPanel from './NextBestActionPanel.jsx';
import { ROUTES } from '../../app/routes';

export default function OverviewDashboard({
  analysis,
  projects = [],
  activeProjectName,
  projectType,
  counts,
  nextBestAction,
  onOpenProject,
  onNavigate,
}) {
  const hasAnalysis = Boolean(analysis);
  const requirements = Array.isArray(analysis?.requirements) ? analysis.requirements : [];
  const questions = Array.isArray(analysis?.clientQuestions) ? analysis.clientQuestions : [];
  const deliverables = Array.isArray(analysis?.deliverables) ? analysis.deliverables : [];

  const hasPriorityData = requirements.some((r) => Boolean(r.priority));
  const unresolvedBlockers = hasPriorityData
    ? requirements.filter((r) => r.priority === 'BLOCKER' && r.status !== 'CONFIRMED')
    : [];

  const deliverablesDone = deliverables.filter((d) => d.done).length;

  return (
    <div className="space-y-6">
      {/* Guided Next Best Action Panel */}
      <NextBestActionPanel
        nextBestAction={nextBestAction}
        hasAnalysis={hasAnalysis}
        onNavigate={onNavigate}
        onOpenSample={() => onNavigate(ROUTES.LANDING)}
      />

      {/* Scope Notice Banner */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={hasAnalysis ? 'confirmed' : 'neutral'}>
              {activeProjectName
                ? `${activeProjectName} · Saved on this device`
                : hasAnalysis
                  ? 'Current Session Analysis (Unsaved)'
                  : 'No Active Session'}
            </Badge>
            {hasAnalysis && projectType && <Badge tone="indigo">{projectType}</Badge>}
          </div>
          <h2 className="mt-2 text-lg font-bold text-[#111827]">
            {hasAnalysis
              ? 'Active Requirements Intelligence Summary'
              : 'Start an analysis or open a locally saved project'}
          </h2>
          <p className="mt-0.5 text-sm text-[#64748B]">
            {hasAnalysis
              ? 'Counts below are derived strictly from your active project session.'
              : 'No fake statistics are generated. Run a client request analysis via /api/analyze or open a saved project from this device.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {hasAnalysis && (
            <Button variant="outline" size="md" onClick={() => onNavigate(ROUTES.BRIEF)}>
              <FileText className="h-4 w-4 text-[#4F46E5]" aria-hidden="true" />
              Project Brief
            </Button>
          )}
          <Button variant="primary" size="md" onClick={() => onNavigate(ROUTES.NEW_ANALYSIS)}>
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            Start New Analysis
          </Button>
        </div>
      </div>

      {/* Real Metric Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card padding="p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
            Total Requirements
          </p>
          <p className="mt-2 text-3xl font-extrabold tabular-nums text-[#111827]">
            {counts.total}
          </p>
          <p className="mt-1 text-xs text-[#64748B]">
            {hasAnalysis ? 'In current session' : 'Awaiting analysis'}
          </p>
        </Card>

        <Card padding="p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#16A34A]">
              Confirmed
            </p>
            <CheckCircle2 className="h-4 w-4 text-[#16A34A]" aria-hidden="true" />
          </div>
          <p className="mt-2 text-3xl font-extrabold tabular-nums text-[#16A34A]">
            {counts.confirmed}
          </p>
          <p className="mt-1 text-xs text-[#64748B]">Evidence-backed scope</p>
        </Card>

        <Card padding="p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#D97706]">
              Unclear
            </p>
            <HelpCircle className="h-4 w-4 text-[#D97706]" aria-hidden="true" />
          </div>
          <p className="mt-2 text-3xl font-extrabold tabular-nums text-[#D97706]">
            {counts.unclear}
          </p>
          <p className="mt-1 text-xs text-[#64748B]">Needs client clarity</p>
        </Card>

        <Card padding="p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#E11D48]">
              Missing
            </p>
            <AlertTriangle className="h-4 w-4 text-[#E11D48]" aria-hidden="true" />
          </div>
          <p className="mt-2 text-3xl font-extrabold tabular-nums text-[#E11D48]">
            {counts.missing}
          </p>
          <p className="mt-1 text-xs text-[#64748B]">Unstated scope items</p>
        </Card>
      </div>

      {/* Blockers (only when actual priority data exists) + Pending Questions */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-base font-bold text-[#111827]">
              <ShieldAlert className="h-4 w-4 text-[#7C3AED]" aria-hidden="true" />
              Unresolved Blockers
            </h3>
            {hasPriorityData && (
              <Badge tone={unresolvedBlockers.length > 0 ? 'missing' : 'confirmed'}>
                {unresolvedBlockers.length} blockers
              </Badge>
            )}
          </div>

          {!hasAnalysis ? (
            <p className="text-sm text-[#64748B]">
              Run an analysis to inspect requirement statuses and blockers.
            </p>
          ) : !hasPriorityData ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-[#F8FAFC] p-4 text-sm text-[#64748B]">
              Priority metadata (<code className="text-xs">priority: BLOCKER | HIGH | LATER</code>) was not supplied by the backend for this analysis.
            </div>
          ) : unresolvedBlockers.length === 0 ? (
            <p className="text-sm text-[#16A34A]">
              No unresolved blocker requirements in the current session.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {unresolvedBlockers.map((req) => (
                <li
                  key={req.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50/50 px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#111827]">
                      [{req.id}] {req.title}
                    </p>
                    <p className="text-xs text-[#64748B]">Status: {req.status}</p>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onNavigate(ROUTES.REQUIREMENTS)}
                  >
                    Inspect
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-base font-bold text-[#111827]">
              <MessageSquareQuote className="h-4 w-4 text-[#4F46E5]" aria-hidden="true" />
              Pending Clarification Questions
            </h3>
            {hasAnalysis && <Badge tone="indigo">{questions.length} total</Badge>}
          </div>

          {!hasAnalysis ? (
            <p className="text-sm text-[#64748B]">
              Clarification questions from your session analysis will appear here.
            </p>
          ) : questions.length === 0 ? (
            <p className="text-sm text-[#64748B]">
              No clarification questions were returned for this session.
            </p>
          ) : (
            <div className="space-y-2.5">
              {questions.slice(0, 3).map((q) => (
                <div
                  key={q.id}
                  className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5"
                >
                  <span className="text-xs font-bold text-[#4F46E5]">{q.id}</span>
                  <p className="mt-0.5 text-sm text-[#111827]">{q.question}</p>
                </div>
              ))}
              <div className="pt-1">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onNavigate(ROUTES.QUESTIONS)}
                >
                  Review All Questions ({questions.length})
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              </div>
            </div>
          )}
        </Card>
      </div>

      {/* Recent Locally Saved Projects + Current Session Activity */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {projects.length === 0 ? (
          <EmptyState
            icon={FolderKanban}
            badge="Saved on this device"
            title="No Saved Projects Yet"
            description="Analyze a client request and save it in Projects to reopen and continue editing across refreshes on this browser."
            primaryAction={{
              label: 'Start New Analysis',
              icon: Sparkles,
              onClick: () => onNavigate(ROUTES.NEW_ANALYSIS),
            }}
            secondaryAction={{
              label: 'Open Projects',
              onClick: () => onNavigate(ROUTES.PROJECTS),
            }}
          />
        ) : (
          <Card className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-base font-bold text-[#111827]">
                <FolderKanban className="h-4 w-4 text-[#4F46E5]" aria-hidden="true" />
                Recent Projects ({projects.length})
              </h3>
              <Badge tone="neutral">Saved on this device</Badge>
            </div>

            <ul className="space-y-2.5">
              {projects.slice(0, 3).map((proj) => (
                <li
                  key={proj.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#111827]">
                      {proj.name}
                    </p>
                    <p className="flex items-center gap-1 text-[11px] text-[#64748B]">
                      <Clock className="h-3 w-3" aria-hidden="true" />
                      {new Date(proj.updatedAt).toLocaleDateString()} · {proj.projectType}
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      onOpenProject(proj.id);
                      onNavigate(ROUTES.BRIEF);
                    }}
                  >
                    Open
                  </Button>
                </li>
              ))}
            </ul>

            <Button
              variant="ghost"
              size="sm"
              onClick={() => onNavigate(ROUTES.PROJECTS)}
            >
              Manage All Projects
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </Card>
        )}

        <Card>
          <h3 className="text-base font-bold text-[#111827]">Current Session Activity</h3>
          {!hasAnalysis ? (
            <p className="mt-2 text-sm text-[#64748B]">
              No analysis has been executed in this session yet.
            </p>
          ) : (
            <div className="mt-3 space-y-3">
              <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                  Brief Summary
                </p>
                <p className="mt-1 text-sm text-[#111827]">
                  {analysis.summary?.trim() || 'No summary provided.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B]">
                <span>
                  Deliverables progress:{' '}
                  <strong className="text-[#111827]">
                    {deliverablesDone}/{deliverables.length} completed
                  </strong>
                </span>
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onNavigate(ROUTES.EVIDENCE)}
                  >
                    Evidence Audit
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onNavigate(ROUTES.EXPORT)}
                  >
                    Export PDF / DOCX
                  </Button>
                </div>
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
