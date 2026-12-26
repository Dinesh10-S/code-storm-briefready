export const STATUS_ORDER = ['CONFIRMED', 'UNCLEAR', 'MISSING'];

export const STATUS_META = {
  CONFIRMED: {
    key: 'CONFIRMED',
    label: 'Confirmed',
    heading: 'Confirmed Requirements',
    shortDesc: 'Explicitly stated with direct client evidence.',
    emptyMessage: 'No confirmed requirements were identified in this request.',
    badgeClass: 'bg-green-50 text-green-700 border-green-200',
    dotClass: 'bg-[#16A34A]',
    cardBorderClass: 'border-l-[#16A34A]',
    metricBgClass: 'bg-white border-slate-200 hover:border-green-300',
    metricTextClass: 'text-[#16A34A]',
    sectionAccentClass: 'text-[#16A34A] bg-green-50 border-green-200',
    evidenceBgClass: 'bg-green-50/50 border-green-200/80',
  },
  UNCLEAR: {
    key: 'UNCLEAR',
    label: 'Unclear',
    heading: 'Unclear Requirements',
    shortDesc: 'Mentioned vaguely and requires client clarification.',
    emptyMessage: 'No unclear requirements were flagged in this request.',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    dotClass: 'bg-[#D97706]',
    cardBorderClass: 'border-l-[#D97706]',
    metricBgClass: 'bg-white border-slate-200 hover:border-amber-300',
    metricTextClass: 'text-[#D97706]',
    sectionAccentClass: 'text-[#D97706] bg-amber-50 border-amber-200',
    evidenceBgClass: 'bg-amber-50/50 border-amber-200/80',
  },
  MISSING: {
    key: 'MISSING',
    label: 'Missing',
    heading: 'Missing Requirements',
    shortDesc: 'Important project details absent from the request.',
    emptyMessage: 'No missing requirements were detected in this request.',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
    dotClass: 'bg-[#E11D48]',
    cardBorderClass: 'border-l-[#E11D48]',
    metricBgClass: 'bg-white border-slate-200 hover:border-rose-300',
    metricTextClass: 'text-[#E11D48]',
    sectionAccentClass: 'text-[#E11D48] bg-rose-50 border-rose-200',
    evidenceBgClass: 'bg-rose-50/50 border-rose-200/80',
  },
};

export const PRIORITY_META = {
  BLOCKER: {
    label: 'Blocker',
    badgeClass: 'bg-rose-100 text-rose-800 border-rose-300',
  },
  HIGH: {
    label: 'High',
    badgeClass: 'bg-amber-100 text-amber-800 border-amber-300',
  },
  LATER: {
    label: 'Later',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-300',
  },
};

export const PROJECT_TYPES = [
  'Website',
  'E-commerce',
  'Mobile application',
  'Dashboard',
  'Business application',
  'Other',
];
