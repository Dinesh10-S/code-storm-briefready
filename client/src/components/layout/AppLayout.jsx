import React, { useState } from 'react';
import { History, X } from 'lucide-react';
import Sidebar from './Sidebar.jsx';
import Topbar from './Topbar.jsx';
import WorkflowStepper from './WorkflowStepper.jsx';
import { TeamWordmark } from '../branding/BrandAssets.jsx';
import MotionEffects from './MotionEffects.jsx';

export default function AppLayout({
  activeRoute,
  onNavigate,
  sidebarCollapsed,
  onToggleSidebarCollapse,
  hasAnalysis,
  counts,
  questionCount,
  projectLabel,
  searchQuery,
  onSearchChange,
  completedStages,
  canUndo,
  onUndo,
  lastSavedAt,
  recoveredNotice,
  onDismissRecovery,
  children,
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="app-shell relative isolate flex min-h-screen bg-[#F8FAFC] text-[#111827]">
      <MotionEffects />
      <div className="ambient-bubbles" aria-hidden="true">
        <span className="ambient-bubble ambient-bubble-one" />
        <span className="ambient-bubble ambient-bubble-two" />
        <span className="ambient-bubble ambient-bubble-three" />
        <span className="ambient-bubble ambient-bubble-four" />
      </div>
      <a
        href="#main-workspace-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-[#4F46E5] focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-white focus:shadow-lg"
      >
        Skip to main content
      </a>

      <Sidebar
        activeRoute={activeRoute}
        onNavigate={onNavigate}
        collapsed={sidebarCollapsed}
        onToggleCollapse={onToggleSidebarCollapse}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        hasAnalysis={hasAnalysis}
        counts={counts}
        questionCount={questionCount}
      />

      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        <Topbar
          activeRoute={activeRoute}
          onOpenMobileMenu={() => setMobileOpen(true)}
          onNavigate={onNavigate}
          projectLabel={projectLabel}
          hasAnalysis={hasAnalysis}
          searchQuery={searchQuery}
          onSearchChange={onSearchChange}
          canUndo={canUndo}
          onUndo={onUndo}
          lastSavedAt={lastSavedAt}
        />

        <WorkflowStepper
          activeRoute={activeRoute}
          completedStages={completedStages}
          onNavigate={onNavigate}
        />

        <main
          id="main-workspace-content"
          className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-6 sm:px-6 lg:px-8"
        >
          {recoveredNotice && (
            <div
              role="status"
              aria-live="polite"
              className="flex items-center justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-50/80 px-4 py-2.5 text-xs text-[#111827]"
            >
              <div className="flex items-center gap-2">
                <History className="h-4 w-4 shrink-0 text-[#4F46E5]" aria-hidden="true" />
                <span>{recoveredNotice}</span>
              </div>
              <button
                type="button"
                onClick={onDismissRecovery}
                aria-label="Dismiss session recovery notice"
                className="rounded-lg p-1 text-slate-500 hover:bg-white hover:text-[#111827] focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          <div key={activeRoute} className="page-transition">
            {children}
          </div>
        </main>

        <footer className="border-t border-slate-200 bg-white">
          <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-3.5 text-xs text-[#64748B] sm:flex-row sm:px-6 lg:px-8">
            <span>
              <strong className="font-semibold text-[#111827]">BriefReady 2.0</strong> · Evidence-Grounded Requirement Discovery
            </span>
            <div className="flex items-center justify-center gap-3">
              <TeamWordmark className="h-12 w-auto max-w-[132px] object-contain" />
              <span>CodeWarriors India 2026</span>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
