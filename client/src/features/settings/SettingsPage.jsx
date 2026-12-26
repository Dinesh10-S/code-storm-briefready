import React from 'react';
import { Settings, Server, Info } from 'lucide-react';
import Card from '../../components/ui/Card.jsx';
import Badge from '../../components/ui/Badge.jsx';
import { getApiBaseUrl } from '../../services/api';
import { ROUTES } from '../../app/routes';

export default function SettingsPage({
  preferences,
  onUpdatePreferences,
  onNavigate,
}) {
  const apiBase = getApiBaseUrl();

  return (
    <div className="space-y-6">
      {/* Interface Preferences (persisted harmlessly in localStorage) */}
      <Card className="space-y-5">
        <div className="flex items-center gap-2.5 border-b border-slate-200 pb-3">
          <Settings className="h-5 w-5 text-[#4F46E5]" aria-hidden="true" />
          <div>
            <h2 className="text-base font-bold text-[#111827]">
              Interface Preferences
            </h2>
            <p className="text-xs text-[#64748B]">
              Stored locally in your browser via <code>localStorage</code>.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="pref-default-req-view"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#64748B]"
            >
              Default Requirements Layout
            </label>
            <select
              id="pref-default-req-view"
              value={preferences.defaultRequirementView}
              onChange={(e) =>
                onUpdatePreferences({ defaultRequirementView: e.target.value })
              }
              className="w-full rounded-xl border border-slate-300 bg-[#F8FAFC] px-3 py-2 text-sm text-[#111827] focus:border-[#4F46E5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-200"
            >
              <option value="table">Table View</option>
              <option value="board">Card View</option>
            </select>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-[#F8FAFC] px-4 py-3">
            <div>
              <p className="text-sm font-semibold text-[#111827]">Compact Sidebar</p>
              <p className="text-xs text-[#64748B]">Collapse desktop sidebar to icons</p>
            </div>
            <input
              type="checkbox"
              aria-label="Toggle compact sidebar"
              checked={Boolean(preferences.sidebarCollapsed)}
              onChange={(e) =>
                onUpdatePreferences({ sidebarCollapsed: e.target.checked })
              }
              className="h-4 w-4 cursor-pointer rounded border-slate-300 accent-[#4F46E5] focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>
      </Card>

      {/* API Connection Info */}
      <Card className="space-y-3">
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2.5">
            <Server className="h-5 w-5 text-[#7C3AED]" aria-hidden="true" />
            <h2 className="text-base font-bold text-[#111827]">
              Backend API Configuration
            </h2>
          </div>
          <Badge tone="indigo">Read-Only</Badge>
        </div>

        <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
              Configured Endpoint
            </p>
            <p className="mt-1 font-mono text-xs text-[#111827]">
              POST {apiBase || '(Vite dev proxy)'}/api/analyze
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
              Environment Variable
            </p>
            <p className="mt-1 font-mono text-xs text-[#111827]">
              VITE_API_BASE_URL={apiBase || 'unset (using relative /api)'}
            </p>
          </div>
        </div>
      </Card>

      {/* About & Honest Data Handling */}
      <Card className="space-y-3">
        <div className="flex items-center gap-2.5 border-b border-slate-200 pb-3">
          <Info className="h-5 w-5 text-[#4F46E5]" aria-hidden="true" />
          <h2 className="text-base font-bold text-[#111827]">
            About BriefReady &amp; Data Handling
          </h2>
        </div>
        <p className="text-sm leading-relaxed text-[#64748B]">
          BriefReady 2.0 is CODE STORM&apos;s evidence-grounded requirement discovery platform for CodeWarriors India 2026. Client requests submitted for analysis are sent directly to the configured <code className="text-xs">/api/analyze</code> backend. Edited brief text stays in your current browser session memory and is not persisted to a database or user account.
        </p>
        <div className="pt-1">
          <button
            type="button"
            onClick={() => onNavigate(ROUTES.LANDING)}
            className="text-xs font-semibold text-[#4F46E5] hover:underline focus:outline-none focus:underline"
          >
            View BriefReady Product Overview &amp; Workflow →
          </button>
        </div>
      </Card>
    </div>
  );
}
