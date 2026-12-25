import { Loader2, Upload, FileSpreadsheet, FileText } from 'lucide-react';
import { buildJdText } from '../utils/resume.js';

export default function ResumeInputStep({
  resume,
  onResumeChange,
  resumeName,
  onResumeFile,
  extracting,
  jd,
  onJdChange,
  onJdFile,
  csvJobs,
  selectedJob,
  onSelectJob,
  loading,
  onAnalyze,
}) {
  return (
    <div className="grid gap-6">
      <div className="card">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="font-semibold text-ink">Master resume</h2>
            <p className="text-xs text-muted">Upload .pdf / .docx, or paste text</p>
          </div>
          <label className="button-secondary cursor-pointer">
            {extracting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            {resumeName ? resumeName : 'Upload .pdf / .docx'}
            <input type="file" accept=".pdf,.docx,.doc,.txt,.md" className="hidden" onChange={onResumeFile} />
          </label>
        </div>
        <textarea
          className="input min-h-[220px] font-mono text-[13px] leading-relaxed"
          value={resume}
          onChange={(e) => onResumeChange(e.target.value)}
          placeholder="Paste your master resume, or upload a PDF/DOCX to extract text automatically..."
        />
      </div>

      <div className="card">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="font-semibold text-ink">Job description</h2>
            <p className="text-xs text-muted">Paste the posting, or load a CSV of jobs</p>
          </div>
          <label className="button-secondary cursor-pointer">
            <FileSpreadsheet className="h-4 w-4" /> Upload CSV
            <input type="file" accept=".csv" className="hidden" onChange={onJdFile} />
          </label>
        </div>
        {csvJobs.length > 0 && (
          <div className="mb-3 flex flex-wrap gap-2">
            {csvJobs.map((job, i) => (
              <button
                key={i}
                className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                  selectedJob === job ? 'bg-accent text-white shadow-sm' : 'bg-slate-100 text-steel hover:bg-slate-200'
                }`}
                onClick={() => {
                  onSelectJob(job);
                  onJdChange(buildJdText(job));
                }}
              >
                {job.company} — {job.title}
              </button>
            ))}
          </div>
        )}
        <textarea
          className="input min-h-[220px] font-mono text-[13px] leading-relaxed"
          value={jd}
          onChange={(e) => onJdChange(e.target.value)}
          placeholder="Paste the job description here..."
        />
      </div>

      <button
        className="button h-12 w-full text-base"
        onClick={onAnalyze}
        disabled={loading || !resume || !jd}
      >
        {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <FileText className="h-5 w-5" />}
        Analyze match
      </button>
    </div>
  );
}
