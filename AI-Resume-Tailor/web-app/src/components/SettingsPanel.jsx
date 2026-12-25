import { Settings } from 'lucide-react';

export default function SettingsPanel({ config, onChange, onSave }) {
  const update = (field) => (e) => onChange({ ...config, [field]: e.target.value });

  return (
    <div className="card mb-8 space-y-4 border-accent/20 shadow-md">
      <div className="flex items-center gap-2">
        <Settings className="h-5 w-5 text-accent" />
        <h2 className="font-semibold text-ink">LLM Settings</h2>
      </div>
      <p className="text-xs text-muted">
        Point at any OpenAI-compatible <code className="rounded bg-slate-100 px-1">chat/completions</code> endpoint.
        Configured for DeepSeek by default.
      </p>
      <div>
        <label className="label">Base URL</label>
        <input
          className="input"
          value={config.baseUrl}
          onChange={update('baseUrl')}
          placeholder="https://api.deepseek.com/v1"
        />
      </div>
      <div>
        <label className="label">API Key</label>
        <input
          className="input"
          type="password"
          value={config.apiKey}
          onChange={update('apiKey')}
          placeholder="sk-..."
        />
      </div>
      <div>
        <label className="label">Model</label>
        <input
          className="input"
          value={config.model}
          onChange={update('model')}
          placeholder="deepseek-v4-pro"
        />
      </div>
      <div className="flex justify-end">
        <button className="button" onClick={onSave}>
          Save
        </button>
      </div>
    </div>
  );
}
