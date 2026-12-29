const VAGUE_TERMS = /\b(modern|fast|easy to use|simple|clean|intuitive|scalable|seamless|secure|attractive|user-friendly|asap|soon)\b/i;
const TENTATIVE_TERMS = /\b(maybe|possibly|perhaps|might|not sure|unsure|undecided|tbd|optional|nice to have|eventually)\b/i;
const INFERENCE_TERMS = [
  'react', 'next.js', 'vue', 'angular', 'typescript', 'tailwind', 'node.js',
  'mongodb', 'postgresql', 'mysql', 'sqlite', 'redis', 'firebase', 'supabase',
  'vercel', 'netlify', 'aws', 'azure', 'docker', 'kubernetes',
  'stripe', 'razorpay', 'paypal', 'twilio', 'oauth', 'jwt', '2fa',
  'admin dashboard', 'delivery slots', 'push notifications', 'sms notifications',
  'live chat', 'wishlist', 'inventory tracking', 'cms', 'dark mode',
];

function normalize(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function titleFingerprint(value) {
  return normalize(value);
}

function tokens(value) {
  const stop = new Set(['a', 'an', 'and', 'for', 'from', 'in', 'of', 'on', 'the', 'to', 'with', 'is', 'it', 'be']);
  return new Set(normalize(value).split(' ').filter((term) => term.length > 2 && !stop.has(term)));
}

function similarity(a, b) {
  const textA = normalize(a);
  const textB = normalize(b);
  const mobileA = /\b(mobile|phone|phones|smartphone|tablet|responsive)\b/.test(textA);
  const mobileB = /\b(mobile|phone|phones|smartphone|tablet|responsive)\b/.test(textB);
  if (mobileA && mobileB) return 0.65;
  const setA = tokens(a);
  const setB = tokens(b);
  if (!setA.size || !setB.size) return 0;
  let intersection = 0;
  for (const item of setA) if (setB.has(item)) intersection += 1;
  return intersection / (setA.size + setB.size - intersection);
}

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function verifyQuoteAgainstSource(originalRequest, evidenceQuote) {
  const source = typeof originalRequest === 'string' ? originalRequest : '';
  const quote = typeof evidenceQuote === 'string' ? evidenceQuote.trim() : '';
  if (!quote) return { matched: false, matchType: 'NONE' };
  if (source.toLowerCase().includes(quote.toLowerCase())) {
    return { matched: true, matchType: 'EXACT_SUBSTRING' };
  }
  const normSource = normalize(source);
  const normQuote = normalize(quote);
  if (normQuote.length >= 3 && normSource.includes(normQuote)) {
    return { matched: true, matchType: 'NORMALIZED_WHITESPACE' };
  }
  return { matched: false, matchType: 'UNMATCHED' };
}

export function detectUnsupportedInferences(originalRequest, requirement) {
  const source = String(originalRequest || '').toLowerCase();
  const claim = `${requirement?.title || ''} ${requirement?.evidence || ''}`.toLowerCase();
  return INFERENCE_TERMS.filter((term) => {
    return claim.includes(term) && !source.includes(term);
  });
}

export function calculateEvidenceQuality(originalRequest, requirement) {
  const evidence = String(requirement?.evidence || '').trim();
  const quote = verifyQuoteAgainstSource(originalRequest, evidence);
  const relevance = similarity(requirement?.title || '', evidence);
  const vague = VAGUE_TERMS.test(evidence);
  const tentative = TENTATIVE_TERMS.test(evidence);
  const unsupported = detectUnsupportedInferences(originalRequest, requirement);

  let score = 0;
  const factors = {};

  if (quote.matchType === 'EXACT_SUBSTRING') {
    score += 50;
    factors.quoteMatch = 'EXACT';
  } else if (quote.matchType === 'NORMALIZED_WHITESPACE') {
    score += 40;
    factors.quoteMatch = 'NORMALIZED';
  } else {
    factors.quoteMatch = 'NONE';
  }

  const relevancePoints = evidence ? Math.round(relevance * 25) : 0;
  score += relevancePoints;
  factors.semanticRelevance = `${relevancePoints}/25`;

  if (evidence && !vague && !tentative) {
    score += 15;
    factors.explicitness = 'EXPLICIT';
  } else if (evidence) {
    factors.explicitness = tentative ? 'TENTATIVE' : 'VAGUE';
  } else {
    factors.explicitness = 'NONE';
  }

  if (evidence && evidence.length >= 12 && evidence.split(/\s+/).length >= 2) {
    score += 10;
    factors.completeness = 'COMPLETE';
  } else if (evidence) {
    factors.completeness = 'PARTIAL';
  } else {
    factors.completeness = 'NONE';
  }

  if (unsupported.length) {
    score = Math.max(0, score - (unsupported.length * 20));
    factors.unsupportedInferences = unsupported;
  } else {
    factors.unsupportedInferences = [];
  }

  return {
    score: Math.min(100, score),
    factors,
  };
}

export function detectNearDuplicates(requirements) {
  const pairs = [];
  for (let i = 0; i < requirements.length; i += 1) {
    for (let j = i + 1; j < requirements.length; j += 1) {
      const a = requirements[i];
      const b = requirements[j];
      if (!a?.title || !b?.title) continue;
      if (titleFingerprint(a.title) === titleFingerprint(b.title)) {
        pairs.push({ type: 'EXACT', ids: [a.id, b.id], titles: [a.title, b.title] });
        continue;
      }
      const sim = similarity(a.title, b.title);
      if (sim >= 0.6) {
        pairs.push({ type: 'NEAR', ids: [a.id, b.id], titles: [a.title, b.title], similarity: Number(sim.toFixed(2)) });
      }
    }
  }
  return pairs;
}

export function detectConflictingRequirements(requirements, originalRequest) {
  const text = `${normalize(originalRequest)} ${requirements.map((r) => `${normalize(r.title)} ${normalize(r.evidence || '')}`).join(' ')}`;
  const conflicts = [];
  const rules = [
    {
      id: 'AUTH_CONFLICT',
      positive: /\b(login required|sign in required|authentication required|mandatory login|require login)\b/i,
      negative: /\b(no login|no authentication|without login|without authentication|guest only)\b/i,
      message: 'Authentication requirements conflict: login is described as both required and not required.',
    },
    {
      id: 'PAYMENT_CONFLICT',
      positive: /\b(online payment|pay online|card payment|stripe|razorpay|paypal)\b/i,
      negative: /\b(no online payment|cash only|offline payment only|payments? disabled)\b/i,
      message: 'Payment requirements conflict: online payment and an offline-only payment model are both stated.',
    },
  ];

  for (const rule of rules) {
    if (rule.positive.test(text) && rule.negative.test(text)) {
      conflicts.push({ id: rule.id, message: rule.message });
    }
  }
  return conflicts;
}

export function detectDeterministicGaps(originalRequest, requirements) {
  const text = normalize(originalRequest);
  const existing = new Set(requirements.map((r) => normalize(r.title)));
  const gaps = [];
  const add = (title, reason, missingType = 'ESSENTIAL') => {
    const normalizedTitle = normalize(title);
    if ([...existing].some((item) => item.includes(normalizedTitle) || normalizedTitle.includes(item))) return;
    gaps.push({ title, status: 'MISSING', evidence: '', reason, missingType, priority: 'HIGH', confidence: 'HIGH', category: 'Requirements Gap' });
  };

  // A form that must send mail needs a destination mailbox. Do not invent a provider;
  // ask only for the recipient address when no literal address was supplied.
  const contactFormEmailRequested = /\b(contact form|contact page|contact us)\b/i.test(String(originalRequest || ''))
    && /\b(send|sending|email|e-mail|deliver).{0,55}\b(me|inbox|email|e-mail|message|mail)\b/i.test(String(originalRequest || ''));
  const hasEmailAddress = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(String(originalRequest || ''));
  if (contactFormEmailRequested && !hasEmailAddress) {
    add('Contact form recipient email address', 'The client wants contact form messages delivered to them, but the destination email address has not been supplied. The email provider and delivery method should be chosen separately.', 'ESSENTIAL');
  }

  if (/\b(order|ordering|orders|ecommerce|e-commerce|checkout)\b/.test(text)) {
    if (!/\b(payment|pay|stripe|razorpay|paypal|cash|cod)\b/.test(text)) {
      add('Payment method decision', 'Customers can order, but the accepted payment or payment-at-collection method is unspecified.');
    }
    if (!/\b(delivery|deliver|pickup|shipping|collect)\b/.test(text)) {
      add('Delivery or pickup decision', 'Ordering is requested, but delivery and pickup fulfillment are not specified.');
    }
  }

  if (/\b(admin|manage|management|dashboard|roles|accounts)\b/.test(text)) {
    if (!/\b(login|sign in|authentication|auth|no login|guest)\b/.test(text)) {
      add('Administration access and authentication', 'Administrative or management access is mentioned, but sign-in and role rules are unspecified.');
    }
  }

  if (/\b(sensitive data|personal data|personal information|customer records|patient records|medical records|employee records|financial records|payment data|credit card data)\b/.test(text)) {
    if (!/\b(login|roles?|permissions?|authorization|privacy|consent|secure|encrypt|gdpr)\b/.test(text)) {
      add('Sensitive-data access and authorization', 'The request includes sensitive or regulated records but does not define who may access or protect them.', 'ESSENTIAL');
    }
  }

  if (/\bmodern\s+(app|application|platform)\b/.test(text) && !/\b(mobile|tablet|responsive)\b/.test(text)) {
    add('Responsive and mobile behavior', 'A web experience is requested, but no mobile or tablet behavior is specified.', 'ESSENTIAL');
  }

  if (/\b(asap|soon|deadline|launch|timeline|weeks?|months?)\b/.test(text) &&
      !/\b(\d+\s*(day|days|week|weeks|month|months)|by\s+\w+\s+\d|\d{1,2}\/\d{1,2}|(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{4})\b/.test(text)) {
    add('Delivery timeline', 'The request indicates timing expectations but gives no concrete delivery date or milestone.');
  }

  if (/\b(target users?|audience|customers?|visitors?|employees?|users?)\b/.test(text) === false &&
      !/\blanding page\b/.test(text) &&
      !/\b(portfolio|personal website|brochure site)\b/.test(text) &&
      /\b(website|web app|application|platform|portal|mobile app)\b/.test(text)) {
    add('Target users', 'The intended user or customer group is not stated, so role and experience decisions cannot be finalized.');
  }

  if (/\b(authentication|login|sign in|password|oauth|jwt|sso)\b/.test(text) &&
      !/\b(no login|without login|do not include login|not include login|guest|public|roles?|permissions?|authorization)\b/.test(text)) {
    add('Authentication roles and permissions', 'Authentication is mentioned, but the permissions for each signed-in role are not defined.');
  }

  if (/\b(thousand|thousands|million|millions|traffic|concurrent|scale|uptime|availability|response time)\b/.test(text) &&
      !/\b(\d+\s*(users?|concurrent|seconds?|milliseconds?|ms)|uptime|availability|response time)\b/.test(text)) {
    add('Scale and reliability targets', 'Scale or performance is mentioned, but no measurable target is provided.');
  }

  return gaps;
}

export function generateMappedQuestions(requirements) {
  const questions = [];
  const seen = new Set();
  for (const requirement of requirements) {
    if (!requirement || !['UNCLEAR', 'MISSING'].includes(requirement.status)) continue;
    const title = normalize(requirement.title);
    let question = '';
    if (title.includes('timeline') || title.includes('delivery date') || title.includes('completion date')) question = 'What delivery date or milestone should the project target, and when does the stated delivery period begin?';
    else if (/\b(fast|modern|easy to use|user experience|user interface|usability|performance|design direction)\b/.test(title)) question = 'What performance target should key tasks meet, and can you share design examples or usability expectations for the experience you have in mind?';
    else if (title.includes('payment')) question = 'Should customers pay online, pay at delivery or collection, or use a combination of methods? Which providers should be supported?';
    else if (title.includes('fulfillment method') || title.includes('delivery method') || title.includes('pickup process')) question = 'How should the fulfilment process work, and what delivery or pickup options should customers have?';
    else if (title.includes('responsive') || title.includes('mobile')) question = 'Which mobile and tablet behavior must the experience support?';
    else if (title.includes('authentication') || title.includes('roles') || title.includes('administration')) question = 'Who can access the system, and what permissions should each role have?';
    else if (title.includes('target audience') || title.includes('target users') || title.includes('primary audience')) question = 'Who is the primary audience, and what should each user group be able to accomplish in the application?';
    else if (title.includes('email') && /(provider|service|handler|delivery)/.test(title)) question = 'Which email delivery service or backend handler should be used for the contact form?';
    else if (title.includes('recipient email') || title.includes('contact form recipient')) question = 'Which email address should receive messages submitted through the contact form?';
    else if (title.includes('sensitive')) question = 'Who should be allowed to view or edit the sensitive information, and what privacy or compliance rules apply?';
    else if (requirement.reason) question = `Please clarify "${requirement.title}": ${requirement.reason}`;
    if (!question) continue;
    const key = normalize(question);
    if (seen.has(key)) continue;
    seen.add(key);
    questions.push({
      id: `Q${questions.length + 1}`,
      question,
      relatedRequirementIds: [requirement.id],
      priority: requirement.priority || 'HIGH',
      resolved: false,
    });
  }
  return questions;
}

export function runQualityGate(originalRequest, analysis) {
  const errors = [];
  const warnings = [];
  const requirements = Array.isArray(analysis?.requirements) ? analysis.requirements : [];
  const statusCounts = { CONFIRMED: 0, UNCLEAR: 0, MISSING: 0 };
  const ids = new Set();

  for (const requirement of requirements) {
    if (!requirement || typeof requirement !== 'object') {
      errors.push('A requirement entry is invalid.');
      continue;
    }
    if (!['CONFIRMED', 'UNCLEAR', 'MISSING'].includes(requirement.status)) {
      errors.push(`Requirement ${requirement.id || ''} has an invalid status.`);
    } else {
      statusCounts[requirement.status] += 1;
    }
    if (!requirement.id || ids.has(requirement.id)) errors.push(`Requirement ID "${requirement.id || ''}" is missing or duplicated.`);
    if (requirement.id) ids.add(requirement.id);
    if (!requirement.title?.trim()) errors.push('A requirement has an empty title.');
    if (!requirement.reason?.trim()) errors.push(`Requirement ${requirement.id} has no explanation/reason.`);

    if (requirement.status === 'CONFIRMED') {
      const quote = verifyQuoteAgainstSource(originalRequest, requirement.evidence);
      if (!quote.matched) errors.push(`Confirmed requirement ${requirement.id} has evidence not found in the original request.`);
      if (detectUnsupportedInferences(originalRequest, requirement).length > 0) {
        errors.push(`Confirmed requirement ${requirement.id} contains unsupported inferred details.`);
      }
    }
    if (requirement.status === 'MISSING' && requirement.evidence?.trim()) {
      errors.push(`Missing requirement ${requirement.id} must not contain invented or quoted evidence.`);
    }
    if (requirement.status === 'UNCLEAR' && !requirement.reason?.trim()) {
      errors.push(`Unclear requirement ${requirement.id} has no clarification reason.`);
    }
  }

  const duplicatePairs = detectNearDuplicates(requirements);
  for (const pair of duplicatePairs) {
    if (pair.type === 'EXACT') errors.push(`Duplicate requirement detected: ${pair.ids.join(' and ')}.`);
    else warnings.push(`Near-duplicate requirements detected: ${pair.ids.join(' and ')}.`);
  }

  const conflicts = detectConflictingRequirements(requirements, originalRequest);
  for (const conflict of conflicts) warnings.push(conflict.message);

  const questions = Array.isArray(analysis.clientQuestions) ? analysis.clientQuestions : [];
  const questionIds = new Set();
  for (const question of questions) {
    if (!question?.id || questionIds.has(question.id)) {
      errors.push(`Question ID "${question?.id || ''}" is missing or duplicated.`);
    }
    if (question?.id) questionIds.add(question.id);
    if (!question?.question?.trim()) errors.push(`Question ${question?.id || ''} has empty text.`);
    if (!Array.isArray(question.relatedRequirementIds) || question.relatedRequirementIds.length === 0) {
      errors.push(`Question ${question.id || ''} has no linked requirement.`);
    } else if (question.relatedRequirementIds.some((id) => !ids.has(id))) {
      errors.push(`Question ${question.id || ''} links to an unknown requirement.`);
    }
  }

  for (const fieldName of ['contradictions', 'developerRisks']) {
    const entries = Array.isArray(analysis[fieldName]) ? analysis[fieldName] : [];
    for (const entry of entries) {
      if (!Array.isArray(entry?.relatedRequirementIds)) continue;
      if (entry.relatedRequirementIds.some((id) => !ids.has(id))) {
        errors.push(`${fieldName === 'contradictions' ? 'Contradiction' : 'Developer risk'} ${entry.id || ''} links to an unknown requirement.`);
      }
    }
  }

  const deliverables = Array.isArray(analysis.deliverables) ? analysis.deliverables : [];
  const deliverableIds = new Set();
  const deliverableTitles = new Set();
  for (const deliverable of deliverables) {
    if (!deliverable?.id || !deliverable?.title) errors.push('A deliverable is missing an ID or title.');
    if (deliverable?.id) {
      if (deliverableIds.has(deliverable.id)) errors.push(`Deliverable ID "${deliverable.id}" is duplicated.`);
      deliverableIds.add(deliverable.id);
    }
    const normalizedTitle = normalize(deliverable?.title);
    if (normalizedTitle) {
      if (deliverableTitles.has(normalizedTitle)) warnings.push(`Duplicate deliverable detected: "${deliverable.title}".`);
      deliverableTitles.add(normalizedTitle);
    }
    if (Array.isArray(deliverable?.relatedRequirementIds)) {
      if (deliverable.relatedRequirementIds.some((id) => !ids.has(id))) {
        errors.push(`Deliverable ${deliverable.id || ''} links to an unknown requirement.`);
      }
      if (deliverable.relatedRequirementIds.length === 0 && requirements.length > 0) {
        warnings.push(`Deliverable ${deliverable.id || ''} has no requirement mapping.`);
      }
    } else if (requirements.length > 0) {
      warnings.push(`Deliverable ${deliverable.id || ''} has no requirement mapping.`);
    }
  }

  const total = requirements.length;
  const classifiedTotal = statusCounts.CONFIRMED + statusCounts.UNCLEAR + statusCounts.MISSING;
  if (classifiedTotal !== total) errors.push('Requirement status counts do not add up to the total requirement count.');

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    statusCounts,
    totalRequirements: total,
  };
}
