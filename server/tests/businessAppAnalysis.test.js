import test from 'node:test';
import assert from 'node:assert/strict';
import { validateAndNormalizeAnalysis } from '../src/schemaValidator.js';
import { auditAnalysisIntegrity } from '../src/evidenceAuditor.js';

const request = 'I need an app for my growing business to handle everything better for my team and customers. Something fast, modern, and easy to use. Let me know cost and how soon you can finish.';

function sampleAnalysis() {
  return {
    summary: 'A business application for team members and customers, with an estimate requested.',
    requirements: [
      { id: 'R1', title: 'Business application for team and customers', status: 'CONFIRMED', evidence: 'I need an app for my growing business to handle everything better for my team and customers.', reason: 'The client explicitly requested an app for team members and customers.', priority: 'BLOCKER', confidence: 'HIGH' },
      { id: 'R2', title: 'Fast, modern, and easy-to-use experience', status: 'CONFIRMED', evidence: 'Something fast, modern, and easy to use.', reason: 'The client requested these UX qualities.', priority: 'HIGH', confidence: 'HIGH' },
      { id: 'R3', title: 'Cost estimate and completion timeline', status: 'UNCLEAR', evidence: 'Let me know cost and how soon you can finish.', reason: 'The client asked for pricing and completion timing. [Downgraded to UNCLEAR because the client phrasing is tentative or optional.]', priority: 'BLOCKER', confidence: 'LOW' },
      { id: 'R4', title: 'Application scope and specific features', status: 'UNCLEAR', evidence: 'handle everything better', reason: 'The requested scope is broad and needs concrete workflows.', priority: 'BLOCKER', confidence: 'LOW' },
      { id: 'R5', title: 'Delivery timeline', status: 'MISSING', evidence: '', reason: 'No concrete target delivery date or milestone was supplied.', priority: 'HIGH', confidence: 'HIGH' },
    ],
    clientQuestions: [
      { id: 'Q1', question: 'What specific tasks, workflows, or processes do you need the app to handle for your team and customers?', relatedRequirementIds: ['R1', 'R4'], priority: 'BLOCKER', whyItMatters: 'The scope is required to estimate effort.' },
      { id: 'Q2', question: 'Please clarify "Fast, Modern, and Easy-to-Use UI/UX": The client explicitly requested specific user experience attributes. [Downgraded to UNCLEAR because the client phrasing is tentative or optional.]', relatedRequirementIds: ['R2'], priority: 'HIGH' },
      { id: 'Q3', question: 'What delivery date or milestone should the project target, and when does the stated delivery period begin?', relatedRequirementIds: ['R3'], priority: 'BLOCKER' },
      { id: 'Q4', question: 'Should customers be able to use delivery, pickup, or both, and what rules should apply?', relatedRequirementIds: ['R5'], priority: 'HIGH' },
    ],
    suggestedRequirements: [],
    deliverables: [
      { id: 'D1', title: 'Initial scope and feature definition document', done: false, relatedRequirementIds: ['R1', 'R4'] },
      { id: 'D2', title: 'Cost estimate and delivery timeline', done: false, relatedRequirementIds: ['R3', 'R5'] },
    ],
    assumptions: [],
    doNotAssume: ['Do not assume a specific technology stack, database, or hosting platform.'],
    contradictions: [],
    developerRisks: [],
    acceptanceCriteria: [],
    dependencies: [],
  };
}

test('business-app analysis keeps explicit estimate request confirmed and separates unknown schedule', () => {
  const normalized = validateAndNormalizeAnalysis(sampleAnalysis(), request);
  const { analysis } = auditAnalysisIntegrity(normalized);
  const estimate = analysis.requirements.find((item) => item.id === 'R3');
  const timeline = analysis.requirements.find((item) => /timeline/i.test(item.title) && item.status === 'MISSING');

  assert.equal(estimate.status, 'CONFIRMED');
  assert.equal(estimate.verification.status, 'VERIFIED');
  assert.equal(timeline?.status, 'MISSING');
  assert.ok(analysis.clientQuestions.some((item) => /delivery date or milestone/i.test(item.question)
    && item.relatedRequirementIds.includes(timeline.id)));
});

test('business-app analysis does not leak internal downgrade notes or invent delivery/pickup options', () => {
  const normalized = validateAndNormalizeAnalysis(sampleAnalysis(), request);
  const { analysis } = auditAnalysisIntegrity(normalized);
  const ux = analysis.requirements.find((item) => item.id === 'R2');
  assert.equal(ux.status, 'UNCLEAR');
  assert.match(ux.reason, /explicitly requested this quality/i);
  assert.doesNotMatch(ux.reason, /tentative or optional/i);

  const questionText = analysis.clientQuestions.map((item) => `${item.question} ${item.whyItMatters || ''}`).join('\n');
  assert.doesNotMatch(questionText, /\[Downgraded|downgraded to unclear/i);
  assert.doesNotMatch(questionText, /delivery, pickup, or both/i);
  assert.ok(analysis.clientQuestions.some((item) => /performance target|design examples/i.test(item.question)
    && item.relatedRequirementIds.includes('R2')));
});


test('vague quality words are not mislabeled as tentative and vague timing is not treated as a committed date', () => {
  const source = 'Build an app that feels modern and easy to use. We need it finished soon.';
  const raw = {
    requirements: [
      { id: 'R1', title: 'Modern and easy-to-use experience', status: 'CONFIRMED', evidence: 'modern and easy to use', reason: 'The client requested modern UX.', priority: 'HIGH' },
      { id: 'R2', title: 'Delivery timeline', status: 'CONFIRMED', evidence: 'finished soon', reason: 'The schedule is confirmed.', priority: 'HIGH' },
    ],
    clientQuestions: [],
    deliverables: [],
  };
  const normalized = validateAndNormalizeAnalysis(raw, source);
  const { analysis } = auditAnalysisIntegrity(normalized);
  assert.equal(analysis.requirements.find((item) => item.id === 'R1').status, 'UNCLEAR');
  assert.match(analysis.requirements.find((item) => item.id === 'R1').reason, /explicitly requested this quality/i);
  assert.equal(analysis.requirements.find((item) => item.id === 'R2').status, 'UNCLEAR');
  assert.match(analysis.requirements.find((item) => item.id === 'R2').reason, /concrete date or measurable delivery window/i);
});
