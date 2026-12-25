import { ArrowLeft, Download, FileCode2 } from 'lucide-react';
import ResumePreview from './ResumePreview.jsx';

export default function ResumeOutputStep({
  spec,
  cleanWarning,
  loading,
  onBack,
  onDownload,
  onExportJson,
}) {
  return (
    <div className="space-y-6">
      {cleanWarning && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <strong>Clean copy blocked — placeholders remain:</strong>
          <pre className="mt-2 whitespace-pre-wrap font-mono">{cleanWarning}</pre>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <button className="button-secondary" onClick={onBack}>
          <ArrowLeft className="h-4 w-4" /> Back
        </button>
        <div className="flex flex-wrap gap-2">
          <button className="button" onClick={() => onDownload(false, 'docx')} disabled={loading}>
            <Download className="h-4 w-4" /> DOCX (working)
          </button>
          <button className="button" onClick={() => onDownload(false, 'pdf')} disabled={loading}>
            <Download className="h-4 w-4" /> PDF (working)
          </button>
          <button className="button" onClick={() => onDownload(true, 'docx')} disabled={loading}>
            <Download className="h-4 w-4" /> DOCX (clean)
          </button>
          <button className="button" onClick={() => onDownload(true, 'pdf')} disabled={loading}>
            <Download className="h-4 w-4" /> PDF (clean)
          </button>
          <button className="button-secondary" onClick={onExportJson}>
            <FileCode2 className="h-4 w-4" /> Export JSON
          </button>
        </div>
      </div>

      <ResumePreview spec={spec} />
    </div>
  );
}
