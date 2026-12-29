import React, { useState } from 'react';
import { Settings, Server, Info, Activity, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import Card from '../../components/ui/Card.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Button from '../../components/ui/Button.jsx';
import { checkBackendHealth, getApiBaseUrl } from '../../services/api';
import { ROUTES } from '../../app/routes';
import { TeamWordmark } from '../../components/branding/BrandAssets.jsx';

export default function SettingsPage({
  preferences,
  onUpdatePreferences,
  onNavigate,
}) {
  const apiBase = getApiBaseUrl();
  const [healthState, setHealthState] = useState(null);
  const [checkingHealth, setCheckingHealth] = useState(false);

  const handleCheckHealth = async () => {
    setCheckingHealth(true);
    try {
      const result = await checkBackendHealth();
      setHealthState(result);
    } finally {
      setCheckingHealth(false);
    }
  };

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

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Button variant="outline" size="sm" onClick={handleCheckHealth} disabled={checkingHealth}>
            {checkingHealth ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                Checking…
              </>
            ) : (
              <>
                <Activity className="h-3.5 w-3.5 text-[#4F46E5]" aria-hidden="true" />
                Test Backend Connection
              </>
            )}
          </Button>
          {healthState && (
            <div
              role="status"
              className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium ${
                healthState.reachable
                  ? healthState.aiConfigured
                    ? 'border-green-200 bg-green-50 text-green-900'
                    : 'border-amber-200 bg-amber-50 text-amber-900'
                  : 'border-rose-200 bg-rose-50 text-rose-900'
              }`}
            >
              {healthState.reachable ? (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#16A34A]" aria-hidden="true" />
              ) : (
                <AlertCircle className="h-3.5 w-3.5 shrink-0 text-[#E11D48]" aria-hidden="true" />
              )}
              <span>
                {healthState.reachable
                  ? healthState.aiConfigured
                    ? `Connected · ${healthState.provider || 'AI'} (${healthState.model || 'ready'})`
                    : 'Backend reachable, but GEMINI_API_KEY is not set in server/.env yet.'
                  : healthState.error}
              </span>
            </div>
          )}
        </div>

        {healthState?.reachable && (
          <div className={`rounded-xl border p-4 ${healthState.persistenceReady ? 'border-green-200 bg-green-50/70' : 'border-amber-200 bg-amber-50/70'}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Server className={`h-4 w-4 ${healthState.persistenceReady ? 'text-green-700' : 'text-amber-700'}`} aria-hidden="true" />
                <p className="text-sm font-semibold text-[#111827]">PostgreSQL workspace persistence</p>
              </div>
              <Badge tone={healthState.persistenceReady ? 'confirmed' : 'unclear'}>
                {healthState.persistenceReady
                  ? 'Connected'
                  : healthState.persistenceConfigured ? 'Connection unavailable' : 'Not configured'}
              </Badge>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[#64748B]">
              {healthState.persistenceReady
                ? `Database connection verified${healthState.database?.serverVersion ? ` · PostgreSQL ${healthState.database.serverVersion}` : ''}. Project snapshots and supported workspace records can synchronize.`
                : healthState.persistenceConfigured
                  ? 'DATABASE_URL is present, but PostgreSQL is not ready. Check the database service, network/IP allowlist, SSL mode and credentials. Run npm run db:check and npm run db:migrate from the server folder, then restart the backend. AI analysis can remain available.'
                  : 'AI analysis is available, but shared project storage is disabled. Set DATABASE_URL in server/.env, run npm run db:check and npm run db:migrate from the server folder, then restart the backend.'}
            </p>
          </div>
        )}
      </Card>

      {/* About & Honest Data Handling */}
      <Card className="space-y-3">
        <div className="flex items-center gap-2.5 border-b border-slate-200 pb-3">
          <Info className="h-5 w-5 text-[#4F46E5]" aria-hidden="true" />
          <h2 className="text-base font-bold text-[#111827]">
            About BriefReady &amp; Data Handling
          </h2>
        </div>
        <div className="space-y-2">
          <p className="text-sm leading-relaxed text-[#64748B]">
            BriefReady 2.0 is an evidence-grounded requirement discovery platform developed by the team shown below for CodeWarriors India 2026.
          </p>
          <TeamWordmark className="h-14 w-auto max-w-[170px] rounded-lg border border-slate-100 bg-white object-contain" />
          <p className="text-sm leading-relaxed text-[#64748B]">
            Client requests submitted for analysis are sent to the configured <code className="text-xs">/api/analyze</code> backend, where API keys remain protected on the server. Projects are stored locally first. When PostgreSQL persistence is configured, supported project snapshots, version checkpoints and review drafts can also synchronize with the backend. Some decision notes and call drafts remain local to this browser.
          </p>
        </div>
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
