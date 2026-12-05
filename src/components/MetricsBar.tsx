import React from 'react';
import { HardDrive, Layers, Sparkles, Share2 } from 'lucide-react';
import { VolumeMetrics } from '../engine/types';

interface MetricsBarProps {
  metrics: VolumeMetrics;
  blockSizeKB: number;
}

export const MetricsBar: React.FC<MetricsBarProps> = ({ metrics, blockSizeKB }) => {
  const physicalPercent =
    metrics.totalBlocks > 0
      ? Math.round((metrics.usedPhysicalBlocks / metrics.totalBlocks) * 100)
      : 0;

  const isDiskFull = metrics.freePhysicalBlocks === 0;
  const isDiskNearFull = physicalPercent >= 80 && !isDiskFull;
  const isOverprovisioned = metrics.logicalBlocks > metrics.totalBlocks;

  return (
    <section
      aria-label="Métricas do Volume APFS"
      className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4"
    >
      {/* 1. Espaço Físico Usado vs Total */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-4 shadow-sm">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Espaço Físico (SSD)
          </span>
          <HardDrive
            className={`h-4 w-4 ${
              isDiskFull
                ? 'text-rose-400'
                : isDiskNearFull
                  ? 'text-amber-400'
                  : 'text-sky-400'
            }`}
          />
        </div>
        <div className="mt-2 flex items-baseline justify-between gap-2">
          <p className="text-2xl font-bold text-slate-50">
            {metrics.usedPhysicalBlocks}
            <span className="text-base font-medium text-slate-400">
              {' '}
              / {metrics.totalBlocks} blocos
            </span>
          </p>
          <span
            className={`rounded-md px-2 py-0.5 text-xs font-semibold ${
              isDiskFull
                ? 'bg-rose-500/20 text-rose-300'
                : isDiskNearFull
                  ? 'bg-amber-500/20 text-amber-300'
                  : 'bg-sky-500/15 text-sky-300'
            }`}
          >
            {physicalPercent}%
          </span>
        </div>
        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-800">
          <div
            className={`h-full transition-all duration-300 ${
              isDiskFull
                ? 'bg-rose-500'
                : isDiskNearFull
                  ? 'bg-amber-400'
                  : 'bg-sky-500'
            }`}
            style={{ width: `${physicalPercent}%` }}
          />
        </div>
        <p className="mt-2 text-xs text-slate-400">
          {metrics.usedPhysicalKB} KB / {metrics.totalPhysicalKB} KB ({metrics.freePhysicalBlocks}{' '}
          livre(s) × {blockSizeKB} KB)
        </p>
      </div>

      {/* 2. Espaço Lógico Total */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-4 shadow-sm">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Espaço Lógico Total
          </span>
          <Layers className="h-4 w-4 text-indigo-400" />
        </div>
        <div className="mt-2 flex items-baseline justify-between gap-2">
          <p className="text-2xl font-bold text-slate-50">
            {metrics.logicalBlocks}
            <span className="text-base font-medium text-slate-400"> blocos</span>
          </p>
          {isOverprovisioned && (
            <span className="rounded-md bg-violet-500/20 px-2 py-0.5 text-xs font-semibold text-violet-300">
              &gt; Disco Físico
            </span>
          )}
        </div>
        <p className="mt-3 text-xs text-slate-300 font-medium">
          {metrics.logicalKB} KB aparentes somados
        </p>
        <p className="mt-1 text-xs text-slate-400">
          {metrics.fileCount} arquivo(s) na tabela de inodes
        </p>
      </div>

      {/* 3. Economia por Clonagem (Deduplicação CoW) */}
      <div className="rounded-xl border border-emerald-500/25 bg-slate-900/90 p-4 shadow-sm">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-emerald-300/90">
            Economia por Clonagem (CoW)
          </span>
          <Sparkles className="h-4 w-4 text-emerald-400" />
        </div>
        <div className="mt-2 flex items-baseline justify-between gap-2">
          <p className="text-2xl font-bold text-emerald-300">
            {metrics.savedBlocks}
            <span className="text-base font-medium text-emerald-400/75"> blocos</span>
          </p>
          <span className="rounded-md bg-emerald-500/20 px-2 py-0.5 text-sm font-bold text-emerald-300">
            {metrics.savingsPercent.toFixed(1)}%
          </span>
        </div>
        <p className="mt-3 text-xs font-medium text-emerald-200/90">
          {metrics.savedKB} KB economizados no SSD
        </p>
        <p className="mt-1 text-xs text-slate-400">
          Diferença entre espaço lógico e blocos físicos reais
        </p>
      </div>

      {/* 4. Blocos Compartilhados (refCount > 1) */}
      <div className="rounded-xl border border-violet-500/25 bg-slate-900/90 p-4 shadow-sm">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-violet-300/90">
            Blocos Compartilhados
          </span>
          <Share2 className="h-4 w-4 text-violet-400" />
        </div>
        <div className="mt-2 flex items-baseline justify-between gap-2">
          <p className="text-2xl font-bold text-violet-300">
            {metrics.sharedBlocksCount}
            <span className="text-base font-medium text-violet-400/75"> blocos</span>
          </p>
          <span className="rounded-md bg-violet-500/20 px-2 py-0.5 text-xs font-semibold text-violet-200">
            refCount &gt; 1
          </span>
        </div>
        <p className="mt-3 text-xs text-slate-300">
          Exclusivos (<code className="text-sky-300">refCount = 1</code>):{' '}
          <strong className="text-slate-100">{metrics.exclusiveBlocksCount}</strong>
        </p>
        <p className="mt-1 text-xs text-slate-400">
          Escritas nestes blocos disparam Copy-on-Write
        </p>
      </div>
    </section>
  );
};
