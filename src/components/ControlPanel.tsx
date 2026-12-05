import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  FilePlus2,
  Pencil,
  Play,
  RotateCcw,
  Settings2,
  StepForward,
  Trash2,
  AlertTriangle,
} from 'lucide-react';
import {
  ALLOWED_BLOCK_SIZES_KB,
  MAX_BLOCKS,
  MIN_BLOCKS,
} from '../engine/apfsEngine';
import { SCENARIOS } from '../engine/scenarios';
import { Inode, ScenarioDefinition, VolumeConfig } from '../engine/types';

export interface ActiveStepScenario {
  scenario: ScenarioDefinition;
  nextActionIndex: number;
}

interface ControlPanelProps {
  config: VolumeConfig;
  inodes: Inode[];
  lastError: { code: string; message: string } | null;
  activeStepScenario: ActiveStepScenario | null;
  onResetVolume: (config: VolumeConfig) => void;
  onCreateFile: (name: string, sizeBlocks: number, initialData: string) => void;
  onCloneFile: (sourceName: string, cloneName: string) => void;
  onModifyBlock: (fileName: string, logicalIndex: number, newData: string) => void;
  onDeleteFile: (fileName: string) => void;
  onRunFullScenario: (scenario: ScenarioDefinition) => void;
  onStartStepScenario: (scenario: ScenarioDefinition) => void;
  onAdvanceStepScenario: () => void;
  onCancelStepScenario: () => void;
}

type ActionTab = 'create' | 'clone' | 'modify' | 'delete';

export const ControlPanel: React.FC<ControlPanelProps> = ({
  config,
  inodes,
  lastError,
  activeStepScenario,
  onResetVolume,
  onCreateFile,
  onCloneFile,
  onModifyBlock,
  onDeleteFile,
  onRunFullScenario,
  onStartStepScenario,
  onAdvanceStepScenario,
  onCancelStepScenario,
}) => {
  // Volume config form
  const [totalBlocksInput, setTotalBlocksInput] = useState<number>(config.totalBlocks);
  const [blockSizeInput, setBlockSizeInput] = useState<number>(config.blockSizeKB);

  // Sync local volume inputs when config changes externally (e.g., scenario reset)
  React.useEffect(() => {
    setTotalBlocksInput(config.totalBlocks);
    setBlockSizeInput(config.blockSizeKB);
  }, [config.totalBlocks, config.blockSizeKB]);

  // Action tabs
  const [activeTab, setActiveTab] = useState<ActionTab>('create');

  // Create form
  const [createName, setCreateName] = useState('documento.txt');
  const [createSize, setCreateSize] = useState('4');
  const [createData, setCreateData] = useState('doc-v1');

  // Clone form
  const [cloneSource, setCloneSource] = useState('');
  const [cloneName, setCloneName] = useState('');

  // Modify form
  const [modifyFile, setModifyFile] = useState('');
  const [modifyIndex, setModifyIndex] = useState('0');
  const [modifyData, setModifyData] = useState('edit-v2');

  // Delete form
  const [deleteTarget, setDeleteTarget] = useState('');

  // Keep file selectors synced with available inodes
  const effectiveCloneSource = useMemo(() => {
    if (inodes.some((i) => i.name === cloneSource)) return cloneSource;
    return inodes[0]?.name ?? '';
  }, [inodes, cloneSource]);

  const effectiveModifyFile = useMemo(() => {
    if (inodes.some((i) => i.name === modifyFile)) return modifyFile;
    return inodes[0]?.name ?? '';
  }, [inodes, modifyFile]);

  const effectiveDeleteTarget = useMemo(() => {
    if (inodes.some((i) => i.name === deleteTarget)) return deleteTarget;
    return inodes[0]?.name ?? '';
  }, [inodes, deleteTarget]);

  const selectedModifyInode = inodes.find((i) => i.name === effectiveModifyFile);

  const handleApplyVolume = (e: React.FormEvent) => {
    e.preventDefault();
    onResetVolume({
      totalBlocks: Number(totalBlocksInput),
      blockSizeKB: Number(blockSizeInput),
    });
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedSize = createSize.trim() === '' ? Number.NaN : Number(createSize);
    onCreateFile(createName, parsedSize, createData);
  };

  const handleCloneSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onCloneFile(effectiveCloneSource, cloneName);
    setCloneName('');
  };

  const handleModifySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedIndex = modifyIndex.trim() === '' ? Number.NaN : Number(modifyIndex);
    onModifyBlock(effectiveModifyFile, parsedIndex, modifyData);
  };

  const handleDeleteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onDeleteFile(effectiveDeleteTarget);
  };

  return (
    <aside className="flex flex-col gap-4">
      {/* Alerta de erro controlado do motor */}
      {lastError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/40 bg-rose-950/50 p-3 text-xs text-rose-200 shadow-sm"
        >
          <div className="flex items-center gap-2 font-bold text-rose-300">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>Erro {lastError.code}</span>
          </div>
          <p className="mt-1 leading-relaxed">{lastError.message}</p>
        </div>
      )}

      {/* 1. Configuração do Volume */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-4">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-bold text-slate-100">
            <Settings2 className="h-4 w-4 text-sky-400" />
            Parâmetros do Volume APFS
          </h2>
          <span className="text-xs text-slate-400">
            {totalBlocksInput * blockSizeInput} KB
          </span>
        </div>

        <form onSubmit={handleApplyVolume} className="mt-3 space-y-3">
          <div>
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="total-blocks" className="font-medium text-slate-300">
                Total de Blocos Físicos
              </label>
              <span className="font-mono font-bold text-sky-300">{totalBlocksInput}</span>
            </div>
            <input
              id="total-blocks"
              type="range"
              min={MIN_BLOCKS}
              max={MAX_BLOCKS}
              step={1}
              value={totalBlocksInput}
              onChange={(e) => setTotalBlocksInput(Number(e.target.value))}
              className="mt-1.5 w-full accent-sky-500"
            />
            <div className="flex justify-between text-[11px] text-slate-500">
              <span>{MIN_BLOCKS} blocos</span>
              <span>32 (padrão)</span>
              <span>{MAX_BLOCKS} blocos</span>
            </div>
          </div>

          <div>
            <span className="block text-xs font-medium text-slate-300">
              Tamanho do Bloco (KB)
            </span>
            <div className="mt-1.5 grid grid-cols-3 gap-2">
              {ALLOWED_BLOCK_SIZES_KB.map((kb) => (
                <button
                  key={kb}
                  type="button"
                  onClick={() => setBlockSizeInput(kb)}
                  className={`rounded-lg border px-2 py-1.5 text-xs font-semibold transition ${
                    blockSizeInput === kb
                      ? 'border-sky-500 bg-sky-500/20 text-sky-200'
                      : 'border-slate-700 bg-slate-800/70 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  {kb} KB
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-100 ring-1 ring-slate-700 transition hover:bg-slate-700"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Aplicar / Reiniciar Volume
          </button>
        </form>
      </div>

      {/* 2. Operações Livres no Motor */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-4">
        <h2 className="text-sm font-bold text-slate-100">Operações no Sistema de Arquivos</h2>

        <div className="mt-3 grid grid-cols-4 gap-1 rounded-lg bg-slate-950 p-1">
          {(
            [
              { id: 'create', label: 'Criar', icon: FilePlus2 },
              { id: 'clone', label: 'Clonar', icon: Copy },
              { id: 'modify', label: 'Editar', icon: Pencil },
              { id: 'delete', label: 'Excluir', icon: Trash2 },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`flex flex-col items-center justify-center gap-1 rounded-md py-1.5 text-[11px] font-semibold transition ${
                activeTab === id
                  ? 'bg-sky-500/20 text-sky-200 ring-1 ring-sky-500/40'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>

        {/* Form: Criar Arquivo */}
        {activeTab === 'create' && (
          <form onSubmit={handleCreateSubmit} className="mt-3 space-y-2.5">
            <div>
              <label className="block text-xs text-slate-300">Nome do arquivo</label>
              <input
                type="text"
                value={createName}
                onChange={(e) => setCreateName(e.target.value)}
                placeholder="ex.: relatorio.txt"
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs text-slate-300">Blocos</label>
                <input
                  type="number"
                  value={createSize}
                  onChange={(e) => setCreateSize(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300">Prefixo dos dados</label>
                <input
                  type="text"
                  value={createData}
                  onChange={(e) => setCreateData(e.target.value)}
                  placeholder="ex.: v1"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                />
              </div>
            </div>
            <button
              type="submit"
              className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-sky-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-sky-500"
            >
              <FilePlus2 className="h-3.5 w-3.5" />
              Criar Arquivo
            </button>
          </form>
        )}

        {/* Form: Clonar Arquivo */}
        {activeTab === 'clone' && (
          <form onSubmit={handleCloneSubmit} className="mt-3 space-y-2.5">
            <div>
              <label className="block text-xs text-slate-300">Arquivo de origem</label>
              <select
                value={effectiveCloneSource}
                onChange={(e) => setCloneSource(e.target.value)}
                disabled={inodes.length === 0}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 focus:border-violet-500 focus:outline-none disabled:opacity-50"
              >
                {inodes.length === 0 ? (
                  <option value="">Nenhum arquivo no volume</option>
                ) : (
                  inodes.map((inode) => (
                    <option key={inode.inodeId} value={inode.name}>
                      #{inode.inodeId} — {inode.name} ({inode.sizeBlocks} bl)
                    </option>
                  ))
                )}
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-300">Nome do clone</label>
              <input
                type="text"
                value={cloneName}
                onChange={(e) => setCloneName(e.target.value)}
                placeholder="ex.: relatorio_v2.txt"
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 focus:border-violet-500 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={inodes.length === 0}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-violet-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Copy className="h-3.5 w-3.5" />
              Clonar (0 blocos físicos)
            </button>
          </form>
        )}

        {/* Form: Editar Bloco */}
        {activeTab === 'modify' && (
          <form onSubmit={handleModifySubmit} className="mt-3 space-y-2.5">
            <div>
              <label className="block text-xs text-slate-300">Arquivo alvo</label>
              <select
                value={effectiveModifyFile}
                onChange={(e) => setModifyFile(e.target.value)}
                disabled={inodes.length === 0}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 focus:border-amber-500 focus:outline-none disabled:opacity-50"
              >
                {inodes.length === 0 ? (
                  <option value="">Nenhum arquivo no volume</option>
                ) : (
                  inodes.map((inode) => (
                    <option key={inode.inodeId} value={inode.name}>
                      #{inode.inodeId} — {inode.name} (0..{inode.sizeBlocks - 1})
                    </option>
                  ))
                )}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs text-slate-300">
                  Índice lógico{' '}
                  {selectedModifyInode ? `(0..${selectedModifyInode.sizeBlocks - 1})` : ''}
                </label>
                <input
                  type="number"
                  value={modifyIndex}
                  onChange={(e) => setModifyIndex(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300">Novo dado</label>
                <input
                  type="text"
                  value={modifyData}
                  onChange={(e) => setModifyData(e.target.value)}
                  placeholder="ex.: v2-edit"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 focus:border-amber-500 focus:outline-none"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={inodes.length === 0}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-amber-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-amber-500 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Pencil className="h-3.5 w-3.5" />
              Editar Bloco (Disparar CoW)
            </button>
          </form>
        )}

        {/* Form: Excluir Arquivo */}
        {activeTab === 'delete' && (
          <form onSubmit={handleDeleteSubmit} className="mt-3 space-y-2.5">
            <div>
              <label className="block text-xs text-slate-300">Arquivo a excluir</label>
              <select
                value={effectiveDeleteTarget}
                onChange={(e) => setDeleteTarget(e.target.value)}
                disabled={inodes.length === 0}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 focus:border-rose-500 focus:outline-none disabled:opacity-50"
              >
                {inodes.length === 0 ? (
                  <option value="">Nenhum arquivo no volume</option>
                ) : (
                  inodes.map((inode) => (
                    <option key={inode.inodeId} value={inode.name}>
                      #{inode.inodeId} — {inode.name}
                    </option>
                  ))
                )}
              </select>
            </div>
            <button
              type="submit"
              disabled={inodes.length === 0}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-rose-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-rose-500 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Excluir Arquivo
            </button>
          </form>
        )}
      </div>

      {/* 3. Cenários de Teste Prontos */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-100">Cenários de Teste (Reproduzíveis)</h2>
          <span className="text-[11px] text-slate-400">Motor real</span>
        </div>

        {/* Barra de controle quando um cenário está em modo Passo a Passo */}
        {activeStepScenario && (
          <div className="mt-3 rounded-lg border border-emerald-500/40 bg-emerald-950/35 p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-emerald-300">
                Modo Passo a Passo: {activeStepScenario.scenario.shortTitle}
              </span>
              <span className="font-mono text-[11px] text-emerald-200">
                {activeStepScenario.nextActionIndex}/{activeStepScenario.scenario.actions.length}
              </span>
            </div>

            {activeStepScenario.nextActionIndex < activeStepScenario.scenario.actions.length ? (
              <>
                <p className="mt-1.5 text-xs text-slate-200 leading-snug">
                  <strong className="text-emerald-300">Próximo:</strong>{' '}
                  {activeStepScenario.scenario.actions[activeStepScenario.nextActionIndex].description}
                </p>
                <div className="mt-2.5 flex gap-2">
                  <button
                    type="button"
                    onClick={onAdvanceStepScenario}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-md bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-500"
                  >
                    <StepForward className="h-3.5 w-3.5" />
                    Executar Passo {activeStepScenario.nextActionIndex + 1}
                  </button>
                  <button
                    type="button"
                    onClick={onCancelStepScenario}
                    className="rounded-md bg-slate-800 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-slate-700"
                  >
                    Fechar
                  </button>
                </div>
              </>
            ) : (
              <div className="mt-1.5 space-y-2">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                  <CheckCircle2 className="h-4 w-4" />
                  Cenário concluído!
                </p>
                <p className="text-[11px] text-slate-300 leading-snug">
                  {activeStepScenario.scenario.expectedOutcome}
                </p>
                <button
                  type="button"
                  onClick={onCancelStepScenario}
                  className="w-full rounded-md bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
                >
                  Encerrar guia
                </button>
              </div>
            )}
          </div>
        )}

        <div className="mt-3 space-y-2.5">
          {SCENARIOS.map((scenario) => (
            <div
              key={scenario.id}
              className="rounded-lg border border-slate-800 bg-slate-950/70 p-3 transition hover:border-slate-700"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-100">
                  {scenario.shortTitle}: {scenario.title}
                </span>
                <span className="shrink-0 rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                  {scenario.badge}
                </span>
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
                {scenario.summary}
              </p>
              <div className="mt-2.5 flex gap-2">
                <button
                  type="button"
                  onClick={() => onStartStepScenario(scenario)}
                  className="flex flex-1 items-center justify-center gap-1 rounded-md border border-emerald-500/40 bg-emerald-500/10 px-2 py-1.5 text-[11px] font-semibold text-emerald-300 transition hover:bg-emerald-500/20"
                >
                  <StepForward className="h-3.5 w-3.5" />
                  Passo a Passo
                </button>
                <button
                  type="button"
                  onClick={() => onRunFullScenario(scenario)}
                  className="flex flex-1 items-center justify-center gap-1 rounded-md bg-slate-800 px-2 py-1.5 text-[11px] font-semibold text-slate-200 transition hover:bg-slate-700"
                >
                  <Play className="h-3 w-3" />
                  Executar Tudo
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
};
