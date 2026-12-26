import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  MessageSquareQuote,
  Sparkles,
  Info,
  Copy,
  Check,
  CheckCircle2,
  Eye,
} from 'lucide-react';
import Card from '../../components/ui/Card.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Button from '../../components/ui/Button.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import ClientQuestions from '../../components/ClientQuestions.jsx';
import { copyTextToClipboard, formatClarificationPack } from '../../utils/briefFormatter';
import { ROUTES } from '../../app/routes';

export default function ClientQuestionsPage({
  analysis,
  projectName,
  localDrafts,
  onUpdateQuestion,
  onUpdateQuestionNote,
  onNavigate,
}) {
  const [packCopied, setPackCopied] = useState(false);
  const [showPackPreview, setShowPackPreview] = useState(false);
  const timerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const questionNotes = localDrafts?.questionNotes || {};
  const clarificationPackText = useMemo(
    () =>
      formatClarificationPack(analysis, {
        projectName,
        questionNotes,
      }),
    [analysis, projectName, questionNotes]
  );

  if (!analysis) {
    return (
      <EmptyState
        icon={MessageSquareQuote}
        title="No Clarification Questions Yet"
        description="Analyze a client request first to generate clarification questions linked to unclear and missing requirements."
        primaryAction={{
          label: 'Start New Analysis',
          icon: Sparkles,
          onClick: () => onNavigate(ROUTES.NEW_ANALYSIS),
        }}
      />
    );
  }

  const questions = Array.isArray(analysis.clientQuestions) ? analysis.clientQuestions : [];

  const handleCopyPack = async () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    try {
      await copyTextToClipboard(clarificationPackText);
      setPackCopied(true);
      timerRef.current = setTimeout(() => setPackCopied(false), 3000);
    } catch {
      setPackCopied(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Client Clarification Pack Action Bar */}
      <Card className="border-indigo-200">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="indigo">Client Clarification Pack</Badge>
              <span className="text-xs text-[#64748B]">
                Ready-to-send client message with question context &amp; reply placeholders
              </span>
            </div>
            <h2 className="mt-1.5 text-base font-bold text-[#111827]">
              Prepare Client Clarification Message ({questions.length} questions)
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowPackPreview((prev) => !prev)}
            >
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              {showPackPreview ? 'Hide Pack Preview' : 'Preview Pack'}
            </Button>
            <Button variant="primary" size="sm" onClick={handleCopyPack}>
              {packCopied ? (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  Copied Clarification Pack!
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  Copy Clarification Pack
                </>
              )}
            </Button>
          </div>
        </div>

        {packCopied && (
          <div
            role="status"
            aria-live="polite"
            className="mt-3 flex items-center gap-2 rounded-xl border border-green-200 bg-green-50 px-3.5 py-2 text-xs font-medium text-green-900"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16A34A]" aria-hidden="true" />
            <span>Client Clarification Pack copied to clipboard.</span>
          </div>
        )}

        {showPackPreview && (
          <pre className="mt-4 max-h-64 overflow-auto rounded-xl border border-slate-200 bg-slate-950 p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap text-slate-100">
            {clarificationPackText}
          </pre>
        )}
      </Card>

      {/* Honest Integration Notice */}
      <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/60 px-4 py-3.5 text-xs text-amber-900 sm:text-sm">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]" aria-hidden="true" />
        <div>
          <p className="font-semibold">Question wording edits sync directly to your Project Brief</p>
          <p className="mt-0.5 text-amber-800">
            Client answer submission to a server is not connected yet. Draft call notes below are saved locally on this device only and are not sent to the client.
          </p>
        </div>
      </div>

      {/* Main Editable Questions List */}
      <ClientQuestions
        questions={questions}
        requirements={analysis.requirements}
        onUpdateQuestion={onUpdateQuestion}
      />

      {/* Local Draft Response Notes (persisted locally on this device) */}
      {questions.length > 0 && (
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
            <div>
              <h3 className="text-base font-bold text-[#111827]">
                Local Draft Call Notes
              </h3>
              <p className="text-xs text-[#64748B]">
                Jot down tentative client answers during a discovery call (saved on this device, not submitted).
              </p>
            </div>
            <Badge tone="neutral">Local Draft Only · Not Submitted</Badge>
          </div>

          <div className="space-y-3">
            {questions.map((q) => (
              <div
                key={q.id}
                className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5"
              >
                <label
                  htmlFor={`draft-note-${q.id}`}
                  className="mb-1.5 block text-xs font-semibold text-[#111827]"
                >
                  <span className="mr-2 rounded bg-indigo-100 px-1.5 py-0.5 text-[#4F46E5]">
                    {q.id}
                  </span>
                  {q.question}
                </label>
                <textarea
                  id={`draft-note-${q.id}`}
                  rows={2}
                  value={questionNotes[q.id] || ''}
                  onChange={(e) => onUpdateQuestionNote(q.id, e.target.value)}
                  placeholder="Local draft note only — submission to backend is not connected..."
                  className="w-full resize-y rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-[#111827] placeholder:text-slate-400 focus:border-[#4F46E5] focus:outline-none focus:ring-2 focus:ring-indigo-200"
                />
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
