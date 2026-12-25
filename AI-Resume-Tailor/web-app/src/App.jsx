import { useState } from 'react';
import { Sparkles, Settings } from 'lucide-react';
import { analyze, generate, renderDoc, extractFile } from './api/client.js';
import { loadConfig, saveConfig } from './utils/config.js';
import { download, parseCsv, buildJdText } from './utils/resume.js';
import SettingsPanel from './components/SettingsPanel.jsx';
import StepNav from './components/StepNav.jsx';
import ErrorBanner from './components/ErrorBanner.jsx';
import ResumeInputStep from './components/ResumeInputStep.jsx';
import MatchTableStep from './components/MatchTableStep.jsx';
import ResumeOutputStep from './components/ResumeOutputStep.jsx';

export default function App() {
  const [step, setStep] = useState(1);
  const [resume, setResume] = useState('');
  const [resumeName, setResumeName] = useState('');
  const [jd, setJd] = useState('');
  const [config, setConfig] = useState(loadConfig);
  const [showSettings, setShowSettings] = useState(false);
  const [analysis, setAnalysis] = useState(null);
  const [spec, setSpec] = useState(null);
  const [loading, setLoading] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [error, setError] = useState('');
  const [cleanWarning, setCleanWarning] = useState('');
  const [csvJobs, setCsvJobs] = useState([]);
  const [selectedJob, setSelectedJob] = useState(null);

  const handleResumeFile = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setExtracting(true);
    setError('');
    try {
      const { text } = await extractFile(file);
      setResume(text);
      setResumeName(file.name);
    } catch (err) {
      setError(`Could not read ${file.name}: ${err.message}`);
    } finally {
      setExtracting(false);
      e.target.value = '';
    }
  };

  const handleJdFile = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result);
      const jobs = parseCsv(text);
      setCsvJobs(jobs);
      if (jobs.length) {
        setSelectedJob(jobs[0]);
        setJd(buildJdText(jobs[0]));
      } else {
        setJd(text);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleSelectJob = (job) => {
    setSelectedJob(job);
    setJd(buildJdText(job));
  };

  const runAnalyze = async () => {
    setLoading(true);
    setError('');
    try {
      const result = await analyze(resume, jd, config);
      setAnalysis(result.analysis || result);
      setStep(2);
      window.scrollTo({ top: 0 });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const runGenerate = async () => {
    setLoading(true);
    setError('');
    try {
      const result = await generate(resume, jd, analysis, config);
      setSpec(result.spec || result);
      setStep(3);
      window.scrollTo({ top: 0 });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const downloadDoc = async (clean, format) => {
    setLoading(true);
    setError('');
    setCleanWarning('');
    try {
      const { blob, filename } = await renderDoc(spec, clean, format);
      download(blob, filename);
    } catch (err) {
      if (clean && err.placeholders && err.placeholders.length) {
        setCleanWarning(err.placeholders.join('\n'));
      }
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(spec, null, 2)], { type: 'application/json' });
    download(blob, 'resume-spec.json');
  };

  const saveSettings = () => {
    saveConfig(config);
    setShowSettings(false);
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-slate-100">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-accent to-sky-500 text-white shadow-lg">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-ink">Resume Tailor</h1>
              <p className="text-xs text-muted">Tailor your resume to any job description</p>
            </div>
          </div>
          <button className="button-secondary" onClick={() => setShowSettings((s) => !s)}>
            <Settings className="h-4 w-4" /> Settings
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-8">
        {showSettings && (
          <SettingsPanel config={config} onChange={setConfig} onSave={saveSettings} />
        )}

        <StepNav step={step} />

        <ErrorBanner error={error} />

        {step === 1 && (
          <ResumeInputStep
            resume={resume}
            onResumeChange={setResume}
            resumeName={resumeName}
            onResumeFile={handleResumeFile}
            extracting={extracting}
            jd={jd}
            onJdChange={setJd}
            onJdFile={handleJdFile}
            csvJobs={csvJobs}
            selectedJob={selectedJob}
            onSelectJob={handleSelectJob}
            loading={loading}
            onAnalyze={runAnalyze}
          />
        )}

        {step === 2 && analysis && (
          <MatchTableStep
            analysis={analysis}
            loading={loading}
            onBack={() => setStep(1)}
            onGenerate={runGenerate}
          />
        )}

        {step === 3 && spec && (
          <ResumeOutputStep
            spec={spec}
            cleanWarning={cleanWarning}
            loading={loading}
            onBack={() => setStep(2)}
            onDownload={downloadDoc}
            onExportJson={exportJson}
          />
        )}
      </main>
    </div>
  );
}
