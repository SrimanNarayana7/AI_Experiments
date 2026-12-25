import { ArrowLeft, Loader2, Sparkles } from 'lucide-react';
import { normalizeRow, verdictMeta } from '../utils/resume.js';

export default function MatchTableStep({ analysis, loading, onBack, onGenerate }) {
  return (
    <div className="space-y-6">
      <div className="card overflow-hidden !p-0">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-ink">Match table</h2>
            <p className="text-xs text-muted">How each requirement maps to your resume</p>
          </div>
          <span className="rounded-full bg-accent/10 px-3 py-1 text-sm font-medium text-accent">
            {analysis.fit || ''}
          </span>
        </div>

        <div className="overflow-x-auto px-6">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-muted">
                <th className="py-2 pr-4 font-semibold">Requirement</th>
                <th className="w-32 py-2 pr-4 font-semibold">Verdict</th>
                <th className="py-2 font-semibold">Evidence</th>
              </tr>
            </thead>
            <tbody>
              {(analysis.matchTable || []).map((row, i) => {
                const { requirement, evidence, verdict } = normalizeRow(row);
                const meta = verdictMeta(verdict);
                return (
                  <tr key={i} className="border-b border-slate-100 align-top">
                    <td className="py-3 pr-4 font-medium text-ink">{String(requirement)}</td>
                    <td className="py-3 pr-4">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${meta.badge}`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
                        {verdict}
                      </span>
                    </td>
                    <td className="py-3 text-steel">{evidence ? String(evidence) : '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="space-y-4 px-6 pb-6">
          {(analysis.requirements || []).length > 0 && (
            <div>
              <h3 className="mb-1 font-medium text-ink">Requirements</h3>
              <ul className="list-disc pl-5 text-sm text-steel">
                {analysis.requirements.map((r, i) => (
                  <li key={i} className="py-0.5">
                    {typeof r === 'string' ? r : JSON.stringify(r)}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {(analysis.absent || []).length > 0 && (
            <div className="rounded-xl border border-red-100 bg-red-50 p-4">
              <h3 className="mb-1 font-medium text-fill">Absent — will not be added</h3>
              <ul className="list-disc pl-5 text-sm text-red-700">
                {analysis.absent.map((a, i) => (
                  <li key={i} className="py-0.5">
                    {typeof a === 'string' ? a : JSON.stringify(a)}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      <div className="flex justify-between">
        <button className="button-secondary" onClick={onBack}>
          <ArrowLeft className="h-4 w-4" /> Back
        </button>
        <button className="button h-11 px-6" onClick={onGenerate} disabled={loading}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          Generate resume
        </button>
      </div>
    </div>
  );
}
