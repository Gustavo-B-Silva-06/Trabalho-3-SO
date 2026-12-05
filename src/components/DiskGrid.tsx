import React, { useMemo, useState } from 'react';
import { Binary, Cpu, Info } from 'lucide-react';
import { Block, Inode } from '../engine/types';

interface DiskGridProps {
  blocks: Block[];
  bitmap: number[];
  inodes: Inode[];
  blockSizeKB: number;
  highlightedBlockIds: Set<number>;
  highlightedFileName: string | null;
  lastAffectedBlocks: number[];
  pulseActive: boolean;
}

export const DiskGrid: React.FC<DiskGridProps> = ({
  blocks,
  bitmap,
  inodes,
  blockSizeKB,
  highlightedBlockIds,
  highlightedFileName,
  lastAffectedBlocks,
  pulseActive,
}) => {
  const [selectedBlockId, setSelectedBlockId] = useState<number | null>(null);

  const inodeMap = useMemo(() => {
    const map = new Map<string, Inode>();
    for (const inode of inodes) {
      map.set(String(inode.inodeId), inode);
    }
    return map;
  }, [inodes]);

  const lastAffectedSet = useMemo(() => new Set(lastAffectedBlocks), [lastAffectedBlocks]);

  const selectedBlock =
    selectedBlockId !== null && selectedBlockId < blocks.length
      ? blocks[selectedBlockId]
      : null;

  const gridColsClass =
    blocks.length <= 12
      ? 'grid-cols-2 sm:grid-cols-5'
      : blocks.length <= 32
        ? 'grid-cols-4 sm:grid-cols-4 md:grid-cols-8'
        : 'grid-cols-4 sm:grid-cols-6 md:grid-cols-8';

  return (
    <section className="flex flex-col gap-4 rounded-xl border border-slate-800 bg-slate-900/90 p-4">
      {/* Cabeçalho + Legenda */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-bold text-slate-100">
            <Cpu className="h-4 w-4 text-sky-400" />
            Mapa Visual do SSD Físico ({blocks.length} blocos × {blockSizeKB} KB)
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            {highlightedFileName ? (
              <>
                Destacando blocos de{' '}
                <strong className="text-amber-300">{highlightedFileName}</strong>
              </>
            ) : (
              'Passe o mouse ou clique em um arquivo na tabela de inodes para destacar seus blocos.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <span className="flex items-center gap-1.5 rounded-md bg-slate-800/80 px-2 py-1 text-slate-300">
            <span className="h-2.5 w-2.5 rounded-sm bg-slate-600" />
            Livre
          </span>
          <span className="flex items-center gap-1.5 rounded-md bg-sky-500/15 px-2 py-1 text-sky-200">
            <span className="h-2.5 w-2.5 rounded-sm bg-sky-500" />
            Exclusivo (ref=1)
          </span>
          <span className="flex items-center gap-1.5 rounded-md bg-violet-500/15 px-2 py-1 text-violet-200">
            <span className="h-2.5 w-2.5 rounded-sm bg-violet-500" />
            Compartilhado (ref≥2)
          </span>
        </div>
      </div>

      {/* Grid de Blocos Físicos */}
      <div className={`grid gap-2 ${gridColsClass}`}>
        {blocks.map((block) => {
          const isFree = block.status === 'free';
          const isShared = block.refCount >= 2;
          const isHighlightedByFile = highlightedBlockIds.has(block.id);
          const isDimmed = highlightedFileName !== null && !isHighlightedByFile;
          const isRecentlyAffected = pulseActive && lastAffectedSet.has(block.id);
          const isSelected = selectedBlock?.id === block.id;

          let cardStyle = 'border-slate-800 bg-slate-950/80 text-slate-500';
          if (!isFree && !isShared) {
            cardStyle = 'border-sky-500/50 bg-sky-950/50 text-sky-100';
          } else if (isShared) {
            cardStyle = 'border-violet-500/60 bg-violet-950/55 text-violet-100';
          }

          const highlightRing = isHighlightedByFile
            ? 'ring-2 ring-amber-400 ring-offset-2 ring-offset-slate-900 scale-[1.03] z-10'
            : isSelected
              ? 'ring-2 ring-slate-200'
              : '';

          const ownerNames = block.owners
            .map((ownerId) => inodeMap.get(ownerId)?.name ?? `#${ownerId}`)
            .join(', ');

          return (
            <button
              key={block.id}
              type="button"
              onClick={() => setSelectedBlockId(block.id === selectedBlockId ? null : block.id)}
              title={
                isFree
                  ? `Bloco físico #${block.id} — LIVRE (bitmap = 0)`
                  : `Bloco físico #${block.id} | refCount=${block.refCount} | dado="${block.data}" | owners: ${ownerNames}`
              }
              className={`relative flex min-h-[76px] flex-col justify-between rounded-lg border p-2 text-left transition-all duration-200 ${cardStyle} ${highlightRing} ${
                isDimmed ? 'opacity-30' : 'opacity-100'
              } ${isRecentlyAffected ? 'animate-block-flash' : ''}`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="font-mono text-[11px] font-bold opacity-85">#{block.id}</span>
                <span
                  className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                    isFree
                      ? 'bg-slate-800 text-slate-500'
                      : isShared
                        ? 'bg-violet-500/30 text-violet-200'
                        : 'bg-sky-500/30 text-sky-200'
                  }`}
                >
                  ref:{block.refCount}
                </span>
              </div>

              <div className="mt-1 truncate font-mono text-[11px] font-semibold">
                {isFree ? 'LIVRE' : block.data}
              </div>

              <div className="mt-1 truncate text-[10px] opacity-75">
                {isFree ? 'bitmap: 0' : `inodes: #${block.owners.join(', #')}`}
              </div>
            </button>
          );
        })}
      </div>

      {/* Bitmap de Espaço Livre */}
      <div className="rounded-lg border border-slate-800 bg-slate-950/90 p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-xs font-bold text-slate-200">
            <Binary className="h-3.5 w-3.5 text-emerald-400" />
            Bitmap de Espaço Livre (sincronizado com o disco físico)
          </span>
          <span className="font-mono text-[11px] text-slate-400">
            0 = livre · 1 = ocupado
          </span>
        </div>

        <div className="mt-2 flex flex-wrap gap-1">
          {bitmap.map((bit, idx) => {
            const isHighlighted = highlightedBlockIds.has(idx);
            const isShared = blocks[idx]?.refCount >= 2;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => setSelectedBlockId(idx === selectedBlockId ? null : idx)}
                title={`bitmap[${idx}] = ${bit} (${bit === 0 ? 'Livre' : 'Ocupado'})`}
                className={`flex h-7 w-7 flex-col items-center justify-center rounded border font-mono text-[11px] font-bold transition ${
                  bit === 0
                    ? 'border-slate-800 bg-slate-900 text-slate-500'
                    : isShared
                      ? 'border-violet-500/60 bg-violet-500/20 text-violet-200'
                      : 'border-sky-500/60 bg-sky-500/20 text-sky-200'
                } ${isHighlighted ? 'ring-2 ring-amber-400' : ''}`}
              >
                <span className="leading-none">{bit}</span>
                <span className="text-[8px] font-normal opacity-60 leading-none">{idx}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Inspetor rápido de bloco selecionado */}
      {selectedBlock && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-700 bg-slate-800/60 px-3 py-2 text-xs text-slate-200">
          <div className="flex items-center gap-2">
            <Info className="h-4 w-4 text-sky-400 shrink-0" />
            <span>
              <strong>Bloco Físico #{selectedBlock.id}</strong> — Status:{' '}
              <code className="text-sky-300">{selectedBlock.status}</code> ·{' '}
              <code>refCount = {selectedBlock.refCount}</code> · Dado:{' '}
              <code className="text-amber-300">
                {selectedBlock.data || '(vazio)'}
              </code>
            </span>
          </div>
          <div className="text-slate-300">
            Owners:{' '}
            {selectedBlock.owners.length > 0
              ? selectedBlock.owners
                  .map((id) => {
                    const inode = inodeMap.get(id);
                    return inode ? `#${id} (${inode.name})` : `#${id}`;
                  })
                  .join(', ')
              : 'nenhum'}
          </div>
        </div>
      )}
    </section>
  );
};
