export const STEPS = ['Input', 'Match table', 'Resume'];

export function download(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function verdictOf(row) {
  const key = Object.keys(row).find((k) => k.toLowerCase().includes('verdict')) || '';
  return row[key] || Object.values(row)[0];
}

const VERDICT_STYLE = {
  Match: { badge: 'bg-emerald-50 text-emerald-700 ring-emerald-200', icon: '✓', dot: 'bg-emerald-500' },
  Partial: { badge: 'bg-amber-50 text-amber-700 ring-amber-200', icon: '~', dot: 'bg-amber-500' },
  Absent: { badge: 'bg-red-50 text-red-700 ring-red-200', icon: '×', dot: 'bg-red-500' },
};

export function verdictMeta(verdict) {
  if (verdict?.includes('Match')) return VERDICT_STYLE.Match;
  if (verdict?.includes('Partial')) return VERDICT_STYLE.Partial;
  if (verdict?.includes('Absent')) return VERDICT_STYLE.Absent;
  return { badge: 'bg-slate-50 text-steel ring-slate-200', icon: '', dot: 'bg-slate-400' };
}

export function normalizeRow(row) {
  const entries = Object.entries(row || {});
  const verdict = verdictOf(row);
  const reqKey = entries.find(([k]) => /requirement|skill|item|name/i.test(k));
  const evKey = entries.find(([k]) => /evidence|note|detail|context/i.test(k));
  const requirement = reqKey ? row[reqKey[0]] : entries.find(([k]) => k.toLowerCase() !== 'verdict')?.[1] ?? '';
  const evidence = evKey ? row[evKey[0]] : '';
  return { requirement, evidence, verdict };
}

export function parseCsv(text) {
  const rows = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (!rows.length) return [];
  const headers = rows[0].split(',').map((h) => h.trim().toLowerCase());
  const company = headers.indexOf('company');
  const title = headers.indexOf('job title') !== -1 ? headers.indexOf('job title') : headers.indexOf('title');
  const desc = headers.indexOf('job description') !== -1 ? headers.indexOf('job description') : headers.indexOf('description');
  const out = [];
  for (let i = 1; i < rows.length; i++) {
    const cols = rows[i].split(',').map((c) => c.trim());
    out.push({ company: cols[company] || '', title: cols[title] || '', description: cols[desc] || '' });
  }
  return out;
}

export function buildJdText(job) {
  return `Company: ${job.company}\nJob Title: ${job.title}\n\n${job.description}`;
}
