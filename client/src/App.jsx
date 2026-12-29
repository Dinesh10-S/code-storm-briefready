import React, { useEffect, useMemo, useRef, useState } from 'react';
import AppLayout from './components/layout/AppLayout.jsx';
import RequestInput from './components/RequestInput.jsx';
import AnalysisResults from './components/AnalysisResults.jsx';
import ClientQuestions from './components/ClientQuestions.jsx';
import DeliverablesChecklist from './components/DeliverablesChecklist.jsx';
import BriefEditor from './components/BriefEditor.jsx';
import LandingPage from './features/landing/LandingPage.jsx';
import OverviewDashboard from './features/dashboard/OverviewDashboard.jsx';
import ProjectsPage from './features/projects/ProjectsPage.jsx';
import RequirementsPage from './features/requirements/RequirementsPage.jsx';
import EvidenceAuditPage from './features/evidence/EvidenceAuditPage.jsx';
import ClientQuestionsPage from './features/questions/ClientQuestionsPage.jsx';
import DependenciesImpactPage from './features/dependencies/DependenciesImpactPage.jsx';
import VersionHistoryPage from './features/version-history/VersionHistoryPage.jsx';
import ClientReviewPage from './features/client-review/ClientReviewPage.jsx';
import ExportPage from './features/export/ExportPage.jsx';
import SettingsPage from './features/settings/SettingsPage.jsx';
import DecisionLedgerPage from './features/decisions/DecisionLedgerPage.jsx';
import ScopeIntelligencePage from './features/scope-intelligence/ScopeIntelligencePage.jsx';
import DeveloperReadinessPage from './features/developer-readiness/DeveloperReadinessPage.jsx';
import { computeWorkflowProgress } from './utils/workflowHelpers.js';
import { analyzeRequest, checkBackendHealth } from './services/api.js';
import {
  listRemoteProjects,
  listRemoteVersions,
  createRemoteVersion,
} from './services/persistenceApi.js';
import { deleteRemoteProjectWithRetry, flushPendingRemoteDeletions, syncRemoteProject } from './services/persistenceSync.js';
import {
  DEFAULT_LOCAL_DRAFTS,
  cloneData,
  createStableId,
  deleteProject,
  getProjectById,
  listProjects,
  listVersions,
  loadActiveSession,
  migrateVersionsScope,
  mergeRemoteVersions,
  normalizeLocalDrafts,
  renameProject,
  saveActiveSession,
  saveProject,
  saveVersion,
} from './services/storageService.js';
import { ROUTES, hashFromRoute, routeFromHash } from './app/routes.js';

const PREFS_STORAGE_KEY = 'briefready.ui.preferences.v1';

const DEFAULT_PREFS = {
  sidebarCollapsed: false,
  defaultRequirementView: 'table',
};

function loadPreferences() {
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw);
    return {
      sidebarCollapsed: Boolean(parsed?.sidebarCollapsed),
      defaultRequirementView:
        parsed?.defaultRequirementView === 'board' ? 'board' : 'table',
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export default function App() {
  const initialSession = useMemo(() => loadActiveSession(), []);

  const [activeRoute, setActiveRoute] = useState(() =>
    typeof window !== 'undefined' ? routeFromHash(window.location.hash) : ROUTES.LANDING
  );
  const [preferences, setPreferences] = useState(loadPreferences);
  const [projects, setProjects] = useState(() => listProjects());
  const [activeProjectId, setActiveProjectId] = useState(
    initialSession?.activeProjectId || null
  );
  const [activeProjectName, setActiveProjectName] = useState(
    initialSession?.activeProjectName || ''
  );
  const [requestText, setRequestText] = useState(initialSession?.requestText || '');
  const [projectType, setProjectType] = useState(
    initialSession?.projectType || 'Website'
  );
  const [analysis, setAnalysis] = useState(initialSession?.analysis || null);
  const [localDrafts, setLocalDrafts] = useState(() =>
    normalizeLocalDrafts(initialSession?.localDrafts || DEFAULT_LOCAL_DRAFTS)
  );
  const [versions, setVersions] = useState(() =>
    listVersions(initialSession?.activeProjectId || 'current-session')
  );
  const [activeFilter, setActiveFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [validationError, setValidationError] = useState('');
  const [apiError, setApiError] = useState('');
  const [undoStack, setUndoStack] = useState([]);
  const [lastSavedAt, setLastSavedAt] = useState(initialSession?.updatedAt || null);
  const [persistenceStatus, setPersistenceStatus] = useState({
    state: 'checking',
    message: 'Checking PostgreSQL availability…',
  });
  const [recoveredNotice, setRecoveredNotice] = useState(() =>
    initialSession?.analysis
      ? `Recovered previous local session${
          initialSession.activeProjectName ? ` (${initialSession.activeProjectName})` : ''
        } from browser storage.`
      : ''
  );
  const abortControllerRef = useRef(null);
  const lastUndoAtRef = useRef(0);
  const persistenceReadyRef = useRef(false);

  useEffect(() => {
    const handleHashChange = () => {
      setActiveRoute(routeFromHash(window.location.hash));
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  // Reconcile the browser's local project cache with the shared PostgreSQL workspace.
  // Local edits remain available offline; remote snapshots are merged only when newer.
  useEffect(() => {
    let active = true;
    // Check database readiness before calling persistence endpoints. This avoids a burst
    // of predictable 503 responses while the app is intentionally running local-only.
    checkBackendHealth()
      .then((health) => {
        if (!active) return null;
        persistenceReadyRef.current = Boolean(health.reachable && health.persistenceReady);
        if (!health.reachable) {
          setPersistenceStatus({ state: 'offline', message: 'Backend unavailable. Browser recovery storage is active.' });
          return null;
        }
        if (!persistenceReadyRef.current) {
          setPersistenceStatus({ state: 'local-only', message: 'PostgreSQL is not ready. Projects remain in browser recovery storage.' });
          return null;
        }
        setPersistenceStatus({ state: 'syncing', message: 'PostgreSQL is ready. Synchronizing this browser workspace…' });
        return flushPendingRemoteDeletions()
          .then((pendingDeletions) => listRemoteProjects().then((result) => ({ result, pendingDeletions })));
      })
      .then(async (payload) => {
        if (!active || !payload) return;
        const { result: { projects: remoteProjects = [] }, pendingDeletions } = payload;
        if (!Array.isArray(remoteProjects)) throw new Error('Workspace API returned an invalid projects list.');
        const localProjects = listProjects();
        const remoteIds = new Set();
        const syncJobs = [];

        for (const remote of remoteProjects) {
          if (!remote?.id || !remote?.name || pendingDeletions.has(remote.id)) continue;
          remoteIds.add(remote.id);
          const local = localProjects.find((item) => item.id === remote.id);
          const localUpdated = local ? Date.parse(local.updatedAt || '') || 0 : 0;
          const remoteUpdated = Date.parse(remote.updatedAt || '') || 0;

          if (!local || remoteUpdated > localUpdated) {
            saveProject({
              id: remote.id,
              name: remote.name,
              projectType: remote.projectType || 'Website',
              requestText: remote.requestText || '',
              analysis: remote.analysis || null,
              localDrafts: remote.localDrafts || DEFAULT_LOCAL_DRAFTS,
            });
          } else {
            syncJobs.push(syncRemoteProject(local));
          }
          listRemoteVersions(remote.id)
            .then(({ versions: remoteVersions = [] }) => {
              const merged = mergeRemoteVersions(remote.id, remoteVersions);
              if (active && activeProjectId === remote.id) setVersions(merged);
            })
            .catch(() => {});
        }

        for (const local of localProjects) {
          if (!remoteIds.has(local.id)) syncJobs.push(syncRemoteProject(local));
        }

        const syncResults = await Promise.allSettled(syncJobs);
        if (!active) return;
        setProjects(listProjects());
        const failures = syncResults.filter((result) => result.status === 'rejected').length;
        setPersistenceStatus(failures
          ? { state: 'error', message: `${failures} project sync operation(s) failed. Browser recovery copies remain available; check the server logs.` }
          : { state: 'synced', message: 'PostgreSQL is connected. Project snapshots and supported review drafts are synchronized.' });
      })
      .catch((error) => {
        persistenceReadyRef.current = false;
        if (active) setPersistenceStatus({
          state: 'error',
          message: error?.message || 'PostgreSQL synchronization failed. Browser recovery storage remains active.',
        });
      });

    return () => { active = false; };
  }, []);

  // Persist current active working draft so browser refresh never loses edits
  useEffect(() => {
    const ok = saveActiveSession({
      activeProjectId,
      activeProjectName,
      projectType,
      requestText,
      analysis,
      localDrafts,
    });
    if (ok) {
      setLastSavedAt(new Date().toISOString());
    }
  }, [activeProjectId, activeProjectName, projectType, requestText, analysis, localDrafts]);

  // Keep currently open saved project synchronized with active edits (without touching separate saved versions)
  useEffect(() => {
    if (!activeProjectId || !activeProjectName || !persistenceReadyRef.current) return;
    try {
      const existing = getProjectById(activeProjectId);
      if (!existing) return;
      const updated = saveProject({
        id: activeProjectId,
        name: activeProjectName,
        projectType,
        requestText,
        analysis,
        localDrafts,
      });
      setProjects((prev) =>
        prev.map((p) => (p.id === updated.id ? updated : p))
      );
      const syncTimer = setTimeout(() => {
        setPersistenceStatus({ state: 'syncing', message: 'Saving the active project to PostgreSQL…' });
        syncRemoteProject(updated)
          .then(() => setPersistenceStatus({ state: 'synced', message: 'Active project synchronized to PostgreSQL.' }))
          .catch((error) => setPersistenceStatus({
            state: 'error',
            message: error?.message || 'Project sync failed. The browser recovery copy is still saved.',
          }));
      }, 500);
      return () => clearTimeout(syncTimer);
    } catch {
      // ignore storage errors cleanly
    }
  }, [activeProjectId, activeProjectName, projectType, requestText, analysis, localDrafts]);

  const navigate = (nextRoute) => {
    setActiveRoute(nextRoute);
    const nextHash = hashFromRoute(nextRoute);
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleUpdatePreferences = (patch) => {
    setPreferences((prev) => {
      const next = { ...prev, ...patch };
      try {
        window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors cleanly
      }
      return next;
    });
  };

  const handleRequestChange = (nextValue) => {
    setRequestText(nextValue);
    if (validationError && nextValue.trim()) {
      setValidationError('');
    }
    if (apiError) {
      setApiError('');
    }
  };

  const handleClearInput = () => {
    setRequestText('');
    setValidationError('');
    setApiError('');
  };

  const handleStartFreshSession = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setActiveProjectId(null);
    setActiveProjectName('');
    setRequestText('');
    setProjectType('Website');
    setAnalysis(null);
    setLocalDrafts(normalizeLocalDrafts(DEFAULT_LOCAL_DRAFTS));
    setVersions(listVersions('current-session'));
    setActiveFilter('ALL');
    setSearchQuery('');
    setValidationError('');
    setApiError('');
    setUndoStack([]);
  };

  const pushUndoSnapshot = (currentAnalysis, { throttleMs = 0 } = {}) => {
    if (!currentAnalysis) return;
    const now = Date.now();
    if (throttleMs > 0 && now - lastUndoAtRef.current < throttleMs) {
      return;
    }
    lastUndoAtRef.current = now;
    setUndoStack((prev) => [cloneData(currentAnalysis), ...prev].slice(0, 20));
  };

  const handleUndo = () => {
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const [latest, ...rest] = prev;
      setAnalysis(latest);
      return rest;
    });
  };

  // Wire Ctrl+Z / Cmd+Z keyboard shortcut when not typing inside a form field
  useEffect(() => {
    const onKeyDown = (event) => {
      if (!(event.ctrlKey || event.metaKey) || event.shiftKey || event.key.toLowerCase() !== 'z') {
        return;
      }
      const tag = event.target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || event.target?.isContentEditable) {
        return;
      }
      if (undoStack.length > 0) {
        event.preventDefault();
        handleUndo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [undoStack.length]);

  const handleCancelAnalyze = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsLoading(false);
  };

  const handleAnalyze = async () => {
    if (isLoading) return;
    const trimmed = requestText.trim();
    if (!trimmed) {
      setValidationError('Please paste or type a client project request before analyzing.');
      setApiError('');
      return;
    }

    setValidationError('');
    setApiError('');

    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setIsLoading(true);
    try {
      const result = await analyzeRequest(trimmed, {
        signal: controller.signal,
        projectType,
      });
      const freshDrafts = normalizeLocalDrafts(DEFAULT_LOCAL_DRAFTS);
      freshDrafts.baselineSnapshot = cloneData(result);
      freshDrafts.intentEvents = [
        {
          id: createStableId('ev'),
          kind: 'Analysis Completed',
          title: `Analyzed request (${result.requirements?.length || 0} requirements)`,
          detail: result.summary || '',
          timestamp: new Date().toISOString(),
        },
      ];
      setAnalysis(result);
      setLocalDrafts(freshDrafts);
      setUndoStack([]);
      setActiveFilter('ALL');
      setSearchQuery('');
    } catch (err) {
      // Preserve current analysis data when an API request fails
      if (err?.code !== 'ABORTED') {
        setApiError(
          err?.message || 'An unexpected error occurred while analyzing the request.'
        );
      }
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      setIsLoading(false);
    }
  };

  // Editing handlers — never modify status, evidence, or originalRequest
  const handleUpdateSummary = (nextSummary) => {
    setAnalysis((prev) => {
      if (!prev) return prev;
      pushUndoSnapshot(prev, { throttleMs: 800 });
      return { ...prev, summary: nextSummary };
    });
  };

  const handleUpdateRequirement = (id, patch) => {
    setAnalysis((prev) => {
      if (!prev) return prev;
      pushUndoSnapshot(prev, { throttleMs: 800 });
      return {
        ...prev,
        requirements: prev.requirements.map((req) => {
          if (req.id !== id) return req;
          return {
            ...req,
            title: patch.title !== undefined ? patch.title : req.title,
            reason: patch.reason !== undefined ? patch.reason : req.reason,
            status: req.status,
            evidence: req.evidence,
          };
        }),
      };
    });
  };

  const handleUpdateQuestion = (id, nextQuestionText) => {
    setAnalysis((prev) => {
      if (!prev) return prev;
      pushUndoSnapshot(prev, { throttleMs: 800 });
      return {
        ...prev,
        clientQuestions: prev.clientQuestions.map((q) =>
          q.id === id ? { ...q, question: nextQuestionText } : q
        ),
      };
    });
  };

  const handleToggleDeliverable = (id) => {
    setAnalysis((prev) => {
      if (!prev) return prev;
      pushUndoSnapshot(prev);
      return {
        ...prev,
        deliverables: prev.deliverables.map((d) =>
          d.id === id ? { ...d, done: !d.done } : d
        ),
      };
    });
  };

  const handleUpdateDeliverableTitle = (id, nextTitle) => {
    setAnalysis((prev) => {
      if (!prev) return prev;
      pushUndoSnapshot(prev, { throttleMs: 800 });
      return {
        ...prev,
        deliverables: prev.deliverables.map((d) =>
          d.id === id ? { ...d, title: nextTitle } : d
        ),
      };
    });
  };

  // Local Projects handlers
  const handleSaveProject = ({ id, name, forceNew = false }) => {
    const saved = saveProject({
      id: forceNew ? undefined : id,
      name,
      projectType,
      requestText,
      analysis,
      localDrafts,
    });

    if (!activeProjectId && !forceNew) {
      migrateVersionsScope('current-session', saved.id);
    }

    setProjects(listProjects());
    setActiveProjectId(saved.id);
    setActiveProjectName(saved.name);
    setVersions(listVersions(saved.id));
    return saved;
  };

  const handleOpenProject = (projectId) => {
    const found = getProjectById(projectId);
    if (!found) return;
    setActiveProjectId(found.id);
    setActiveProjectName(found.name);
    setProjectType(found.projectType);
    setRequestText(found.requestText);
    setAnalysis(cloneData(found.analysis));
    setLocalDrafts(normalizeLocalDrafts(found.localDrafts));
    setVersions(listVersions(found.id));
    if (persistenceReadyRef.current) {
      listRemoteVersions(found.id)
        .then(({ versions: remoteVersions = [] }) => {
          const merged = mergeRemoteVersions(found.id, remoteVersions);
          if (activeProjectId === found.id) setVersions(merged);
        })
        .catch(() => {});
    }
    setValidationError('');
    setApiError('');
    setUndoStack([]);
    setActiveFilter('ALL');
    setSearchQuery('');
  };

  const handleRenameProject = (projectId, nextName) => {
    const updated = renameProject(projectId, nextName);
    setProjects(listProjects());
    if (activeProjectId === projectId) {
      setActiveProjectName(updated.name);
    } else if (persistenceReadyRef.current) {
      setPersistenceStatus({ state: 'syncing', message: 'Saving the renamed project to PostgreSQL…' });
      syncRemoteProject(updated)
        .then(() => setPersistenceStatus({ state: 'synced', message: 'Renamed project synchronized to PostgreSQL.' }))
        .catch((error) => setPersistenceStatus({
          state: 'error',
          message: error?.message || 'Rename sync failed. The browser recovery copy is still saved.',
        }));
    }
    return updated;
  };

  const handleDeleteProject = (projectId) => {
    const nextList = deleteProject(projectId);
    setProjects(nextList);
    if (persistenceReadyRef.current) {
      deleteRemoteProjectWithRetry(projectId).catch(() => {
        // The helper records a local tombstone so startup can retry remote cleanup.
      });
    }
    if (activeProjectId === projectId) {
      setActiveProjectId(null);
      setActiveProjectName('');
      setVersions(listVersions('current-session'));
    }
  };

  // Local Dependencies & Impact draft handlers
  const handleAddDraftDependency = ({
    fromRequirementId,
    relationType,
    toRequirementId,
    note,
  }) => {
    const nextDep = {
      id: createStableId('dep'),
      fromRequirementId,
      relationType,
      toRequirementId,
      note: note || '',
      isLocalDraft: true,
      createdAt: new Date().toISOString(),
    };
    setLocalDrafts((prev) => ({
      ...prev,
      dependencies: [...(prev.dependencies || []), nextDep],
    }));
  };

  const handleRemoveDraftDependency = (depId) => {
    setLocalDrafts((prev) => ({
      ...prev,
      dependencies: (prev.dependencies || []).filter((d) => d.id !== depId),
    }));
  };

  const handleUpdateDraftImpactNote = (dimensionKey, text) => {
    setLocalDrafts((prev) => ({
      ...prev,
      impactNotes: {
        ...(prev.impactNotes || {}),
        [dimensionKey]: text,
      },
    }));
  };

  // Local Question Draft Notes
  const handleUpdateQuestionNote = (questionId, noteText) => {
    setLocalDrafts((prev) => ({
      ...prev,
      questionNotes: {
        ...(prev.questionNotes || {}),
        [questionId]: noteText,
      },
    }));
  };

  // Local Client Review Draft handlers
  const handleSetReviewDecision = (itemId, decision) => {
    setLocalDrafts((prev) => ({
      ...prev,
      reviewDecisions: {
        ...(prev.reviewDecisions || {}),
        [itemId]: decision,
      },
    }));
  };

  const handleSetReviewNote = (itemId, noteText) => {
    setLocalDrafts((prev) => ({
      ...prev,
      reviewNotes: {
        ...(prev.reviewNotes || {}),
        [itemId]: noteText,
      },
    }));
  };

  const handleSetOverallReviewNote = (text) => {
    setLocalDrafts((prev) => ({
      ...prev,
      overallReviewNote: text,
    }));
  };

  // Local AI Suggestion triage (ACCEPT | CLARIFY | REJECT) — never mutates AI CONFIRMED classifications
  const handleSetSuggestionDecision = (suggestionId, decision) => {
    setLocalDrafts((prev) => {
      const current = prev.suggestionDecisions?.[suggestionId] || '';
      const next = { ...(prev.suggestionDecisions || {}) };
      if (current === decision) {
        delete next[suggestionId];
      } else {
        next[suggestionId] = decision;
      }
      return {
        ...prev,
        suggestionDecisions: next,
      };
    });
  };

  // Local Version History handlers
  const versionScopeKey = activeProjectId || 'current-session';

  const handleSaveVersion = (label) => {
    const created = saveVersion(versionScopeKey, {
      label,
      analysis,
      projectType,
      localDrafts,
    });
    setVersions(listVersions(versionScopeKey));
    if (activeProjectId && persistenceReadyRef.current) {
      const currentProject = getProjectById(activeProjectId);
      if (currentProject) {
        setPersistenceStatus({ state: 'syncing', message: 'Saving the version checkpoint to PostgreSQL…' });
        syncRemoteProject(currentProject)
          .then(() => createRemoteVersion(activeProjectId, {
            id: created.id,
            label: created.label,
            snapshot: {
              analysisSnapshot: created.analysisSnapshot,
              projectType: created.projectType,
              localDraftsSnapshot: created.localDraftsSnapshot,
              requestText,
              projectName: activeProjectName,
            },
          }))
          .then(() => setPersistenceStatus({ state: 'synced', message: 'Version checkpoint synchronized to PostgreSQL.' }))
          .catch((error) => setPersistenceStatus({
            state: 'error',
            message: error?.message || 'Version checkpoint sync failed. The local version is still available in this browser.',
          }));
      }
    }
    return created;
  };

  const handleRestoreVersion = (versionId) => {
    const target = versions.find((v) => v.id === versionId);
    if (!target) return;
    setAnalysis(cloneData(target.analysisSnapshot));
    if (target.localDraftsSnapshot) {
      setLocalDrafts(normalizeLocalDrafts(target.localDraftsSnapshot));
    }
    if (target.projectType) {
      setProjectType(target.projectType);
    }
  };

  const handleInspectRequirementFromDep = (reqId) => {
    setSearchQuery(reqId);
    navigate(ROUTES.REQUIREMENTS);
  };

  // Phase 2–4 Local Draft Handlers (isolated inside localDrafts)
  const handleUpdateDecisionLedger = (reqId, patch) => {
    setLocalDrafts((prev) => {
      const existing = prev.decisionLedger?.[reqId] || {};
      return {
        ...prev,
        decisionLedger: {
          ...(prev.decisionLedger || {}),
          [reqId]: {
            ...existing,
            ...patch,
            updatedAt: new Date().toISOString(),
          },
        },
      };
    });
  };

  const handleToggleAcknowledgeRisk = (riskId) => {
    setLocalDrafts((prev) => ({
      ...prev,
      acknowledgedRisks: {
        ...(prev.acknowledgedRisks || {}),
        [riskId]: !prev.acknowledgedRisks?.[riskId],
      },
    }));
  };

  const handleAddAcceptanceCriterion = (reqId, criterion) => {
    setLocalDrafts((prev) => {
      const list = Array.isArray(prev.acceptanceDrafts?.[reqId])
        ? prev.acceptanceDrafts[reqId]
        : [];
      return {
        ...prev,
        acceptanceDrafts: {
          ...(prev.acceptanceDrafts || {}),
          [reqId]: [...list, criterion],
        },
      };
    });
  };

  const handleUpdateAcceptanceCriterion = (reqId, acId, text) => {
    setLocalDrafts((prev) => {
      const list = Array.isArray(prev.acceptanceDrafts?.[reqId])
        ? prev.acceptanceDrafts[reqId]
        : [];
      return {
        ...prev,
        acceptanceDrafts: {
          ...(prev.acceptanceDrafts || {}),
          [reqId]: list.map((ac) => (ac.id === acId ? { ...ac, text } : ac)),
        },
      };
    });
  };

  const handleRemoveAcceptanceCriterion = (reqId, acId) => {
    setLocalDrafts((prev) => {
      const list = Array.isArray(prev.acceptanceDrafts?.[reqId])
        ? prev.acceptanceDrafts[reqId]
        : [];
      return {
        ...prev,
        acceptanceDrafts: {
          ...(prev.acceptanceDrafts || {}),
          [reqId]: list.filter((ac) => ac.id !== acId),
        },
      };
    });
  };

  const handleAddTestCase = (reqId, title) => {
    const newCase = {
      id: createStableId('tc'),
      title,
      status: 'DRAFT',
    };
    setLocalDrafts((prev) => {
      const list = Array.isArray(prev.testCases?.[reqId]) ? prev.testCases[reqId] : [];
      return {
        ...prev,
        testCases: {
          ...(prev.testCases || {}),
          [reqId]: [...list, newCase],
        },
      };
    });
  };

  const handleToggleTestCaseStatus = (reqId, testId) => {
    setLocalDrafts((prev) => {
      const list = Array.isArray(prev.testCases?.[reqId]) ? prev.testCases[reqId] : [];
      return {
        ...prev,
        testCases: {
          ...(prev.testCases || {}),
          [reqId]: list.map((tc) =>
            tc.id === testId
              ? { ...tc, status: tc.status === 'READY' ? 'DRAFT' : 'READY' }
              : tc
          ),
        },
      };
    });
  };

  const handleRemoveTestCase = (reqId, testId) => {
    setLocalDrafts((prev) => {
      const list = Array.isArray(prev.testCases?.[reqId]) ? prev.testCases[reqId] : [];
      return {
        ...prev,
        testCases: {
          ...(prev.testCases || {}),
          [reqId]: list.filter((tc) => tc.id !== testId),
        },
      };
    });
  };

  const handleTrySampleInAnalyzer = (sampleText) => {
    setRequestText(sampleText);
    setProjectType('Website');
    setValidationError('');
    setApiError('');
    navigate(ROUTES.NEW_ANALYSIS);
  };

  const workflowProgress = useMemo(
    () =>
      computeWorkflowProgress({
        analysis,
        activeProjectId,
        versionsCount: versions.length,
        localDrafts,
      }),
    [analysis, activeProjectId, versions.length, localDrafts]
  );

  const counts = useMemo(() => {
    const reqs = Array.isArray(analysis?.requirements) ? analysis.requirements : [];
    return {
      total: reqs.length,
      confirmed: reqs.filter((r) => r.status === 'CONFIRMED').length,
      unclear: reqs.filter((r) => r.status === 'UNCLEAR').length,
      missing: reqs.filter((r) => r.status === 'MISSING').length,
    };
  }, [analysis]);

  const questionCount = Array.isArray(analysis?.clientQuestions)
    ? analysis.clientQuestions.length
    : 0;

  const projectLabel = activeProjectName
    ? `${activeProjectName} (${persistenceStatus.state === 'synced' ? 'PostgreSQL' : 'Local'})`
    : analysis
      ? `Unsaved Session (${projectType})`
      : 'No active analysis';

  const renderScreen = () => {
    switch (activeRoute) {
      case ROUTES.LANDING:
        return (
          <LandingPage
            hasAnalysis={Boolean(analysis)}
            onStartNewAnalysis={() => navigate(ROUTES.NEW_ANALYSIS)}
            onTrySampleInAnalyzer={handleTrySampleInAnalyzer}
            onOpenOverview={() => navigate(ROUTES.OVERVIEW)}
          />
        );

      case ROUTES.OVERVIEW:
        return (
          <OverviewDashboard
            analysis={analysis}
            projects={projects}
            activeProjectName={activeProjectName}
            projectType={projectType}
            counts={counts}
            nextBestAction={workflowProgress.nextBestAction}
            onOpenProject={handleOpenProject}
            onNavigate={navigate}
          />
        );

      case ROUTES.PROJECTS:
        return (
          <ProjectsPage
            projects={projects}
            activeProjectId={activeProjectId}
            activeProjectName={activeProjectName}
            analysis={analysis}
            projectType={projectType}
            counts={counts}
            persistenceStatus={persistenceStatus}
            onSaveProject={handleSaveProject}
            onOpenProject={handleOpenProject}
            onRenameProject={handleRenameProject}
            onDeleteProject={handleDeleteProject}
            onStartNewAnalysis={handleStartFreshSession}
            onNavigate={navigate}
          />
        );

      case ROUTES.NEW_ANALYSIS:
        return (
          <div className="space-y-8">
            <RequestInput
              value={requestText}
              onChange={handleRequestChange}
              projectType={projectType}
              onProjectTypeChange={setProjectType}
              onSubmit={handleAnalyze}
              onCancel={handleCancelAnalyze}
              onClear={handleClearInput}
              isLoading={isLoading}
              validationError={validationError}
              apiError={apiError}
              hasResults={Boolean(analysis)}
            />

            {isLoading && (
              <div
                aria-live="polite"
                aria-busy="true"
                className="space-y-4 rounded-2xl border border-indigo-200 bg-white p-6 shadow-xs"
              >
                <div className="flex items-center gap-3">
                  <div className="h-3 w-3 animate-pulse rounded-full bg-[#4F46E5]" />
                  <p className="text-sm font-semibold text-[#111827]">
                    Analyzing client request via backend API…
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {[0, 1, 2, 3].map((idx) => (
                    <div key={idx} className="h-24 animate-pulse rounded-xl bg-slate-100" />
                  ))}
                </div>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {[0, 1].map((idx) => (
                    <div key={idx} className="h-36 animate-pulse rounded-xl bg-slate-100" />
                  ))}
                </div>
              </div>
            )}

            {analysis && !isLoading && (
              <div className="space-y-8">
                <AnalysisResults
                  analysis={analysis}
                  onUpdateRequirement={handleUpdateRequirement}
                  suggestionDecisions={localDrafts?.suggestionDecisions || {}}
                  onSetSuggestionDecision={handleSetSuggestionDecision}
                  activeFilter={activeFilter}
                  onFilterChange={setActiveFilter}
                  onOpenEvidenceAudit={() => navigate(ROUTES.EVIDENCE)}
                  onOpenBriefBuilder={() => navigate(ROUTES.BRIEF)}
                />

                <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                  <ClientQuestions
                    questions={analysis.clientQuestions}
                    requirements={analysis.requirements}
                    onUpdateQuestion={handleUpdateQuestion}
                  />
                  <DeliverablesChecklist
                    deliverables={analysis.deliverables}
                    onToggleDeliverable={handleToggleDeliverable}
                    onUpdateDeliverableTitle={handleUpdateDeliverableTitle}
                  />
                </div>
              </div>
            )}
          </div>
        );

      case ROUTES.REQUIREMENTS:
        return (
          <RequirementsPage
            analysis={analysis}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            onUpdateRequirement={handleUpdateRequirement}
            onNavigate={navigate}
            defaultViewMode={preferences.defaultRequirementView}
          />
        );

      case ROUTES.EVIDENCE:
        return (
          <EvidenceAuditPage
            analysis={analysis}
            localDrafts={localDrafts}
            onNavigate={navigate}
          />
        );

      case ROUTES.QUESTIONS:
        return (
          <ClientQuestionsPage
            analysis={analysis}
            projectName={activeProjectName}
            localDrafts={localDrafts}
            onUpdateQuestion={handleUpdateQuestion}
            onUpdateQuestionNote={handleUpdateQuestionNote}
            onNavigate={navigate}
          />
        );

      case ROUTES.DEPENDENCIES:
        return (
          <DependenciesImpactPage
            analysis={analysis}
            localDrafts={localDrafts}
            onAddDraftDependency={handleAddDraftDependency}
            onRemoveDraftDependency={handleRemoveDraftDependency}
            onUpdateDraftImpactNote={handleUpdateDraftImpactNote}
            onInspectRequirement={handleInspectRequirementFromDep}
            onNavigate={navigate}
          />
        );

      case ROUTES.DECISIONS:
        return (
          <DecisionLedgerPage
            analysis={analysis}
            localDrafts={localDrafts}
            activeProjectName={activeProjectName}
            versions={versions}
            onUpdateDecisionLedger={handleUpdateDecisionLedger}
            onNavigate={navigate}
          />
        );

      case ROUTES.SCOPE_INTELLIGENCE:
        return (
          <ScopeIntelligencePage
            analysis={analysis}
            localDrafts={localDrafts}
            onToggleAcknowledgeRisk={handleToggleAcknowledgeRisk}
            onNavigate={navigate}
          />
        );

      case ROUTES.BRIEF:
        return (
          <BriefEditor
            analysis={analysis}
            projectName={activeProjectName}
            projectType={projectType}
            onUpdateSummary={handleUpdateSummary}
            onUpdateRequirement={handleUpdateRequirement}
            onUpdateQuestion={handleUpdateQuestion}
            onToggleDeliverable={handleToggleDeliverable}
            onUpdateDeliverableTitle={handleUpdateDeliverableTitle}
            onStartNewAnalysis={() => navigate(ROUTES.NEW_ANALYSIS)}
          />
        );

      case ROUTES.VERSIONS:
        return (
          <VersionHistoryPage
            analysis={analysis}
            versions={versions}
            activeProjectName={activeProjectName}
            onSaveVersion={handleSaveVersion}
            onRestoreVersion={handleRestoreVersion}
            onNavigate={navigate}
          />
        );

      case ROUTES.REVIEW:
        return (
          <ClientReviewPage
            analysis={analysis}
            projectName={activeProjectName}
            projectType={projectType}
            localDrafts={localDrafts}
            onSetReviewDecision={handleSetReviewDecision}
            onSetReviewNote={handleSetReviewNote}
            onSetOverallReviewNote={handleSetOverallReviewNote}
            onNavigate={navigate}
          />
        );

      case ROUTES.DEVELOPER_READINESS:
        return (
          <DeveloperReadinessPage
            analysis={analysis}
            projectName={activeProjectName}
            projectType={projectType}
            localDrafts={localDrafts}
            onAddAcceptanceCriterion={handleAddAcceptanceCriterion}
            onUpdateAcceptanceCriterion={handleUpdateAcceptanceCriterion}
            onRemoveAcceptanceCriterion={handleRemoveAcceptanceCriterion}
            onAddTestCase={handleAddTestCase}
            onToggleTestCaseStatus={handleToggleTestCaseStatus}
            onRemoveTestCase={handleRemoveTestCase}
            onNavigate={navigate}
          />
        );

      case ROUTES.EXPORT:
        return (
          <ExportPage
            analysis={analysis}
            projectName={activeProjectName}
            projectType={projectType}
            localDrafts={localDrafts}
            onNavigate={navigate}
          />
        );

      case ROUTES.SETTINGS:
        return (
          <SettingsPage
            preferences={preferences}
            onUpdatePreferences={handleUpdatePreferences}
            onNavigate={navigate}
          />
        );

      default:
        return (
          <LandingPage
            hasAnalysis={Boolean(analysis)}
            onStartNewAnalysis={() => navigate(ROUTES.NEW_ANALYSIS)}
            onTrySampleInAnalyzer={handleTrySampleInAnalyzer}
            onOpenOverview={() => navigate(ROUTES.OVERVIEW)}
          />
        );
    }
  };

  return (
    <AppLayout
      activeRoute={activeRoute}
      onNavigate={navigate}
      sidebarCollapsed={preferences.sidebarCollapsed}
      onToggleSidebarCollapse={() =>
        handleUpdatePreferences({ sidebarCollapsed: !preferences.sidebarCollapsed })
      }
      hasAnalysis={Boolean(analysis)}
      counts={counts}
      questionCount={questionCount}
      projectLabel={projectLabel}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      completedStages={workflowProgress.completedStages}
      canUndo={undoStack.length > 0}
      onUndo={handleUndo}
      lastSavedAt={lastSavedAt}
      recoveredNotice={recoveredNotice}
      onDismissRecovery={() => setRecoveredNotice('')}
    >
      {renderScreen()}
    </AppLayout>
  );
}
