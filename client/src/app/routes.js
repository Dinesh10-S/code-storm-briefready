export const ROUTES = {
  LANDING: 'landing',
  OVERVIEW: 'overview',
  PROJECTS: 'projects',
  NEW_ANALYSIS: 'new-analysis',
  REQUIREMENTS: 'requirements',
  EVIDENCE: 'evidence',
  QUESTIONS: 'questions',
  DEPENDENCIES: 'dependencies',
  DECISIONS: 'decisions',
  SCOPE_INTELLIGENCE: 'scope-intelligence',
  BRIEF: 'brief',
  VERSIONS: 'versions',
  REVIEW: 'review',
  DEVELOPER_READINESS: 'developer-readiness',
  EXPORT: 'export',
  SETTINGS: 'settings',
};

export const SIDEBAR_NAV_GROUPS = [
  {
    id: 'discover',
    label: 'Discover & Audit',
    items: [
      { id: ROUTES.OVERVIEW, label: 'Overview', icon: 'LayoutDashboard' },
      { id: ROUTES.PROJECTS, label: 'Projects', icon: 'FolderKanban' },
      { id: ROUTES.NEW_ANALYSIS, label: 'New Analysis', icon: 'Sparkles' },
      { id: ROUTES.REQUIREMENTS, label: 'Requirements', icon: 'ListChecks' },
      { id: ROUTES.EVIDENCE, label: 'Evidence Audit', icon: 'ShieldCheck' },
      { id: ROUTES.QUESTIONS, label: 'Questions', icon: 'MessageSquareQuote' },
    ],
  },
  {
    id: 'scope',
    label: 'Scope & Decisions',
    items: [
      { id: ROUTES.DEPENDENCIES, label: 'Dependencies & Impact', icon: 'GitBranch' },
      { id: ROUTES.DECISIONS, label: 'Decision Ledger', icon: 'Scale' },
      { id: ROUTES.SCOPE_INTELLIGENCE, label: 'Scope Intelligence', icon: 'Radar' },
    ],
  },
  {
    id: 'brief',
    label: 'Brief & Handoff',
    items: [
      { id: ROUTES.BRIEF, label: 'Project Brief', icon: 'FileText' },
      { id: ROUTES.VERSIONS, label: 'Version History', icon: 'History' },
      { id: ROUTES.REVIEW, label: 'Client Review', icon: 'ClipboardCheck' },
      { id: ROUTES.DEVELOPER_READINESS, label: 'Developer Readiness', icon: 'CheckSquare' },
      { id: ROUTES.EXPORT, label: 'Export', icon: 'Download' },
    ],
  },
];

export const SIDEBAR_NAV_ITEMS = SIDEBAR_NAV_GROUPS.flatMap((group) => group.items);

export const ROUTE_META = {
  [ROUTES.LANDING]: {
    title: 'Welcome to BriefReady',
    breadcrumb: 'Home',
    description: 'Evidence-grounded AI requirement discovery platform.',
  },
  [ROUTES.OVERVIEW]: {
    title: 'Workspace Overview',
    breadcrumb: 'Overview',
    description: 'Session metrics, status breakdown, and quick actions.',
  },
  [ROUTES.PROJECTS]: {
    title: 'Projects',
    breadcrumb: 'Projects',
    description: 'Active session workspace and saved project status.',
  },
  [ROUTES.NEW_ANALYSIS]: {
    title: 'New Analysis',
    breadcrumb: 'New Analysis',
    description: 'Submit a client request to extract requirements and evidence.',
  },
  [ROUTES.REQUIREMENTS]: {
    title: 'Requirements Management',
    breadcrumb: 'Requirements',
    description: 'Search, filter, sort, and inspect extracted requirements.',
  },
  [ROUTES.EVIDENCE]: {
    title: 'Evidence Audit',
    breadcrumb: 'Evidence Audit',
    description: 'Trace every requirement back to its original client quote.',
  },
  [ROUTES.QUESTIONS]: {
    title: 'Client Questions',
    breadcrumb: 'Questions',
    description: 'Review and refine clarification questions for the client.',
  },
  [ROUTES.DEPENDENCIES]: {
    title: 'Dependencies & Impact',
    breadcrumb: 'Dependencies & Impact',
    description: 'Requirement blockers, relationships, and delivery impact.',
  },
  [ROUTES.DECISIONS]: {
    title: 'Decision Ledger & Intent Trail',
    breadcrumb: 'Decision Ledger',
    description: 'Track client-clarified decisions, rationale, and session intent history.',
  },
  [ROUTES.SCOPE_INTELLIGENCE]: {
    title: 'Scope Intelligence',
    breadcrumb: 'Scope Intelligence',
    description: 'Scope Change Radar, Readiness Gate, and gap & risk prompts.',
  },
  [ROUTES.BRIEF]: {
    title: 'Project Brief Builder',
    breadcrumb: 'Project Brief',
    description: 'Edit scope summary, requirements, questions, and deliverables.',
  },
  [ROUTES.VERSIONS]: {
    title: 'Version History',
    breadcrumb: 'Version History',
    description: 'Track brief revisions and snapshot history.',
  },
  [ROUTES.REVIEW]: {
    title: 'Client Review',
    breadcrumb: 'Client Review',
    description: 'Client-facing brief summary and open decision checklist.',
  },
  [ROUTES.DEVELOPER_READINESS]: {
    title: 'Developer Readiness & Handoff',
    breadcrumb: 'Developer Readiness',
    description: 'Testability checks, acceptance criteria drafts, traceability, and handoff pack.',
  },
  [ROUTES.EXPORT]: {
    title: 'Export Brief',
    breadcrumb: 'Export',
    description: 'Copy formatted brief text or check document export availability.',
  },
  [ROUTES.SETTINGS]: {
    title: 'Settings & Workspace Info',
    breadcrumb: 'Settings',
    description: 'Interface preferences, API connection info, and BriefReady guide.',
  },
};

const VALID_ROUTE_IDS = new Set(Object.values(ROUTES));

export function routeFromHash(hash) {
  const cleaned = typeof hash === 'string' ? hash.replace(/^#\/?/, '').trim() : '';
  return VALID_ROUTE_IDS.has(cleaned) ? cleaned : ROUTES.LANDING;
}

export function hashFromRoute(routeId) {
  const valid = VALID_ROUTE_IDS.has(routeId) ? routeId : ROUTES.LANDING;
  return `#/${valid}`;
}
