import { useEffect, useMemo, useRef, useState } from 'react';
import { HardDrive, Layers } from 'lucide-react';
import { APFSEngine } from './engine/apfsEngine';
import { executeScenarioAction, runFullScenario } from './engine/scenarios';
import { APFSState, OperationResult, ScenarioDefinition, VolumeConfig } from './engine/types';
import { MetricsBar } from './components/MetricsBar';
import { ActiveStepScenario, ControlPanel } from './components/ControlPanel';
import { DiskGrid } from './components/DiskGrid';
import { InodeTable } from './components/InodeTable';
import { ExecutionLog } from './components/ExecutionLog';

export function App() {
  // Instância única e pura do motor APFS (sem lógica de domínio em React)
  const engineRef = useRef<APFSEngine>(new APFSEngine());
  const [state, setState] = useState<APFSState>(() => engineRef.current.getState());
  const [lastError, setLastError] = useState<{ code: string; message: string } | null>(null);

  // Interatividade visual: arquivo selecionado ou sob hover para destacar blocos físicos
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const [hoveredFileName, setHoveredFileName] = useState<string | null>(null);

  // Destaque animado breve no último bloco modificado/alocado
  const [pulseActive, setPulseActive] = useState(false);

  // Guia de cenário em modo passo a passo
  const [activeStepScenario, setActiveStepScenario] = useState<ActiveStepScenario | null>(null);

  useEffect(() => {
    if (state.lastAffectedBlocks.length === 0) return;
    setPulseActive(true);
    const timer = window.setTimeout(() => setPulseActive(false), 950);
    return () => window.clearTimeout(timer);
  }, [state.lastOperationId, state.lastAffectedBlocks.length]);

  const applyResult = (result: OperationResult) => {
    setState(result.state);
    if (result.ok) {
      setLastError(null);
    } else if (result.error) {
      setLastError(result.error);
    }

    // Limpa seleção se o arquivo selecionado não existir mais
    if (
      selectedFileName &&
      !result.state.inodes.some((inode) => inode.name === selectedFileName)
    ) {
      setSelectedFileName(null);
    }
  };

  const handleResetVolume = (config: VolumeConfig) => {
    setActiveStepScenario(null);
    setSelectedFileName(null);
    setHoveredFileName(null);
    applyResult(engineRef.current.resetVolume(config));
  };

  const handleCreateFile = (name: string, sizeBlocks: number, initialData: string) => {
    applyResult(engineRef.current.createFile(name, sizeBlocks, initialData));
  };

  const handleCloneFile = (sourceName: string, cloneName: string) => {
    applyResult(engineRef.current.cloneFile(sourceName, cloneName));
  };

  const handleModifyBlock = (fileName: string, logicalIndex: number, newData: string) => {
    applyResult(engineRef.current.modifyFileBlock(fileName, logicalIndex, newData));
  };

  const handleDeleteFile = (fileName: string) => {
    applyResult(engineRef.current.deleteFile(fileName));
  };

  const handleRunFullScenario = (scenario: ScenarioDefinition) => {
    setActiveStepScenario(null);
    setSelectedFileName(null);
    setHoveredFileName(null);
    const results = runFullScenario(engineRef.current, scenario);
    const lastResult = results[results.length - 1];
    if (lastResult) {
      applyResult(lastResult);
    }
  };

  const handleStartStepScenario = (scenario: ScenarioDefinition) => {
    setSelectedFileName(null);
    setHoveredFileName(null);
    // Executa imediatamente o passo 0 (RESET do volume do cenário) e prepara o passo 1
    const firstAction = scenario.actions[0];
    if (firstAction) {
      const result = executeScenarioAction(engineRef.current, firstAction);
      applyResult(result);
      setActiveStepScenario({
        scenario,
        nextActionIndex: 1,
      });
    }
  };

  const handleAdvanceStepScenario = () => {
    if (!activeStepScenario) return;
    const { scenario, nextActionIndex } = activeStepScenario;
    if (nextActionIndex >= scenario.actions.length) return;

    const action = scenario.actions[nextActionIndex];
    const result = executeScenarioAction(engineRef.current, action);
    applyResult(result);
    setActiveStepScenario({
      scenario,
      nextActionIndex: nextActionIndex + 1,
    });
  };

  const activeHighlightFile = hoveredFileName ?? selectedFileName;

  const highlightedBlockIds = useMemo(() => {
    if (!activeHighlightFile) return new Set<number>();
    const target = state.inodes.find((inode) => inode.name === activeHighlightFile);
    return new Set(target?.blockPointers ?? []);
  }, [activeHighlightFile, state.inodes]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Cabeçalho Institucional / Didático */}
      <header className="border-b border-slate-800/90 bg-slate-900/80 backdrop-blur">
        <div className="mx-auto flex max-w-[1600px] flex-col gap-2 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-violet-600 shadow-lg shadow-sky-500/20">
              <HardDrive className="h-5 w-5 text-white" />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-white sm:text-lg">
                Simulador APFS — Clonagem de Arquivos &amp; Copy-on-Write (CoW)
              </h1>
              <p className="text-xs text-slate-400">
                macOS Sequoia 15 (Apple Silicon) · Sistemas Operacionais · Motor Puro Client-Side
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-500/30 bg-sky-500/10 px-3 py-1 font-medium text-sky-300">
              <Layers className="h-3.5 w-3.5" />
              Volume: {state.config.totalBlocks} blocos × {state.config.blockSizeKB} KB
            </span>
            <span className="rounded-full border border-slate-700 bg-slate-800/80 px-3 py-1 font-mono text-slate-300">
              Passo #{state.stepCount}
            </span>
          </div>
        </div>
      </header>

      {/* Conteúdo Principal */}
      <main className="mx-auto max-w-[1600px] space-y-4 px-4 py-4 sm:px-6">
        {/* Barra de Métricas no Topo */}
        <MetricsBar metrics={state.metrics} blockSizeKB={state.config.blockSizeKB} />

        {/* Dashboard de 3 Colunas */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Painel Esquerdo: Controles + Cenários */}
          <div className="lg:col-span-3">
            <ControlPanel
              config={state.config}
              inodes={state.inodes}
              lastError={lastError}
              activeStepScenario={activeStepScenario}
              onResetVolume={handleResetVolume}
              onCreateFile={handleCreateFile}
              onCloneFile={handleCloneFile}
              onModifyBlock={handleModifyBlock}
              onDeleteFile={handleDeleteFile}
              onRunFullScenario={handleRunFullScenario}
              onStartStepScenario={handleStartStepScenario}
              onAdvanceStepScenario={handleAdvanceStepScenario}
              onCancelStepScenario={() => setActiveStepScenario(null)}
            />
          </div>

          {/* Painel Central: Mapa Visual do SSD + Bitmap */}
          <div className="lg:col-span-5">
            <DiskGrid
              blocks={state.blocks}
              bitmap={state.bitmap}
              inodes={state.inodes}
              blockSizeKB={state.config.blockSizeKB}
              highlightedBlockIds={highlightedBlockIds}
              highlightedFileName={activeHighlightFile}
              lastAffectedBlocks={state.lastAffectedBlocks}
              pulseActive={pulseActive}
            />
          </div>

          {/* Painel Direito: Tabela de Inodes + Log Passo a Passo */}
          <div className="flex flex-col gap-4 lg:col-span-4">
            <InodeTable
              inodes={state.inodes}
              blocks={state.blocks}
              blockSizeKB={state.config.blockSizeKB}
              selectedFileName={selectedFileName}
              hoveredFileName={hoveredFileName}
              onSelectFile={setSelectedFileName}
              onHoverFile={setHoveredFileName}
            />
            <ExecutionLog logs={state.logs} />
          </div>
        </div>
      </main>
    </div>
  );
}

export default App;
