import { AlertTriangle } from 'lucide-react';

export default function ErrorBanner({ error }) {
  if (!error) return null;

  return (
    <div className="mb-6 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
      <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
      <pre className="whitespace-pre-wrap font-sans">{error}</pre>
    </div>
  );
}
