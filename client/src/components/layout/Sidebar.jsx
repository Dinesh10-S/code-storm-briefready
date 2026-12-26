import React from 'react';
import {
  LayoutDashboard,
  FolderKanban,
  Sparkles,
  ListChecks,
  ShieldCheck,
  MessageSquareQuote,
  GitBranch,
  Scale,
  Radar,
  FileText,
  History,
  ClipboardCheck,
  CheckSquare,
  Download,
  Settings,
  HelpCircle,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from 'lucide-react';
import { ROUTES, SIDEBAR_NAV_GROUPS } from '../../app/routes';

const ICON_MAP = {
  LayoutDashboard,
  FolderKanban,
  Sparkles,
  ListChecks,
  ShieldCheck,
  MessageSquareQuote,
  GitBranch,
  Scale,
  Radar,
  FileText,
  History,
  ClipboardCheck,
  CheckSquare,
  Download,
};

export default function Sidebar({
  activeRoute,
  onNavigate,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  hasAnalysis,
  counts,
  questionCount,
}) {
  const renderNavContent = (isMobile = false) => {
    const isCollapsed = !isMobile && collapsed;

    return (
      <div className="flex h-full flex-col border-r border-slate-200 bg-white">
        {/* Brand Header */}
        <div
          className={`flex items-center border-b border-slate-200 px-4 py-4 ${
            isCollapsed ? 'justify-center' : 'justify-between'
          }`}
        >
          <button
            type="button"
            onClick={() => {
              onNavigate(ROUTES.LANDING);
              if (isMobile) onCloseMobile();
            }}
            className="flex items-center gap-2.5 rounded-lg p-0.5 text-left focus:outline-none focus:ring-2 focus:ring-indigo-500"
            title="BriefReady Home"
          >
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#4F46E5] to-[#7C3AED] text-white shadow-xs"
              aria-hidden="true"
            >
              <svg
                viewBox="0 0 24 24"
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
                <path d="m9 15 2 2 4-4" />
              </svg>
            </div>
            {!isCollapsed && (
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-base font-bold tracking-tight text-[#111827]">
                    Brief<span className="text-[#4F46E5]">Ready</span>
                  </span>
                  <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-[#4F46E5]">
                    2.0
                  </span>
                </div>
                <p className="truncate text-[11px] font-medium text-[#64748B]">
                  Requirements Intelligence
                </p>
              </div>
            )}
          </button>

          {isMobile ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#111827] focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          ) : (
            !isCollapsed && (
              <button
                type="button"
                onClick={onToggleCollapse}
                aria-label="Collapse sidebar"
                title="Collapse sidebar"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-[#111827] focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
              </button>
            )
          )}
        </div>

        {isCollapsed && (
          <div className="flex justify-center border-b border-slate-100 py-2">
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Expand sidebar"
              title="Expand sidebar"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-[#111827] focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Grouped Workspace Navigation */}
        <nav
          className="flex-1 overflow-y-auto px-3 py-4 space-y-5"
          aria-label="Workspace navigation"
        >
          {SIDEBAR_NAV_GROUPS.map((group) => (
            <div key={group.id} className="space-y-1">
              {!isCollapsed && (
                <p className="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  {group.label}
                </p>
              )}
              {group.items.map((item) => {
                const Icon = ICON_MAP[item.icon] || FileText;
                const isActive = activeRoute === item.id;

                let badgeValue = null;
                if (hasAnalysis) {
                  if (item.id === ROUTES.REQUIREMENTS) badgeValue = counts.total;
                  if (item.id === ROUTES.QUESTIONS && questionCount > 0) badgeValue = questionCount;
                }

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onNavigate(item.id);
                      if (isMobile) onCloseMobile();
                    }}
                    title={isCollapsed ? item.label : undefined}
                    aria-current={isActive ? 'page' : undefined}
                    className={`group flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                      isActive
                        ? 'bg-indigo-50 font-semibold text-[#4F46E5]'
                        : 'text-slate-600 hover:bg-slate-100/80 hover:text-[#111827]'
                    } ${isCollapsed ? 'justify-center px-2' : ''}`}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isActive ? 'text-[#4F46E5]' : 'text-slate-400 group-hover:text-slate-700'
                      }`}
                      aria-hidden="true"
                    />
                    {!isCollapsed && (
                      <>
                        <span className="flex-1 truncate text-left">{item.label}</span>
                        {badgeValue !== null && (
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                              isActive
                                ? 'bg-indigo-100 text-[#4F46E5]'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {badgeValue}
                          </span>
                        )}
                      </>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Bottom Section: Settings, Help/About, Workspace Info */}
        <div className="space-y-1 border-t border-slate-200 px-3 py-3">
          <button
            type="button"
            onClick={() => {
              onNavigate(ROUTES.SETTINGS);
              if (isMobile) onCloseMobile();
            }}
            title={isCollapsed ? 'Settings' : undefined}
            aria-current={activeRoute === ROUTES.SETTINGS ? 'page' : undefined}
            className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
              activeRoute === ROUTES.SETTINGS
                ? 'bg-indigo-50 font-semibold text-[#4F46E5]'
                : 'text-slate-600 hover:bg-slate-100/80 hover:text-[#111827]'
            } ${isCollapsed ? 'justify-center px-2' : ''}`}
          >
            <Settings className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
            {!isCollapsed && <span>Settings</span>}
          </button>

          <button
            type="button"
            onClick={() => {
              onNavigate(ROUTES.LANDING);
              if (isMobile) onCloseMobile();
            }}
            title={isCollapsed ? 'Help / About BriefReady' : undefined}
            aria-current={activeRoute === ROUTES.LANDING ? 'page' : undefined}
            className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
              activeRoute === ROUTES.LANDING
                ? 'bg-indigo-50 font-semibold text-[#4F46E5]'
                : 'text-slate-600 hover:bg-slate-100/80 hover:text-[#111827]'
            } ${isCollapsed ? 'justify-center px-2' : ''}`}
          >
            <HelpCircle className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
            {!isCollapsed && <span>Help / About BriefReady</span>}
          </button>

          {!isCollapsed && (
            <div className="mt-2 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Workspace Mode
                </span>
                <span
                  className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                    hasAnalysis ? 'text-[#16A34A]' : 'text-[#64748B]'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      hasAnalysis ? 'bg-[#16A34A]' : 'bg-slate-400'
                    }`}
                  />
                  {hasAnalysis ? 'Session active' : 'Ready'}
                </span>
              </div>
              <p className="mt-0.5 text-[11px] text-[#64748B]">
                Local session · API: <code className="text-[10px]">/api/analyze</code>
              </p>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop Sticky Sidebar */}
      <aside
        className={`hidden transition-all duration-200 lg:sticky lg:top-0 lg:block lg:h-screen lg:shrink-0 ${
          collapsed ? 'lg:w-[72px]' : 'lg:w-64'
        }`}
      >
        {renderNavContent(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-72 max-w-[85vw] shadow-xl">
            {renderNavContent(true)}
          </aside>
        </div>
      )}
    </>
  );
}
