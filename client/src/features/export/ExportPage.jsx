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
  onNavigate,
}) {
  const [copyState, setCopyState] = useState('idle');
  const [exportStatus, setExportStatus] = useState(null); // { type: 'success' | 'error', text: string }
  const [isExportingDocx, setIsExportingDocx] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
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
        description="Analyze a client request first to download a real PDF/DOCX document or copy the structured BriefReady project brief."
        primaryAction={{
          label: 'Start New Analysis',
          icon: Sparkles,
          onClick: () => onNavigate(ROUTES.NEW_ANALYSIS),
        }}
      />
    );
  }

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
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {/* PDF Download (Real client-side jsPDF generation) */}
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

        {/* DOCX Download (Real client-side docx generation) */}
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

        {/* Copy as Text */}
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

      {/* Brief Preview */}
      <Card>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-[#111827]">Export Brief Preview</h3>
            <p className="text-xs text-[#64748B]">
              PDF, DOCX, and Copy Brief all use this exact edited state.
            </p>
          </div>
          <span className="text-xs font-medium tabular-nums text-[#64748B]">
            {formattedBrief.length} characters
          </span>
        </div>
        <pre className="max-h-[520px] overflow-auto rounded-xl border border-slate-200 bg-slate-950 p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap text-slate-100 sm:text-[13px]">
          {formattedBrief}
        </pre>
      </Card>
    </div>
  );
}
