import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeRequest,
  checkBackendHealth,
  validateAnalysisResponse,
  getApiBaseUrl,
  ApiError,
  MAX_REQUEST_TEXT_CHARS,
} from './api.js';
import { formatBriefForCopy, copyTextToClipboard } from '../utils/briefFormatter.js';
import {
  splitTextByEvidence,
  filterAndSortRequirements,
} from '../utils/evidenceHelpers.js';
import { ROUTES, routeFromHash, hashFromRoute } from '../app/routes.js';

function mockJsonResponse(body, { status = 200, statusText = 'OK' } = {}) {
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText,
    async text() {
      return typeof body === 'string' ? body : JSON.stringify(body);
    },
  };
}

test('getApiBaseUrl strips trailing slashes and whitespace', () => {
  assert.equal(getApiBaseUrl('http://localhost:5000///'), 'http://localhost:5000');
  assert.equal(getApiBaseUrl('  https://api.example.com/  '), 'https://api.example.com');
  assert.equal(getApiBaseUrl(''), '');
});

test('1. Bakery website request parses full structured response', async () => {
  const payload = {
    originalRequest:
      'We run a local bakery called Sweet Crust and need a modern website before Diwali with cake browsing, pickup orders, and maybe online payments.',
    summary: 'Website for Sweet Crust bakery with catalog, pickup ordering, and optional payment flow.',
    requirements: [
      {
        id: 'R1',
        title: 'Product catalog for cakes and pastries',
        status: 'CONFIRMED',
        evidence: 'browse cakes and pastries',
        reason: 'Explicitly requested browsing capability for bakery items.',
      },
      {
        id: 'R2',
        title: 'Online payment integration',
        status: 'UNCLEAR',
        evidence: 'maybe online payments',
        reason: 'Client has not decided whether payments are required for launch.',
      },
      {
        id: 'R3',
        title: 'Hosting domain and SSL setup',
        status: 'MISSING',
        evidence: '',
        reason: 'No mention of domain ownership or hosting preferences.',
      },
    ],
    clientQuestions: [
      {
        id: 'Q1',
        question: 'Should online payments be included in phase 1 or deferred after launch?',
        relatedRequirementIds: ['R2'],
      },
    ],
    deliverables: [
      { id: 'D1', title: 'Responsive bakery storefront UI', done: false },
      { id: 'D2', title: 'Pickup order request flow', done: false },
    ],
  };

  let capturedUrl = '';
  let capturedInit = null;
  const result = await analyzeRequest(payload.originalRequest, {
    baseUrl: 'http://localhost:5000/',
    fetchImpl: async (url, init) => {
      capturedUrl = url;
      capturedInit = init;
      return mockJsonResponse(payload);
    },
  });

  assert.equal(capturedUrl, 'http://localhost:5000/api/analyze');
  assert.equal(capturedInit.method, 'POST');
  assert.deepEqual(JSON.parse(capturedInit.body), { requestText: payload.originalRequest });
  assert.equal(result.requirements.length, 3);
  assert.equal(result.requirements[0].status, 'CONFIRMED');
  assert.equal(result.requirements[1].status, 'UNCLEAR');
  assert.equal(result.requirements[2].status, 'MISSING');
  assert.equal(result.clientQuestions[0].relatedRequirementIds[0], 'R2');
  assert.equal(result.deliverables.length, 2);
});

test('2. Highly vague business application request preserves UNCLEAR and MISSING classifications', async () => {
  const requestText = 'I need an app for my growing business. Fast and modern.';
  const payload = {
    originalRequest: requestText,
    summary: 'Highly underspecified business application request needing discovery.',
    requirements: [
      {
        id: 'R1',
        title: 'Core application workflows',
        status: 'UNCLEAR',
        evidence: 'an app for my growing business',
        reason: 'No concrete features or target users are specified.',
      },
      {
        id: 'R2',
        title: 'Platform target (web, iOS, Android)',
        status: 'MISSING',
        evidence: '',
        reason: 'Platform choice is omitted.',
      },
    ],
    clientQuestions: [
      { id: 'Q1', question: 'What core problem should the app solve first?', relatedRequirementIds: ['R1'] },
      { id: 'Q2', question: 'Do you need web, mobile, or both?', relatedRequirementIds: ['R2'] },
    ],
    deliverables: [{ id: 'D1', title: 'Discovery scope document', done: false }],
  };

  const result = await analyzeRequest(requestText, {
    baseUrl: 'http://localhost:5000',
    fetchImpl: async () => mockJsonResponse(payload),
  });

  assert.equal(result.requirements.filter((r) => r.status === 'CONFIRMED').length, 0);
  assert.equal(result.requirements.filter((r) => r.status === 'UNCLEAR').length, 1);
  assert.equal(result.requirements.filter((r) => r.status === 'MISSING').length, 1);
});

test('3. Clearly specified portfolio website request parses all CONFIRMED requirements', async () => {
  const requestText = 'Build a responsive portfolio with Home, Work (6 case studies), About, and Contact form.';
  const payload = {
    originalRequest: requestText,
    summary: 'Well-defined personal portfolio site.',
    requirements: [
      {
        id: 'R1',
        title: 'Four core pages',
        status: 'CONFIRMED',
        evidence: 'Home, Work (6 case studies), About, and Contact form',
        reason: 'Navigation and page scope are clearly defined.',
      },
    ],
    clientQuestions: [],
    deliverables: [{ id: 'D1', title: 'Portfolio site build', done: false }],
  };

  const result = await analyzeRequest(requestText, {
    baseUrl: '',
    fetchImpl: async () => mockJsonResponse(payload),
  });

  assert.equal(result.requirements.every((r) => r.status === 'CONFIRMED'), true);
  assert.deepEqual(result.clientQuestions, []);
});

test('4. Empty input throws VALIDATION_ERROR without calling fetch', async () => {
  let called = false;
  await assert.rejects(
    () =>
      analyzeRequest('   \n\t  ', {
        fetchImpl: async () => {
          called = true;
          return mockJsonResponse({});
        },
      }),
    (err) => err instanceof ApiError && err.code === 'VALIDATION_ERROR'
  );
  assert.equal(called, false);
});

test('5. Backend connection failure throws NETWORK_ERROR', async () => {
  await assert.rejects(
    () =>
      analyzeRequest('Build a website', {
        baseUrl: 'http://localhost:5000',
        fetchImpl: async () => {
          throw new TypeError('Failed to fetch');
        },
      }),
    (err) => err instanceof ApiError && err.code === 'NETWORK_ERROR'
  );
});

test('5b. HTTP 500 error surfaces backend error message', async () => {
  await assert.rejects(
    () =>
      analyzeRequest('Build a website', {
        baseUrl: 'http://localhost:5000',
        fetchImpl: async () =>
          mockJsonResponse({ error: 'Upstream AI provider unavailable' }, { status: 500 }),
      }),
    (err) =>
      err instanceof ApiError &&
      err.code === 'HTTP_ERROR' &&
      err.status === 500 &&
      err.message.includes('Upstream AI provider unavailable')
  );
});

test('5c. HTTP 422 quality-gate failure returns safe validation details', async () => {
  await assert.rejects(
    () =>
      analyzeRequest('Build a website', {
        fetchImpl: async () =>
          mockJsonResponse(
            {
              error: 'The analysis failed the final validation quality gate.',
              code: 'VALIDATION_QUALITY_GATE_FAILED',
              details: ['Evidence not found in original request.', 'Deliverable links to an unknown requirement.'],
            },
            { status: 422 }
          ),
      }),
    (err) =>
      err instanceof ApiError &&
      err.code === 'VALIDATION_QUALITY_GATE_FAILED' &&
      err.status === 422 &&
      err.details.length === 2 &&
      err.message.includes('Evidence not found')
  );
});

test('6. Invalid JSON response throws INVALID_JSON', async () => {
  await assert.rejects(
    () =>
      analyzeRequest('Build a website', {
        fetchImpl: async () => mockJsonResponse('<html>502 Bad Gateway</html>', { status: 200 }),
      }),
    (err) => err instanceof ApiError && err.code === 'INVALID_JSON'
  );
});

test('6b. Unexpected backend schema and invalid status throw INVALID_RESPONSE', () => {
  assert.throws(
    () => validateAnalysisResponse({ unexpected: true }),
    (err) => err instanceof ApiError && err.code === 'INVALID_RESPONSE'
  );

  assert.throws(
    () =>
      validateAnalysisResponse({
        originalRequest: 'test',
        summary: 'test',
        requirements: [{ id: 'R1', title: 'X', status: 'UNKNOWN', evidence: '', reason: '' }],
      }),
    (err) => err instanceof ApiError && err.code === 'INVALID_RESPONSE'
  );
});

test('7. Empty requirement, question, and deliverable arrays succeed cleanly', async () => {
  const result = await analyzeRequest('Hello', {
    fetchImpl: async () =>
      mockJsonResponse({
        originalRequest: 'Hello',
        summary: 'Insufficient detail.',
        requirements: [],
        clientQuestions: [],
        deliverables: [],
      }),
  });

  assert.deepEqual(result.requirements, []);
  assert.deepEqual(result.clientQuestions, []);
  assert.deepEqual(result.deliverables, []);

  const formatted = formatBriefForCopy(result);
  assert.match(formatted, /Confirmed Requirements \(0\)/);
  assert.match(formatted, /Unclear Requirements \(0\)/);
  assert.match(formatted, /Missing Requirements \(0\)/);
  assert.match(formatted, /Client Clarification Questions \(0\)/);
  assert.match(formatted, /Deliverables Checklist \(0 completed, 0 pending — 0%\)/);
});

test('8 & 9. formatBriefForCopy preserves edited fields, original evidence, and checklist states', () => {
  const editedBrief = {
    originalRequest: 'Raw original request quote stays intact.',
    summary: 'Edited project summary for kickoff.',
    requirements: [
      {
        id: 'R1',
        title: 'Edited Confirmed Title',
        status: 'CONFIRMED',
        evidence: 'exact original quote',
        reason: 'Edited explanation.',
      },
      {
        id: 'R2',
        title: 'Unclear Item',
        status: 'UNCLEAR',
        evidence: 'maybe later',
        reason: 'Needs confirmation.',
      },
      {
        id: 'R3',
        title: 'Missing Item',
        status: 'MISSING',
        evidence: '',
        reason: 'Not mentioned.',
      },
    ],
    clientQuestions: [
      {
        id: 'Q1',
        question: 'Edited question for client?',
        relatedRequirementIds: ['R2'],
      },
    ],
    deliverables: [
      { id: 'D1', title: 'Edited Deliverable One', done: true },
      { id: 'D2', title: 'Deliverable Two', done: false },
      { id: 'D3', title: 'Deliverable Three', done: false },
    ],
  };

  const text = formatBriefForCopy(editedBrief);

  assert.match(text, /# PROJECT BRIEF — BriefReady/);
  assert.match(text, /Edited project summary for kickoff\./);
  assert.match(text, /Raw original request quote stays intact\./);
  assert.match(text, /\[R1\] Edited Confirmed Title/);
  assert.match(text, /Original Evidence: "exact original quote"/);
  assert.match(text, /Explanation: Edited explanation\./);
  assert.match(text, /\[Q1\] Edited question for client\? \(Related: R2\)/);
  assert.match(text, /\[x\] \[D1\] Edited Deliverable One — Completed/);
  assert.match(text, /\[ \] \[D2\] Deliverable Two — Pending/);
  assert.match(text, /\[ \] \[D3\] Deliverable Three — Pending/);
  assert.match(text, /1 completed, 2 pending — 33%/);
});

test('10. copyTextToClipboard writes via navigator.clipboard, falls back on reject, and throws cleanly when unavailable', async () => {
  let written = '';
  const ok = await copyTextToClipboard('Brief content', {
    clipboard: {
      async writeText(val) {
        written = val;
      },
    },
    doc: null,
  });
  assert.equal(ok, true);
  assert.equal(written, 'Brief content');

  let execCopied = false;
  const fallbackOk = await copyTextToClipboard('Fallback content', {
    clipboard: {
      async writeText() {
        throw new Error('Permission denied');
      },
    },
    doc: {
      createElement() {
        return {
          value: '',
          style: {},
          setAttribute() {},
          focus() {},
          select() {},
        };
      },
      body: {
        appendChild() {},
        removeChild() {},
      },
      execCommand(cmd) {
        execCopied = cmd === 'copy';
        return true;
      },
    },
  });
  assert.equal(fallbackOk, true);
  assert.equal(execCopied, true);

  await assert.rejects(
    () =>
      copyTextToClipboard('Fail content', {
        clipboard: {
          async writeText() {
            throw new Error('Clipboard blocked');
          },
        },
        doc: null,
      }),
    /Clipboard copy failed \(Clipboard blocked\)/
  );
});

test('11. splitTextByEvidence highlights matching quotes case-insensitively without modifying text', () => {
  const source = 'We need a Bakery Site where customers Browse Cakes and Pastries.';
  const segments = splitTextByEvidence(source, 'browse cakes and pastries');
  assert.equal(segments.length, 3);
  assert.deepEqual(segments[1], { text: 'Browse Cakes and Pastries', match: true });

  const noMatch = splitTextByEvidence(source, 'nonexistent quote');
  assert.deepEqual(noMatch, [{ text: source, match: false }]);

  const emptyNeedle = splitTextByEvidence(source, '');
  assert.deepEqual(emptyNeedle, [{ text: source, match: false }]);
});

test('12. filterAndSortRequirements filters by search/status and sorts by ID or title', () => {
  const reqs = [
    { id: 'R10', title: 'Zebra hosting', status: 'MISSING', evidence: '', reason: 'No host' },
    { id: 'R2', title: 'Alpha catalog', status: 'CONFIRMED', evidence: 'cakes', reason: 'Explicit' },
    { id: 'R1', title: 'Beta payments', status: 'UNCLEAR', evidence: 'maybe', reason: 'Tentative' },
  ];

  const byId = filterAndSortRequirements(reqs, { sortBy: 'id' });
  assert.deepEqual(
    byId.map((r) => r.id),
    ['R1', 'R2', 'R10']
  );

  const byTitle = filterAndSortRequirements(reqs, { sortBy: 'title' });
  assert.deepEqual(
    byTitle.map((r) => r.id),
    ['R2', 'R1', 'R10']
  );

  const searchCakes = filterAndSortRequirements(reqs, { searchQuery: 'cakes' });
  assert.deepEqual(
    searchCakes.map((r) => r.id),
    ['R2']
  );

  const onlyMissing = filterAndSortRequirements(reqs, { statusFilter: 'MISSING' });
  assert.deepEqual(
    onlyMissing.map((r) => r.id),
    ['R10']
  );
});

test('13. validateAnalysisResponse passes optional priority/dependencies only when supplied', () => {
  const withoutOptional = validateAnalysisResponse({
    originalRequest: 'Need a site',
    summary: 'Summary',
    requirements: [
      { id: 'R1', title: 'Site', status: 'CONFIRMED', evidence: 'Need a site', reason: 'Clear' },
    ],
  });
  assert.equal('priority' in withoutOptional.requirements[0], false);
  assert.equal('assumptions' in withoutOptional, false);

  const withOptional = validateAnalysisResponse({
    originalRequest: 'Need a site',
    summary: 'Summary',
    requirements: [
      {
        id: 'R1',
        title: 'Auth',
        status: 'UNCLEAR',
        evidence: 'login',
        reason: 'Role unclear',
        priority: 'blocker',
        dependencies: ['R2'],
      },
    ],
    assumptions: ['Email login assumed'],
  });
  assert.equal(withOptional.requirements[0].priority, 'BLOCKER');
  assert.deepEqual(withOptional.requirements[0].dependencies, ['R2']);
  assert.deepEqual(withOptional.assumptions, ['Email login assumed']);
});

test('14. routeFromHash and hashFromRoute handle valid and fallback routes cleanly', () => {
  assert.equal(routeFromHash('#/evidence'), ROUTES.EVIDENCE);
  assert.equal(routeFromHash('#/unknown-route'), ROUTES.LANDING);
  assert.equal(routeFromHash(''), ROUTES.LANDING);
  assert.equal(hashFromRoute(ROUTES.BRIEF), '#/brief');
});

test('15. Additive v2 intelligence fields pass through validateAnalysisResponse and formatBriefForCopy', () => {
  const validated = validateAnalysisResponse({
    originalRequest: 'Public site with login on all pages.',
    summary: 'Conflict detected.',
    requirements: [
      {
        id: 'R1',
        title: 'Mandatory login',
        status: 'UNCLEAR',
        evidence: 'login on all pages',
        reason: 'Conflicts with public site.',
        confidence: 'high',
        category: 'Authentication',
        verification: { status: 'VERIFIED', matchType: 'EXACT_SUBSTRING', note: 'Verified.' },
      },
      {
        id: 'R2',
        title: 'Payment method decision',
        status: 'MISSING',
        evidence: '',
        reason: 'Unspecified.',
        missingType: 'essential',
        whyItMatters: 'Determines checkout scope.',
      },
    ],
    suggestedRequirements: [
      {
        id: 'S1',
        title: 'Online payment gateway',
        rationale: 'Helpful if online payments are desired.',
        category: 'Payments',
        source: 'AI_SUGGESTION',
      },
    ],
    contradictions: [
      {
        id: 'C1',
        title: 'Public vs gated',
        description: 'Cannot be both fully public and login-gated.',
        conflictingStatements: ['Public site', 'login on all pages'],
        clarificationQuestion: 'Which pages should remain public?',
        severity: 'HIGH',
      },
    ],
    doNotAssume: ['Do not assume SSO is required.'],
    developerRisks: [
      { id: 'RK1', title: 'Auth rework', detail: 'Access model conflict.', severity: 'HIGH' },
    ],
    meta: { schemaVersion: '2.0', provider: 'gemini', model: 'gemini-3.5-flash-lite' },
  });

  assert.equal(validated.requirements[0].confidence, 'HIGH');
  assert.equal(validated.requirements[0].category, 'Authentication');
  assert.equal(validated.requirements[1].missingType, 'ESSENTIAL');
  assert.equal(validated.requirements[1].whyItMatters, 'Determines checkout scope.');
  assert.equal(validated.suggestedRequirements.length, 1);
  assert.equal(validated.contradictions.length, 1);
  assert.equal(validated.doNotAssume.length, 1);
  assert.equal(validated.developerRisks.length, 1);
  assert.equal(validated.meta.schemaVersion, '2.0');

  const text = formatBriefForCopy(validated);
  assert.match(text, /AI Suggested Requirements — Not Client Confirmed \(1\)/);
  assert.match(text, /Online payment gateway/);
  assert.match(text, /Why It Matters: Determines checkout scope\./);
  assert.match(text, /Detected Contradictions \(1\)/);
  assert.match(text, /Public vs gated/);
  assert.match(text, /Do Not Assume \(1\)/);
  assert.match(text, /Developer Risks \(1\)/);
});

test('16. analyzeRequest rejects oversized input and checkBackendHealth handles ok/offline', async () => {
  await assert.rejects(
    () => analyzeRequest('x'.repeat(MAX_REQUEST_TEXT_CHARS + 1), { fetchImpl: async () => mockJsonResponse({}) }),
    (err) => err instanceof ApiError && err.code === 'VALIDATION_ERROR'
  );

  const okHealth = await checkBackendHealth({
    baseUrl: 'http://localhost:5000',
    fetchImpl: async () => mockJsonResponse({ status: 'ok', provider: 'gemini', model: 'gemini-2.5-flash', aiConfigured: true }),
  });
  assert.equal(okHealth.reachable, true);
  assert.equal(okHealth.aiConfigured, true);

  const offlineHealth = await checkBackendHealth({
    baseUrl: 'http://localhost:5000',
    fetchImpl: async () => {
      throw new TypeError('Connection refused');
    },
  });
  assert.equal(offlineHealth.reachable, false);
  assert.equal(offlineHealth.aiConfigured, false);
});

test('checkBackendHealth exposes PostgreSQL readiness without exposing database credentials', async () => {
  const { checkBackendHealth } = await import('./api.js');
  const result = await checkBackendHealth({
    baseUrl: 'http://localhost:5000',
    fetchImpl: async () => ({
      ok: true,
      status: 200,
      async text() {
        return JSON.stringify({
          status: 'ok',
          aiConfigured: true,
          provider: 'gemini',
          model: 'gemini-3.5-flash-lite',
          persistenceConfigured: true,
          persistenceReady: true,
          database: { ready: true, serverVersion: '16.2' },
        });
      },
    }),
  });
  assert.equal(result.reachable, true);
  assert.equal(result.persistenceConfigured, true);
  assert.equal(result.persistenceReady, true);
  assert.equal(result.database.serverVersion, '16.2');
  assert.equal(JSON.stringify(result).includes('DATABASE_URL'), false);
});
