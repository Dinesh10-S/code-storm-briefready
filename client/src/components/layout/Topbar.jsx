import React from 'react';
import {
  Menu,
  Search,
  Sparkles,
  ChevronRight,
  FileText,
  Undo2,
  CheckCircle2,
} from 'lucide-react';
import { ROUTE_META, ROUTES } from '../../app/routes';
import Button from '../ui/Button.jsx';

export default function Topbar({
  activeRoute,
  onOpenMobileMenu,
  onNavigate,
  projectLabel,
  hasAnalysis,
  searchQuery,
  onSearchChange,
  canUndo,
  onUndo,
  lastSavedAt,
}) {
  const meta = ROUTE_META[activeRoute] || ROUTE_META[ROUTES.OVERVIEW];

  const handleSearchSubmit = (event) => {
    event.preventDefault();
    if (hasAnalysis) {
      onNavigate(ROUTES.REQUIREMENTS);
    }
  };

  const formattedSavedTime = lastSavedAt
    ? new Date(lastSavedAt).toLocaleTimeString(undefined, {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : null;

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 lg:hidden"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs text-[#64748B]">
              <button
                type="button"
                onClick={() => onNavigate(ROUTES.LANDING)}
                className="font-medium hover:text-[#4F46E5] focus:outline-none focus:underline"
              >
                BriefReady
              </button>
              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
              <span className="truncate font-medium text-[#111827]">{meta.breadcrumb}</span>
              {projectLabel && (
                <>
                  <ChevronRight className="hidden h-3.5 w-3.5 shrink-0 text-slate-400 sm:inline" aria-hidden="true" />
                  <span className="hidden max-w-[200px] truncate rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700 sm:inline-block">
                    {projectLabel}
                  </span>
                </>
              )}
            </div>
            <h1 className="truncate text-base font-bold tracking-tight text-[#111827] sm:text-lg">
              {meta.title}
            </h1>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {/* Local Autosave Indicator */}
          {formattedSavedTime && (
            <span
              className="hidden items-center gap-1 rounded-full border border-green-200 bg-green-50/70 px-2.5 py-1 text-[11px] font-medium tabular-nums text-[#16A34A] xl:inline-flex"
              title="Working session automatically saved locally in browser storage"
            >
              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
              Autosaved {formattedSavedTime}
            </span>
          )}

          {/* Undo Recent Edit */}
          {canUndo && (
            <Button
              variant="outline"
              size="sm"
              onClick={onUndo}
              title="Undo last edit (Ctrl+Z)"
              aria-label="Undo last edit"
            >
              <Undo2 className="h-3.5 w-3.5 text-[#4F46E5]" aria-hidden="true" />
              <span className="hidden sm:inline">Undo</span>
            </Button>
          )}

          {hasAnalysis && (
            <form onSubmit={handleSearchSubmit} className="relative hidden md:block">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  onSearchChange(e.target.value);
                  if (activeRoute !== ROUTES.REQUIREMENTS && e.target.value.trim()) {
                    onNavigate(ROUTES.REQUIREMENTS);
                  }
                }}
                placeholder="Search requirements…"
                aria-label="Quick search requirements"
                className="w-44 rounded-xl border border-slate-200 bg-[#F8FAFC] py-1.5 pl-9 pr-3 text-xs text-[#111827] placeholder:text-slate-400 focus:border-[#4F46E5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-200 lg:w-52"
              />
            </form>
          )}

          {hasAnalysis && activeRoute !== ROUTES.BRIEF && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => onNavigate(ROUTES.BRIEF)}
              className="hidden md:inline-flex"
            >
              <FileText className="h-3.5 w-3.5 text-[#4F46E5]" aria-hidden="true" />
              Project Brief
            </Button>
          )}

          <Button
            variant="primary"
            size="sm"
            onClick={() => onNavigate(ROUTES.NEW_ANALYSIS)}
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">New Analysis</span>
            <span className="sm:hidden">Analyze</span>
          </Button>
        </div>
      </div>
    </header>
  );
}
