import React, { useState } from 'react';
import {
  Sparkles,
  ShieldCheck,
  AlertTriangle,
  MessageSquareQuote,
  FileText,
  ArrowRight,
  CheckCircle2,
  HelpCircle,
  Quote,
  Layers,
  Eye,
} from 'lucide-react';
import Button from '../../components/ui/Button.jsx';
import Card from '../../components/ui/Card.jsx';
import Badge from '../../components/ui/Badge.jsx';

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Paste Client Request',
    desc: 'Drop in raw emails, WhatsApp notes, or discovery transcripts.',
  },
  {
    step: '02',
    title: 'Extract & Classify',
    desc: 'Separate Confirmed, Unclear, and Missing requirements cleanly.',
  },
  {
    step: '03',
    title: 'Audit Source Evidence',
    desc: 'Trace every requirement back to exact client quotes.',
  },
  {
    step: '04',
    title: 'Clarify & Build Brief',
    desc: 'Review client questions, refine deliverables, and export.',
  },
];

const FEATURE_HIGHLIGHTS = [
  {
    icon: Layers,
    title: 'Requirement Extraction',
    desc: 'Breaks ambiguous prose into structured requirements with clear IDs and explanations.',
  },
  {
    icon: ShieldCheck,
    title: 'Evidence Verification',
    desc: 'Locks original client quotes so scope decisions stay grounded in source facts.',
  },
  {
    icon: AlertTriangle,
    title: 'Missing Info Detection',
    desc: 'Surfaces unstated technical, timeline, and integration gaps before kickoff.',
  },
  {
    icon: MessageSquareQuote,
    title: 'Client Questions',
    desc: 'Generates targeted clarification questions linked directly to unclear or missing items.',
  },
  {
    icon: FileText,
    title: 'Project Brief Generation',
    desc: 'Produces an editable brief with a deliverables checklist ready to share.',
  },
];

// Clearly labelled static demonstration preview — never injected into live user analysis state
const DEMO_SAMPLE = {
  request:
    'We run a local bakery called Sweet Crust and need a modern website before Diwali. Customers should browse cakes and pastries, check prices, and place pickup orders. Maybe online payments too, not sure yet.',
  summary:
    'Mobile-friendly website for Sweet Crust bakery featuring product catalog, pricing, and pickup ordering before Diwali, with payment scope awaiting confirmation.',
  items: [
    {
      id: 'R1',
      title: 'Cake & pastry catalog with pricing',
      status: 'CONFIRMED',
      evidence: 'browse cakes and pastries, check prices',
      reason: 'Explicitly requested browsing bakery items and displaying prices.',
    },
    {
      id: 'R2',
      title: 'Online payment integration',
      status: 'UNCLEAR',
      evidence: 'Maybe online payments too, not sure yet.',
      reason: 'Client has not decided whether payments are needed at launch.',
    },
    {
      id: 'R3',
      title: 'Domain, hosting & order notifications',
      status: 'MISSING',
      evidence: '',
      reason: 'No hosting preference or staff notification workflow was provided.',
    },
  ],
  questions: [
    'Should online payments be part of Phase 1 or pay-at-pickup only?',
    'What exact launch date ahead of Diwali do you need?',
  ],
};

export default function LandingPage({
  onStartNewAnalysis,
  onTrySampleInAnalyzer,
  onOpenOverview,
  hasAnalysis,
}) {
  const [showSamplePreview, setShowSamplePreview] = useState(false);

  return (
    <div className="space-y-8">
      {/* Hero Banner */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-10">
        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-7">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="indigo">BriefReady 2.0</Badge>
              <Badge tone="violet">Requirements Intelligence</Badge>
            </div>

            <h2 className="text-3xl font-extrabold tracking-tight text-[#111827] sm:text-4xl">
              Turn vague client requests into{' '}
              <span className="text-[#4F46E5]">evidence-grounded</span> project briefs.
            </h2>

            <p className="max-w-2xl text-base leading-relaxed text-[#64748B]">
              BriefReady analyzes unstructured client messages through your connected backend, separates{' '}
              <strong className="font-semibold text-[#16A34A]">Confirmed</strong>,{' '}
              <strong className="font-semibold text-[#D97706]">Unclear</strong>, and{' '}
              <strong className="font-semibold text-[#E11D48]">Missing</strong> requirements, links every item to verbatim client quotes, and prepares a structured brief for review.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button variant="primary" size="lg" onClick={onStartNewAnalysis}>
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                Start New Analysis
              </Button>
              <Button
                variant="outline"
                size="lg"
                onClick={() => setShowSamplePreview((prev) => !prev)}
              >
                <Eye className="h-4 w-4 text-[#7C3AED]" aria-hidden="true" />
                {showSamplePreview ? 'Hide Sample Analysis' : 'Explore Sample Analysis'}
              </Button>
              {hasAnalysis && (
                <Button variant="ghost" size="lg" onClick={onOpenOverview}>
                  Return to Session
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              )}
            </div>
          </div>

          {/* Workflow visual card */}
          <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-5 lg:col-span-5">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-[#4F46E5]">
              How BriefReady Works
            </p>
            <ol className="space-y-3">
              {WORKFLOW_STEPS.map((item) => (
                <li
                  key={item.step}
                  className="flex items-start gap-3 rounded-xl border border-slate-200/80 bg-white p-3"
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-xs font-bold tabular-nums text-[#4F46E5]">
                    {item.step}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#111827]">{item.title}</p>
                    <p className="text-xs text-[#64748B]">{item.desc}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* Optional Demonstration Sample Analysis Preview (strictly isolated from live user state) */}
      {showSamplePreview && (
        <section
          aria-labelledby="sample-preview-heading"
          className="rounded-2xl border border-violet-200 bg-white p-6 shadow-xs"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="violet">Sample Demonstration Data</Badge>
                <span className="text-xs font-medium text-[#64748B]">
                  Static preview only — not generated from live AI or mixed with your session
                </span>
              </div>
              <h3
                id="sample-preview-heading"
                className="mt-1.5 text-lg font-bold text-[#111827]"
              >
                Sample Preview: Sweet Crust Bakery Request
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {onTrySampleInAnalyzer && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onTrySampleInAnalyzer(DEMO_SAMPLE.request)}
                >
                  Load Text into Analyzer
                </Button>
              )}
              <Button variant="primary" size="sm" onClick={onStartNewAnalysis}>
                Analyze Your Own Request
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-5">
              <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                  Example Client Message
                </p>
                <p className="mt-1.5 text-sm italic leading-relaxed text-[#111827]">
                  “{DEMO_SAMPLE.request}”
                </p>
              </div>

              <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#4F46E5]">
                  Sample Summary
                </p>
                <p className="mt-1 text-sm leading-relaxed text-[#111827]">
                  {DEMO_SAMPLE.summary}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                  Example Clarification Questions
                </p>
                <ul className="mt-2 space-y-1.5 text-sm text-slate-700">
                  {DEMO_SAMPLE.questions.map((q) => (
                    <li key={q} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#4F46E5]" />
                      <span>{q}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="space-y-3 lg:col-span-7">
              {DEMO_SAMPLE.items.map((item) => {
                const tone =
                  item.status === 'CONFIRMED'
                    ? 'confirmed'
                    : item.status === 'UNCLEAR'
                      ? 'unclear'
                      : 'missing';
                const Icon =
                  item.status === 'CONFIRMED'
                    ? CheckCircle2
                    : item.status === 'UNCLEAR'
                      ? HelpCircle
                      : AlertTriangle;

                return (
                  <div
                    key={item.id}
                    className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-[#111827] px-2 py-0.5 text-xs font-semibold text-white">
                        {item.id}
                      </span>
                      <Badge tone={tone}>
                        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                        {item.status}
                      </Badge>
                      <span className="text-sm font-semibold text-[#111827]">{item.title}</span>
                    </div>
                    <p className="mt-2 text-xs text-slate-700">{item.reason}</p>
                    <div className="mt-2 flex items-start gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-[#64748B]">
                      <Quote className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        {item.evidence
                          ? `“${item.evidence}”`
                          : 'No supporting evidence in sample request.'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Feature Highlights */}
      <section aria-labelledby="features-heading" className="space-y-4">
        <div>
          <h3 id="features-heading" className="text-lg font-bold text-[#111827]">
            Built for Accurate Scope Discovery
          </h3>
          <p className="text-sm text-[#64748B]">
            Five integrated capabilities inside one requirements intelligence workspace.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {FEATURE_HIGHLIGHTS.map((feat) => {
            const Icon = feat.icon;
            return (
              <Card key={feat.title} padding="p-5" className="flex flex-col">
                <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-[#4F46E5]">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <h4 className="text-sm font-bold text-[#111827]">{feat.title}</h4>
                <p className="mt-1.5 text-xs leading-relaxed text-[#64748B]">{feat.desc}</p>
              </Card>
            );
          })}
        </div>
      </section>
    </div>
  );
}
