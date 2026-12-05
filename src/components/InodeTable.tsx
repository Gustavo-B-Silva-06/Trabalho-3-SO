import React from 'react';
import { FileText, GitBranch } from 'lucide-react';
import { Block, Inode } from '../engine/types';

interface InodeTableProps {
  inodes: Inode[];
  blocks: Block[];
  blockSizeKB: number;
  selectedFileName: string | null;
  hoveredFileName: string | null;
  onSelectFile: (fileName: string | null) => void;
  onHoverFile: (fileName: string | null) => void;
}

export const InodeTable: React.FC<InodeTableProps> = ({
  inodes,
  blocks,
  blockSizeKB,
  selectedFileName,
  hoveredFileName,
  onSelectFile,
  onHoverFile,
}) => {
  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900/90 p-4">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-sm font-bold text-slate-100">
          <FileText className="h-4 w-4 text-sky-400" />
          Tabela de Arquivos / Inodes
        </h2>
        <span className="text-xs text-slate-400">{inodes.length} arquivo(s)</span>
      </div>

      {inodes.length === 0 ? (
        <div className="mt-3 rounded-lg border border-dashed border-slate-800 bg-slate-950/60 p-6 text-center text-xs text-slate-500">
          Nenhum arquivo criado no volume. Crie um arquivo ou execute um dos 3 cenários à esquerda.
        </div>
      ) : (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                <th className="py-2 pr-2 font-semibold">Inode</th>
                <th className="py-2 px-2 font-semibold">Arquivo / Origem</th>
                <th className="py-2 px-2 font-semibold">Ponteiros Físicos</th>
                <th className="py-2 pl-2 text-right font-semibold">Lógico / Excl.</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {inodes.map((inode) => {
                const exclusiveCount = inode.blockPointers.filter(
                  (blockId) => blocks[blockId]?.refCount === 1
                ).length;

                const isSelected = selectedFileName === inode.name;
                const isHovered = hoveredFileName === inode.name;

                return (
                  <tr
                    key={inode.inodeId}
                    onMouseEnter={() => onHoverFile(inode.name)}
                    onMouseLeave={() => onHoverFile(null)}
                    onClick={() => onSelectFile(isSelected ? null : inode.name)}
                    className={`cursor-pointer transition ${
                      isSelected
                        ? 'bg-amber-500/15'
                        : isHovered
                          ? 'bg-slate-800/80'
                          : 'hover:bg-slate-800/50'
                    }`}
                  >
                    <td className="py-2.5 pr-2 align-top font-mono font-bold text-sky-300">
                      #{inode.inodeId}
                    </td>

                    <td className="py-2.5 px-2 align-top">
                      <div className="font-semibold text-slate-100">{inode.name}</div>
                      {inode.clonedFrom ? (
                        <div className="mt-0.5 inline-flex items-center gap-1 rounded bg-violet-500/15 px-1.5 py-0.5 text-[10px] font-medium text-violet-300">
                          <GitBranch className="h-2.5 w-2.5" />
                          clone de {inode.clonedFrom}
                        </div>
                      ) : (
                        <div className="mt-0.5 text-[10px] text-slate-500">
                          original · passo #{inode.createdAtStep}
                        </div>
                      )}
                    </td>

                    <td className="py-2.5 px-2 align-top">
                      <div className="flex flex-wrap gap-1 font-mono text-[11px]">
                        {inode.blockPointers.map((blockId, logicalIdx) => {
                          const isShared = (blocks[blockId]?.refCount ?? 0) >= 2;
                          return (
                            <span
                              key={`${inode.inodeId}-${logicalIdx}-${blockId}`}
                              title={`Bloco lógico ${logicalIdx} → Bloco físico #${blockId} (${
                                isShared ? 'compartilhado' : 'exclusivo'
                              })`}
                              className={`rounded px-1.5 py-0.5 font-semibold ${
                                isShared
                                  ? 'bg-violet-500/20 text-violet-200 ring-1 ring-violet-500/30'
                                  : 'bg-sky-500/20 text-sky-200 ring-1 ring-sky-500/30'
                              }`}
                            >
                              {blockId}
                            </span>
                          );
                        })}
                      </div>
                    </td>

                    <td className="py-2.5 pl-2 align-top text-right whitespace-nowrap">
                      <div className="font-semibold text-slate-200">
                        {inode.sizeBlocks} bl ({inode.sizeBlocks * blockSizeKB} KB)
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {exclusiveCount} exclusivo(s)
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};
