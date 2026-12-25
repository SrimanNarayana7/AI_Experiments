import { Fragment } from 'react';
import { ArrowRight } from 'lucide-react';
import { STEPS } from '../utils/resume.js';

export default function StepNav({ step }) {
  return (
    <div className="mb-8 flex items-center justify-center gap-2">
      {STEPS.map((label, i) => {
        const active = step === i + 1;
        const done = step > i + 1;
        return (
          <Fragment key={label}>
            <div
              className={`flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-medium transition ${
                active
                  ? 'bg-accent text-white shadow-md'
                  : done
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-white text-steel shadow-sm'
              }`}
            >
              <span
                className={`flex h-5 w-5 items-center justify-center rounded-full text-xs ${
                  active ? 'bg-white/25' : done ? 'bg-emerald-500 text-white' : 'bg-slate-200'
                }`}
              >
                {done ? '✓' : i + 1}
              </span>
              {label}
            </div>
            {i < STEPS.length - 1 && <ArrowRight className="h-4 w-4 text-rule" />}
          </Fragment>
        );
      })}
    </div>
  );
}
