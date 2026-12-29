import test from 'node:test';
import assert from 'node:assert/strict';
import { validateAndNormalizeAnalysis } from '../src/schemaValidator.js';
import { auditAnalysisIntegrity } from '../src/evidenceAuditor.js';

test('portfolio analysis removes generic security scope and keeps audience optional', () => {
  const request = 'Build a personal portfolio website for a product designer with Home, Work (6 case studies with image galleries and outcomes), About, and a Contact form sending emails to me. Use a minimal white and charcoal theme, mobile responsive, SEO metadata, and launch on Vercel within 3 weeks.';
  const raw = {
    summary: 'Portfolio website with six case studies, contact form and responsive layout.',
    requirements: [
      { id: 'R1', title: 'Home page creation', status: 'CONFIRMED', evidence: 'Home', reason: 'Explicit page requested.', priority: 'HIGH' },
      { id: 'R2', title: 'Work section with 6 case studies, image galleries and outcomes', status: 'CONFIRMED', evidence: 'Work (6 case studies with image galleries and outcomes)', reason: 'Explicit content structure.', priority: 'HIGH' },
      { id: 'R3', title: 'About page creation', status: 'CONFIRMED', evidence: 'About', reason: 'Explicit page requested.', priority: 'HIGH' },
      { id: 'R4', title: 'Contact form sending emails', status: 'CONFIRMED', evidence: 'Contact form sending emails to me', reason: 'Explicit contact requirement.', priority: 'HIGH' },
      { id: 'R9', title: 'Sensitive-data access and authorization', status: 'MISSING', evidence: '', reason: 'The request includes potentially sensitive records but does not define who may access or protect them.', priority: 'HIGH' },
      { id: 'R10', title: 'Target users', status: 'MISSING', evidence: '', reason: 'The intended user group is not stated.', priority: 'HIGH' },
    ],
    clientQuestions: [
      { id: 'Q1', question: 'Which email service provider should the contact form use?', relatedRequirementIds: ['R4'], priority: 'HIGH' },
      { id: 'Q2', question: 'Who should be allowed to view or edit sensitive data, and what privacy or compliance rules apply?', relatedRequirementIds: ['R9'], priority: 'HIGH' },
      { id: 'Q3', question: 'Who is the primary audience for this portfolio?', relatedRequirementIds: ['R10'], priority: 'HIGH' },
    ],
    deliverables: [{ id: 'D1', title: 'Portfolio website', done: false }],
  };
  const normalized = validateAndNormalizeAnalysis(raw, request);
  const { analysis, warnings } = auditAnalysisIntegrity(normalized);

  assert.equal(analysis.requirements.some((r) => /sensitive.*data|authorization/i.test(r.title)), false);
  const audience = analysis.requirements.find((r) => /target users/i.test(r.title));
  assert.equal(audience, undefined, 'portfolio audience should not be a mandatory missing requirement');

  const recipient = analysis.requirements.find((r) => /recipient email address/i.test(r.title));
  assert.ok(recipient, 'missing contact recipient address should be surfaced');
  assert.equal(recipient.status, 'MISSING');
  assert.equal(recipient.evidence, '');

  assert.equal(analysis.clientQuestions.some((q) => /sensitive data|privacy or compliance/i.test(q.question)), false);
  assert.ok(analysis.clientQuestions.some((q) => /which email address should receive/i.test(q.question)));
  assert.equal(analysis.clientQuestions.some((q) => /primary audience/i.test(q.question)), false,
    'optional portfolio audience discovery should not block the client clarification pack');
  assert.ok(warnings.some((warning) => warning.includes('generic security requirement')));
});


test('portfolio contact-form questions separate email provider from recipient address', () => {
  const request = 'Build a personal portfolio website with a Contact form sending emails to me.';
  const raw = {
    summary: 'Portfolio with a contact form.',
    requirements: [
      { id: 'R1', title: 'Contact form with email delivery', status: 'CONFIRMED', evidence: 'Contact form sending emails to me', reason: 'Explicitly requested.' },
      { id: 'R2', title: 'Contact form email service provider configuration', status: 'MISSING', evidence: '', reason: 'Provider not specified.' },
      { id: 'R3', title: 'Contact form recipient email address', status: 'MISSING', evidence: '', reason: 'Destination address not specified.' },
    ],
    clientQuestions: [
      { id: 'Q1', question: 'What email address should receive submissions, and which email delivery service should be used?', whyItMatters: 'We need the correct destination and provider.', relatedRequirementIds: ['R2', 'R3'], priority: 'HIGH' },
      { id: 'Q2', question: 'Which email address should receive messages submitted through the contact form?', relatedRequirementIds: ['R3'], priority: 'HIGH' },
    ],
    deliverables: [],
  };
  const normalized = validateAndNormalizeAnalysis(raw, request);
  const { analysis } = auditAnalysisIntegrity(normalized);

  const providerQuestion = analysis.clientQuestions.find((q) => /delivery service|backend handler/i.test(q.question));
  const recipientQuestion = analysis.clientQuestions.find((q) => /which email address should receive/i.test(q.question));
  assert.ok(providerQuestion, 'a provider-specific question should exist');
  assert.ok(recipientQuestion, 'a recipient-specific question should exist');
  assert.deepEqual(providerQuestion.relatedRequirementIds, ['R2']);
  assert.match(providerQuestion.whyItMatters, /securely delivers/i);
  assert.deepEqual(recipientQuestion.relatedRequirementIds, ['R3']);
  assert.match(recipientQuestion.whyItMatters, /destination inbox/i);
  assert.equal(analysis.clientQuestions.length, 2, 'duplicate recipient questions should be consolidated');
});
