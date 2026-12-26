/**
 * Split originalRequest into plain and highlighted segments matching an evidence quote.
 * Performs exact (case-insensitive) substring matching only — never fabricates or alters text.
 */
export function splitTextByEvidence(originalRequest, evidenceQuote) {
  const source = typeof originalRequest === 'string' ? originalRequest : '';
  const needle = typeof evidenceQuote === 'string' ? evidenceQuote.trim() : '';

  if (!source) {
    return [];
  }
  if (!needle) {
    return [{ text: source, match: false }];
  }

  const lowerSource = source.toLowerCase();
  const lowerNeedle = needle.toLowerCase();
  const matchIndex = lowerSource.indexOf(lowerNeedle);

  if (matchIndex === -1) {
    return [{ text: source, match: false }];
  }

  const segments = [];
  if (matchIndex > 0) {
    segments.push({ text: source.slice(0, matchIndex), match: false });
  }
  segments.push({
    text: source.slice(matchIndex, matchIndex + needle.length),
    match: true,
  });
  if (matchIndex + needle.length < source.length) {
    segments.push({ text: source.slice(matchIndex + needle.length), match: false });
  }

  return segments;
}

/**
 * Filter and sort requirements cleanly without mutating the source array.
 */
export function filterAndSortRequirements(
  requirements,
  { searchQuery = '', statusFilter = 'ALL', sortBy = 'id' } = {}
) {
  const list = Array.isArray(requirements) ? [...requirements] : [];
  const query = typeof searchQuery === 'string' ? searchQuery.trim().toLowerCase() : '';

  const filtered = list.filter((req) => {
    if (statusFilter !== 'ALL' && req.status !== statusFilter) {
      return false;
    }
    if (!query) return true;
    return (
      (req.id && req.id.toLowerCase().includes(query)) ||
      (req.title && req.title.toLowerCase().includes(query)) ||
      (req.reason && req.reason.toLowerCase().includes(query)) ||
      (req.evidence && req.evidence.toLowerCase().includes(query))
    );
  });

  filtered.sort((a, b) => {
    if (sortBy === 'title') {
      return (a.title || '').localeCompare(b.title || '');
    }
    // Natural sort for IDs like R1, R2, R10
    return (a.id || '').localeCompare(b.id || '', undefined, { numeric: true });
  });

  return filtered;
}
