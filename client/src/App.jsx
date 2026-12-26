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
import { analyzeRequest } from './services/api.js';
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
  const [recoveredNotice, setRecoveredNotice] = useState(() =>
    initialSession?.analysis
      ? `Recovered previous local session${
          initialSession.activeProjectName ? ` (${initialSession.activeProjectName})` : ''
        } from browser storage.`
      : ''
  );
  const abortControllerRef = useRef(null);
  const lastUndoAtRef = useRef(0);

  useEffect(() => {
    const handleHashChange = () => {
      setActiveRoute(routeFromHash(window.location.hash));
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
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
    if (!activeProjectId || !activeProjectName) return;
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
      const result = await analyzeRequest(trimmed, { signal: controller.signal });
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
    }
    return updated;
  };

  const handleDeleteProject = (projectId) => {
    const nextList = deleteProject(projectId);
    setProjects(nextList);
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
    ? `${activeProjectName} (Local)`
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
