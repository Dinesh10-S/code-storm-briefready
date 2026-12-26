import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  Copy,
  Check,
  FileText,
  AlertCircle,
  CheckCircle2,
  Sparkles,
  FileSpreadsheet,
  Loader2,
  ListChecks,
} from 'lucide-react';
import Card from '../../components/ui/Card.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Button from '../../components/ui/Button.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import { copyTextToClipboard, formatBriefForCopy } from '../../utils/briefFormatter';
import { ROUTES } from '../../app/routes';

export default function ExportPage({
  analysis,
  projectName,
  projectType,
  localDrafts,
  onNavigate,
}) {
  const [copyState, setCopyState] = useState('idle');
  const [exportStatus, setExportStatus] = useState(null);
  const [isExportingDocx, setIsExportingDocx] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [includeLocalAppendix, setIncludeLocalAppendix] = useState(true);
  const [previewTab, setPreviewTab] = useState('document'); // 'document' | 'text'
  const timerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const formattedBrief = useMemo(() => formatBriefForCopy(analysis), [analysis]);

  if (!analysis) {
    return (
      <EmptyState
        icon={Download}
        title="Nothing Ready to Export Yet"
        description="Analyze a client request first to preview and download a real PDF/DOCX document or copy the structured BriefReady project brief."
        primaryAction={{
          label: 'Start New Analysis',
          icon: Sparkles,
          onClick: () => onNavigate(ROUTES.NEW_ANALYSIS),
        }}
      />
    );
  }

  const requirements = Array.isArray(analysis.requirements) ? analysis.requirements : [];
  const questions = Array.isArray(analysis.clientQuestions) ? analysis.clientQuestions : [];
  const deliverables = Array.isArray(analysis.deliverables) ? analysis.deliverables : [];
  const confirmed = requirements.filter((r) => r.status === 'CONFIRMED');
  const unclear = requirements.filter((r) => r.status === 'UNCLEAR');
  const missing = requirements.filter((r) => r.status === 'MISSING');
  const localDecisionsCount = Object.values(localDrafts?.decisionLedger || {}).filter(
    (d) => Boolean(d?.decision)
  ).length;
  const localAcCount = Object.values(localDrafts?.acceptanceDrafts || {}).reduce(
    (sum, arr) => sum + (Array.isArray(arr) ? arr.length : 0),
    0
  );

  const handleCopyText = async () => {
    setExportStatus(null);
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    try {
      await copyTextToClipboard(formattedBrief);
      setCopyState('copied');
      setExportStatus({
        type: 'success',
        text: 'Copied the latest edited brief text to your clipboard.',
      });
      timerRef.current = setTimeout(() => {
        setCopyState('idle');
        timerRef.current = null;
      }, 3000);
    } catch (err) {
      setCopyState('error');
      setExportStatus({
        type: 'error',
        text:
          err?.message ||
          'Clipboard copy failed. You can manually select the brief preview below.',
      });
    }
  };

  const handleDownloadPdf = async () => {
    if (isExportingPdf) return;
    setExportStatus(null);
    setIsExportingPdf(true);
    try {
      const { generatePdfBytes, triggerBlobDownload } = await import(
        '../../utils/documentExporter'
      );
      const { bytes, blob, filename } = generatePdfBytes(analysis, {
        projectName,
        projectType,
        localDrafts,
        includeLocalAppendix,
      });
      if (!bytes || bytes.byteLength === 0) {
        throw new Error('Generated PDF was empty.');
      }
      triggerBlobDownload(blob, filename);
      setExportStatus({
        type: 'success',
        text: `Generated and downloaded ${filename} (${(bytes.byteLength / 1024).toFixed(1)} KB).`,
      });
    } catch (err) {
      setExportStatus({
        type: 'error',
        text: err?.message || 'PDF generation failed.',
      });
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleDownloadDocx = async () => {
    if (isExportingDocx) return;
    setExportStatus(null);
    setIsExportingDocx(true);
    try {
      const { generateDocxBytes, triggerBlobDownload } = await import(
        '../../utils/documentExporter'
      );
      const { bytes, blob, filename } = await generateDocxBytes(analysis, {
        projectName,
        projectType,
        localDrafts,
        includeLocalAppendix,
      });
      if (!bytes || bytes.byteLength === 0) {
        throw new Error('Generated DOCX was empty.');
      }
      triggerBlobDownload(blob, filename);
      setExportStatus({
        type: 'success',
        text: `Generated and downloaded ${filename} (${(bytes.byteLength / 1024).toFixed(1)} KB).`,
      });
    } catch (err) {
      setExportStatus({
        type: 'error',
        text: err?.message || 'DOCX generation failed.',
      });
    } finally {
      setIsExportingDocx(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Export Options */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card className="flex flex-col justify-between border-indigo-200">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-[#4F46E5]">
                <FileText className="h-4 w-4" aria-hidden="true" />
              </span>
              <Badge tone="confirmed">Client-Side Ready</Badge>
            </div>
            <h3 className="mt-3 text-base font-bold text-[#111827]">Download PDF</h3>
            <p className="mt-1 text-xs leading-relaxed text-[#64748B]">
              Generates a formatted multi-section PDF directly in your browser using your latest edited brief, evidence, questions, and checklist.
            </p>
          </div>
          <Button
            variant="primary"
            className="mt-4 w-full"
            onClick={handleDownloadPdf}
            disabled={isExportingPdf}
          >
            {isExportingPdf ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Generating PDF…
              </>
            ) : (
              <>
                <Download className="h-4 w-4" aria-hidden="true" />
                Download PDF
              </>
            )}
          </Button>
        </Card>

        <Card className="flex flex-col justify-between border-violet-200">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-violet-50 text-[#7C3AED]">
                <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
              </span>
              <Badge tone="confirmed">Client-Side Ready</Badge>
            </div>
            <h3 className="mt-3 text-base font-bold text-[#111827]">Download DOCX</h3>
            <p className="mt-1 text-xs leading-relaxed text-[#64748B]">
              Generates an editable Microsoft Word (.docx) brief containing your current project title, requirements, evidence, questions, and deliverables.
            </p>
          </div>
          <Button
            variant="secondary"
            className="mt-4 w-full"
            onClick={handleDownloadDocx}
            disabled={isExportingDocx}
          >
            {isExportingDocx ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Generating DOCX…
              </>
            ) : (
              <>
                <Download className="h-4 w-4" aria-hidden="true" />
                Download DOCX
              </>
            )}
          </Button>
        </Card>

        <Card className="flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-[#111827]">
                <Copy className="h-4 w-4" aria-hidden="true" />
              </span>
              <Badge tone="confirmed">Ready</Badge>
            </div>
            <h3 className="mt-3 text-base font-bold text-[#111827]">Copy as Text</h3>
            <p className="mt-1 text-xs leading-relaxed text-[#64748B]">
              Copies the complete Markdown-structured brief to clipboard for Notion, Google Docs, Slack, or email.
            </p>
          </div>
          <Button
            variant="outline"
            className="mt-4 w-full"
            onClick={handleCopyText}
          >
            {copyState === 'copied' ? (
              <>
                <Check className="h-4 w-4 text-[#16A34A]" aria-hidden="true" />
                Copied Brief!
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" aria-hidden="true" />
                Copy Brief Text
              </>
            )}
          </Button>
        </Card>
      </div>

      {/* Export Appendix Toggle */}
      <Card padding="p-4" className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2.5">
          <ListChecks className="mt-0.5 h-4 w-4 shrink-0 text-[#4F46E5]" aria-hidden="true" />
          <div>
            <p className="text-xs font-bold text-[#111827]">
              Include Local Appendix in PDF / DOCX
            </p>
            <p className="text-xs text-[#64748B]">
              Appends {localDecisionsCount} local decision note(s) and {localAcCount} local acceptance criteria draft(s) when present.
            </p>
          </div>
        </div>
        <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#111827]">
          <input
            type="checkbox"
            checked={includeLocalAppendix}
            onChange={(e) => setIncludeLocalAppendix(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 accent-[#4F46E5]"
          />
          Include Local Appendix
        </label>
      </Card>

      {exportStatus && (
        <div
          role={exportStatus.type === 'error' ? 'alert' : 'status'}
          aria-live="polite"
          className={`flex items-start gap-2 rounded-xl border px-4 py-3 text-sm font-medium ${
            exportStatus.type === 'error'
              ? 'border-rose-200 bg-rose-50 text-[#E11D48]'
              : 'border-green-200 bg-green-50 text-green-900'
          }`}
        >
          {exportStatus.type === 'error' ? (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#16A34A]" aria-hidden="true" />
          )}
          <span>{exportStatus.text}</span>
        </div>
      )}

      {/* Document Preview & Plain-Text Toggle */}
      <Card className="space-y-4">
        <div className="flex flex-col gap-3 border-b border-slate-200 pb-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="inline-flex w-fit rounded-lg border border-slate-200 bg-[#F8FAFC] p-1">
            <button
              type="button"
              onClick={() => setPreviewTab('document')}
              className={`rounded-md px-3 py-1 text-xs font-semibold ${
                previewTab === 'document'
                  ? 'bg-[#4F46E5] text-white'
                  : 'text-[#64748B] hover:text-[#111827]'
              }`}
            >
              Document Preview
            </button>
            <button
              type="button"
              onClick={() => setPreviewTab('text')}
              className={`rounded-md px-3 py-1 text-xs font-semibold ${
                previewTab === 'text'
                  ? 'bg-[#4F46E5] text-white'
                  : 'text-[#64748B] hover:text-[#111827]'
              }`}
            >
              Raw Text Preview ({formattedBrief.length} chars)
            </button>
          </div>

          <span className="text-xs text-[#64748B]">
            Reflects latest edited brief state
          </span>
        </div>

        {previewTab === 'document' ? (
          <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-5 sm:p-7 space-y-5 text-sm text-[#111827]">
            <div className="border-b border-slate-200 pb-3">
              <h4 className="text-xl font-extrabold text-[#111827]">
                {projectName?.trim() || 'BriefReady Project Brief'}
              </h4>
              <p className="mt-0.5 text-xs text-[#64748B]">
                BriefReady 2.0{projectType ? ` · ${projectType}` : ''} · {confirmed.length} Confirmed · {unclear.length} Unclear · {missing.length} Missing · {deliverables.length} Deliverables
              </p>
            </div>

            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#4F46E5]">
                Project Summary
              </p>
              <p className="mt-1 leading-relaxed">{analysis.summary || 'No summary provided.'}</p>
            </div>

            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                Original Client Request (Read-Only)
              </p>
              <p className="mt-1 rounded-lg border border-slate-200 bg-white p-3 text-xs italic text-slate-700">
                {analysis.originalRequest || 'No original request recorded.'}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <div className="rounded-xl border border-green-200 bg-white p-3">
                <p className="text-xs font-bold text-[#16A34A]">
                  Confirmed ({confirmed.length})
                </p>
                <ul className="mt-1.5 space-y-1 text-xs text-slate-700">
                  {confirmed.map((r) => (
                    <li key={r.id}>• [{r.id}] {r.title}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-xl border border-amber-200 bg-white p-3">
                <p className="text-xs font-bold text-[#D97706]">
                  Unclear ({unclear.length})
                </p>
                <ul className="mt-1.5 space-y-1 text-xs text-slate-700">
                  {unclear.map((r) => (
                    <li key={r.id}>• [{r.id}] {r.title}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-xl border border-rose-200 bg-white p-3">
                <p className="text-xs font-bold text-[#E11D48]">
                  Missing ({missing.length})
                </p>
                <ul className="mt-1.5 space-y-1 text-xs text-slate-700">
                  {missing.map((r) => (
                    <li key={r.id}>• [{r.id}] {r.title}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                Clarification Questions ({questions.length}) &amp; Deliverables ({deliverables.length})
              </p>
              <p className="mt-1 text-xs text-[#64748B]">
                Full verbatim quotes, explanations, questions, and checklist states are included in the downloaded PDF/DOCX and Raw Text Preview.
              </p>
            </div>
          </div>
        ) : (
          <pre className="max-h-[520px] overflow-auto rounded-xl border border-slate-200 bg-slate-950 p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap text-slate-100 sm:text-[13px]">
            {formattedBrief}
          </pre>
        )}
      </Card>
    </div>
  );
}
