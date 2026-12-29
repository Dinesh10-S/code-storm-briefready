import React, { useState } from 'react';
import {
  FolderKanban,
  Sparkles,
  Save,
  FolderOpen,
  Pencil,
  Trash2,
  Check,
  X,
  HardDrive,
  AlertTriangle,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import Card from '../../components/ui/Card.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Button from '../../components/ui/Button.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import { ROUTES } from '../../app/routes';

function formatTimestamp(iso) {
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

export default function ProjectsPage({
  projects,
  activeProjectId,
  activeProjectName,
  analysis,
  projectType,
  counts,
  persistenceStatus = { state: 'checking', message: 'Checking PostgreSQL availability…' },
  onSaveProject,
  onOpenProject,
  onRenameProject,
  onDeleteProject,
  onStartNewAnalysis,
  onNavigate,
}) {
  const [newProjectName, setNewProjectName] = useState(activeProjectName || '');
  const [saveFeedback, setSaveFeedback] = useState(null); // { type: 'success' | 'error', text: string }
  const [renamingId, setRenamingId] = useState(null);
  const [renameValue, setRenameValue] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const handleSaveSubmit = (event) => {
    event.preventDefault();
    setSaveFeedback(null);
    const targetName = newProjectName.trim();
    if (!targetName) {
      setSaveFeedback({
        type: 'error',
        text: 'Please enter a project name before saving.',
      });
      return;
    }

    try {
      const saved = onSaveProject({
        id: activeProjectId || undefined,
        name: targetName,
      });
      setNewProjectName(saved.name);
      setSaveFeedback({
        type: 'success',
        text: `Saved "${saved.name}" to the browser recovery copy. PostgreSQL synchronization runs automatically when available.`,
      });
    } catch (err) {
      setSaveFeedback({
        type: 'error',
        text: err?.message || 'Unable to save project locally.',
      });
    }
  };

  const handleSaveAsNew = () => {
    setSaveFeedback(null);
    const targetName = newProjectName.trim();
    if (!targetName) {
      setSaveFeedback({
        type: 'error',
        text: 'Please enter a project name before saving a new copy.',
      });
      return;
    }

    try {
      const saved = onSaveProject({
        id: undefined,
        name: targetName,
        forceNew: true,
      });
      setNewProjectName(saved.name);
      setSaveFeedback({
        type: 'success',
        text: `Saved new project "${saved.name}" to the browser recovery copy. PostgreSQL synchronization runs automatically when available.`,
      });
    } catch (err) {
      setSaveFeedback({
        type: 'error',
        text: err?.message || 'Unable to save new project locally.',
      });
    }
  };

  const handleConfirmRename = (projectId) => {
    setSaveFeedback(null);
    try {
      onRenameProject(projectId, renameValue);
      setRenamingId(null);
      setRenameValue('');
      setSaveFeedback({
        type: 'success',
        text: 'Project renamed in the browser recovery copy. PostgreSQL synchronization runs automatically when available.',
      });
    } catch (err) {
      setSaveFeedback({
        type: 'error',
        text: err?.message || 'Unable to rename project.',
      });
    }
  };

  const handleConfirmDelete = (projectId) => {
    const target = projects.find((p) => p.id === projectId);
    onDeleteProject(projectId);
    setConfirmDeleteId(null);
    setSaveFeedback({
      type: 'success',
      text: `Deleted project "${target?.name || 'Project'}" locally; any pending server deletion will retry when connected.`,
    });
  };

  return (
    <div className="space-y-6">
      {/* Honest local recovery + live PostgreSQL sync status */}
      <div className="flex flex-col gap-2 rounded-2xl border border-indigo-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-[#4F46E5]">
            <HardDrive className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-bold text-[#111827]">
                {persistenceStatus.state === 'synced' ? 'PostgreSQL Project Workspace' : 'Project Workspace'}
              </h2>
              <Badge tone={persistenceStatus.state === 'synced' ? 'confirmed' : persistenceStatus.state === 'error' ? 'missing' : persistenceStatus.state === 'syncing' ? 'violet' : 'indigo'}>
                {persistenceStatus.state === 'checking' ? 'Checking database' : persistenceStatus.state === 'syncing' ? 'Synchronizing' : persistenceStatus.state === 'synced' ? 'PostgreSQL synced' : persistenceStatus.state === 'offline' ? 'Offline · local backup' : persistenceStatus.state === 'error' ? 'Sync needs attention' : 'Local backup active'}
              </Badge>
            </div>
            <p className="mt-0.5 text-xs text-[#64748B]">
              {persistenceStatus.message} Browser storage remains a recovery copy. This anonymous workspace is not an authenticated multi-user sharing system.
            </p>
          </div>
        </div>

        <Button
          variant="primary"
          size="sm"
          onClick={() => {
            onStartNewAnalysis();
            onNavigate(ROUTES.NEW_ANALYSIS);
          }}
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          New Analysis
        </Button>
      </div>

      {/* Save Current Session Card */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
          <div>
            <h3 className="text-base font-bold text-[#111827]">
              {analysis ? 'Save Current Analysis as a Project' : 'Current Session'}
            </h3>
            <p className="text-xs text-[#64748B]">
              {analysis
                ? `Active draft includes ${counts.total} requirements (${counts.confirmed} Confirmed, ${counts.unclear} Unclear, ${counts.missing} Missing).`
                : 'Run an analysis first to save it as a named project on this device.'}
            </p>
          </div>
          {activeProjectId && (
            <Badge tone="confirmed">Editing: {activeProjectName || 'Saved Project'}</Badge>
          )}
        </div>

        {analysis ? (
          <form onSubmit={handleSaveSubmit} className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label
                htmlFor="save-project-name-input"
                className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#64748B]"
              >
                Project Name
              </label>
              <input
                id="save-project-name-input"
                type="text"
                value={newProjectName}
                onChange={(e) => setNewProjectName(e.target.value)}
                placeholder="e.g. Sweet Crust Bakery Website"
                className="w-full rounded-xl border border-slate-300 bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#111827] placeholder:text-slate-400 focus:border-[#4F46E5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button type="submit" variant="primary" size="md">
                <Save className="h-4 w-4" aria-hidden="true" />
                {activeProjectId ? 'Update Saved Project' : 'Save Project'}
              </Button>
              {activeProjectId && (
                <Button type="button" variant="outline" size="md" onClick={handleSaveAsNew}>
                  Save as New Copy
                </Button>
              )}
            </div>
          </form>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-slate-200 bg-[#F8FAFC] p-4">
            <p className="text-sm text-[#64748B]">
              No active analysis in the current session yet.
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => onNavigate(ROUTES.NEW_ANALYSIS)}
            >
              Go to New Analysis
            </Button>
          </div>
        )}

        {saveFeedback && (
          <div
            role={saveFeedback.type === 'error' ? 'alert' : 'status'}
            className={`flex items-start gap-2 rounded-xl border px-4 py-3 text-sm ${
              saveFeedback.type === 'error'
                ? 'border-rose-200 bg-rose-50 text-[#E11D48]'
                : 'border-green-200 bg-green-50 text-green-900'
            }`}
          >
            {saveFeedback.type === 'error' ? (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#16A34A]" aria-hidden="true" />
            )}
            <span>{saveFeedback.text}</span>
          </div>
        )}
      </Card>

      {/* Saved Projects List */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-[#111827]">
            Saved Projects ({projects.length})
          </h3>
          <span className="text-xs text-[#64748B]">{persistenceStatus.state === 'synced' ? 'PostgreSQL mirror + browser recovery copies' : 'Browser recovery copies · server sync pending or unavailable'}</span>
        </div>

        {projects.length === 0 ? (
          <EmptyState
            icon={FolderKanban}
            badge="Saved on this device"
            title="No Saved Projects Yet"
            description="Analyze a client request and save it above to reopen, rename, edit, and version it across browser refreshes."
            primaryAction={{
              label: 'Start New Analysis',
              icon: Sparkles,
              onClick: () => onNavigate(ROUTES.NEW_ANALYSIS),
            }}
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {projects.map((proj) => {
              const reqs = Array.isArray(proj.analysis?.requirements)
                ? proj.analysis.requirements
                : [];
              const confirmed = reqs.filter((r) => r.status === 'CONFIRMED').length;
              const unclear = reqs.filter((r) => r.status === 'UNCLEAR').length;
              const missing = reqs.filter((r) => r.status === 'MISSING').length;
              const isActive = proj.id === activeProjectId;
              const isRenaming = renamingId === proj.id;
              const isDeleting = confirmDeleteId === proj.id;

              return (
                <Card
                  key={proj.id}
                  className={`flex flex-col justify-between gap-4 ${
                    isActive ? 'border-[#4F46E5] ring-2 ring-indigo-100' : ''
                  }`}
                >
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge tone={persistenceStatus.state === 'synced' ? 'confirmed' : 'neutral'}>{persistenceStatus.state === 'synced' ? 'PostgreSQL mirror' : 'Browser recovery'}</Badge>
                        <Badge tone="indigo">{proj.projectType}</Badge>
                        {isActive && <Badge tone="confirmed">Currently Open</Badge>}
                      </div>
                      <span className="font-mono text-[11px] text-slate-400">
                        {proj.id.slice(0, 14)}
                      </span>
                    </div>

                    {isRenaming ? (
                      <div className="flex items-center gap-2">
                        <label htmlFor={`rename-input-${proj.id}`} className="sr-only">
                          Rename project {proj.name}
                        </label>
                        <input
                          id={`rename-input-${proj.id}`}
                          type="text"
                          value={renameValue}
                          onChange={(e) => setRenameValue(e.target.value)}
                          className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-[#111827] focus:border-[#4F46E5] focus:outline-none focus:ring-2 focus:ring-indigo-200"
                        />
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => handleConfirmRename(proj.id)}
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          Save
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setRenamingId(null);
                            setRenameValue('');
                          }}
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                      </div>
                    ) : (
                      <h4 className="text-base font-bold text-[#111827]">{proj.name}</h4>
                    )}

                    <p className="line-clamp-2 text-xs leading-relaxed text-[#64748B]">
                      {proj.analysis?.summary?.trim() ||
                        proj.requestText?.trim() ||
                        'No summary available.'}
                    </p>

                    <div className="flex flex-wrap items-center gap-3 text-xs font-semibold tabular-nums">
                      <span className="text-[#16A34A]">{confirmed} Confirmed</span>
                      <span className="text-[#D97706]">{unclear} Unclear</span>
                      <span className="text-[#E11D48]">{missing} Missing</span>
                    </div>

                    <p className="flex items-center gap-1.5 text-[11px] text-[#64748B]">
                      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                      Last updated: {formatTimestamp(proj.updatedAt)}
                    </p>
                  </div>

                  {isDeleting ? (
                    <div className="rounded-xl border border-rose-200 bg-rose-50 p-3">
                      <p className="text-xs font-semibold text-rose-900">
                        Delete &ldquo;{proj.name}&rdquo; and its local version history? This cannot be undone.
                      </p>
                      <div className="mt-2.5 flex flex-wrap gap-2">
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => handleConfirmDelete(proj.id)}
                        >
                          Confirm Delete
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setConfirmDeleteId(null)}
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                      <Button
                        variant={isActive ? 'outline' : 'primary'}
                        size="sm"
                        onClick={() => {
                          onOpenProject(proj.id);
                          setNewProjectName(proj.name);
                          onNavigate(ROUTES.BRIEF);
                        }}
                      >
                        <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
                        {isActive ? 'Continue Editing' : 'Open Project'}
                      </Button>

                      <div className="flex items-center gap-1.5">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setRenamingId(proj.id);
                            setRenameValue(proj.name);
                            setConfirmDeleteId(null);
                          }}
                          aria-label={`Rename ${proj.name}`}
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          Rename
                        </Button>
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => {
                            setConfirmDeleteId(proj.id);
                            setRenamingId(null);
                          }}
                          aria-label={`Delete ${proj.name}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Delete
                        </Button>
                      </div>
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
