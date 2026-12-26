import React, { useState } from 'react';
import Sidebar from './Sidebar.jsx';
import Topbar from './Topbar.jsx';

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
  children,
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-[#F8FAFC] text-[#111827]">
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

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          activeRoute={activeRoute}
          onOpenMobileMenu={() => setMobileOpen(true)}
          onNavigate={onNavigate}
          projectLabel={projectLabel}
          hasAnalysis={hasAnalysis}
          searchQuery={searchQuery}
          onSearchChange={onSearchChange}
        />

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>

        <footer className="border-t border-slate-200 bg-white">
          <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-3.5 text-xs text-[#64748B] sm:flex-row sm:px-6 lg:px-8">
            <span>
              <strong className="font-semibold text-[#111827]">BriefReady 2.0</strong> · Evidence-Grounded Requirement Discovery
            </span>
            <span>CODE STORM · CodeWarriors India 2026</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
