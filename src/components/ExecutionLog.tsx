import React, { useEffect, useRef } from 'react';
import { Terminal } from 'lucide-react';
import { OperationType, StepLog } from '../engine/types';

interface ExecutionLogProps {
  logs: StepLog[];
}

const BADGE_STYLES: Record<OperationType, string> = {
  INIT: 'bg-slate-700/80 text-slate-200',
  CREATE: 'bg-sky-500/20 text-sky-300 ring-1 ring-sky-500/40',
  CLONE: 'bg-violet-500/20 text-violet-300 ring-1 ring-violet-500/40',
  MODIFY: 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/40',
  DELETE: 'bg-rose-500/20 text-rose-300 ring-1 ring-rose-500/40',
  ERROR: 'bg-rose-600/30 text-rose-200 ring-1 ring-rose-500/60',
};

export const ExecutionLog: React.FC<ExecutionLogProps> = ({ logs }) => {
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [logs.length]);

  return (
    <section className="flex flex-1 flex-col rounded-xl border border-slate-800 bg-slate-900/90 p-4">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-sm font-bold text-slate-100">
          <Terminal className="h-4 w-4 text-emerald-400" />
          Log Passo a Passo das Estruturas de Dados
        </h2>
        <span className="font-mono text-xs text-slate-400">{logs.length} evento(s)</span>
      </div>

      <div className="mt-3 max-h-[420px] flex-1 space-y-2.5 overflow-y-auto rounded-lg border border-slate-800 bg-slate-950 p-3 font-mono text-xs">
        {logs.map((entry) => (
          <div
            key={entry.step}
            className={`rounded-lg border p-2.5 ${
              entry.success
                ? 'border-slate-800/90 bg-slate-900/70'
                : 'border-rose-500/40 bg-rose-950/35'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-500">#{entry.step}</span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                    BADGE_STYLES[entry.operation]
                  }`}
                >
                  {entry.errorCode ? `${entry.operation}:${entry.errorCode}` : entry.operation}
                </span>
              </div>
              <span className="text-[10px] text-slate-500">{entry.timestamp}</span>
            </div>

            <p
              className={`mt-1.5 font-sans text-xs font-semibold ${
                entry.success ? 'text-slate-100' : 'text-rose-200'
              }`}
            >
              {entry.title}
            </p>

            <ul className="mt-1.5 space-y-1 text-[11px] leading-relaxed text-slate-300">
              {entry.details.map((line, index) => (
                <li key={index} className="pl-1">
                  {line}
                </li>
              ))}
            </ul>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>
    </section>
  );
};
