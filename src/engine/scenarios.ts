import { APFSEngine } from './apfsEngine';
import { OperationResult, ScenarioAction, ScenarioDefinition } from './types';

export const SCENARIOS: ScenarioDefinition[] = [
  {
    id: 'scenario-1-normal',
    shortTitle: 'Cenário 1',
    title: 'Funcionamento Normal (Clone + CoW)',
    badge: '32 blocos × 4 KB',
    summary:
      'Cria relatorio.txt (4 blocos), gera o clone relatorio_v2.txt com custo físico zero e edita apenas o bloco lógico 1 do clone, disparando Copy-on-Write de 1 único bloco.',
    expectedOutcome:
      'Espaço lógico = 8 blocos (32 KB), mas apenas 5 blocos físicos ocupados (20 KB) — economia de 3 blocos (37,5%). relatorio.txt permanece totalmente intacto.',
    actions: [
      {
        type: 'RESET',
        config: { totalBlocks: 32, blockSizeKB: 4 },
        description: 'Reinicia o volume APFS padrão (32 blocos de 4 KB = 128 KB).',
      },
      {
        type: 'CREATE',
        name: 'relatorio.txt',
        sizeBlocks: 4,
        initialData: 'rel-v1',
        description: 'Cria "relatorio.txt" alocando 4 blocos físicos (#0 a #3) com refCount = 1.',
      },
      {
        type: 'CLONE',
        sourceName: 'relatorio.txt',
        cloneName: 'relatorio_v2.txt',
        description:
          'Clona "relatorio.txt" para "relatorio_v2.txt" (0 blocos extras; refCount sobe para 2).',
      },
      {
        type: 'MODIFY',
        fileName: 'relatorio_v2.txt',
        logicalBlockIndex: 1,
        newData: 'rel-v2-ed',
        description:
          'Edita bloco lógico 1 de "relatorio_v2.txt" → dispara CoW (aloca apenas bloco #4; bloco #1 continua intacto para "relatorio.txt").',
      },
    ],
  },
  {
    id: 'scenario-2-lifecycle',
    shortTitle: 'Cenário 2',
    title: 'Parâmetros (16 KB) e Ciclo de Vida',
    badge: '32 blocos × 16 KB',
    summary:
      'Configura blocos de 16 KB, cria video.mov (5 blocos), gera 2 clones, edita blocos distintos em cada arquivo e exclui video.mov original.',
    expectedOutcome:
      'Ao excluir video.mov, apenas seu bloco exclusivo (refCount 1 → 0) é devolvido ao bitmap; os blocos compartilhados com os clones (refCount > 0) permanecem preservados.',
    actions: [
      {
        type: 'RESET',
        config: { totalBlocks: 32, blockSizeKB: 16 },
        description: 'Ajusta o volume para 32 blocos de 16 KB (512 KB totais).',
      },
      {
        type: 'CREATE',
        name: 'video.mov',
        sizeBlocks: 5,
        initialData: 'vid-raw',
        description: 'Cria "video.mov" (5 blocos = 80 KB) nos blocos físicos #0 a #4.',
      },
      {
        type: 'CLONE',
        sourceName: 'video.mov',
        cloneName: 'video_corteA.mov',
        description: 'Gera 1º clone "video_corteA.mov" (0 blocos extras; refCount = 2).',
      },
      {
        type: 'CLONE',
        sourceName: 'video.mov',
        cloneName: 'video_corteB.mov',
        description: 'Gera 2º clone "video_corteB.mov" (0 blocos extras; refCount = 3).',
      },
      {
        type: 'MODIFY',
        fileName: 'video_corteA.mov',
        logicalBlockIndex: 0,
        newData: 'corteA-b0',
        description: 'Edita bloco lógico 0 de "video_corteA.mov" (CoW → bloco #5).',
      },
      {
        type: 'MODIFY',
        fileName: 'video_corteB.mov',
        logicalBlockIndex: 4,
        newData: 'corteB-b4',
        description: 'Edita bloco lógico 4 de "video_corteB.mov" (CoW → bloco #6).',
      },
      {
        type: 'MODIFY',
        fileName: 'video.mov',
        logicalBlockIndex: 2,
        newData: 'vid-meta',
        description:
          'Edita bloco lógico 2 do original "video.mov" (CoW → bloco exclusivo #7 com refCount = 1).',
      },
      {
        type: 'DELETE',
        fileName: 'video.mov',
        description:
          'Exclui "video.mov": libera o bloco exclusivo #7 no bitmap e preserva #0, #1, #3 e #4 (refCount > 0) para os clones.',
      },
    ],
  },
  {
    id: 'scenario-3-enospc',
    shortTitle: 'Cenário 3',
    title: 'Situação Limite (ENOSPC em CoW)',
    badge: '10 blocos × 4 KB',
    summary:
      'Volume reduzido (10 blocos), cria base.bin (6 blocos) e 3 clones (24 blocos lógicos em 10 físicos!). Esgota os 4 blocos livres com edições CoW e tenta uma 5ª edição.',
    expectedOutcome:
      'A 5ª edição dispara erro controlado ENOSPC no Copy-on-Write, abortando atomicamente sem corromper nenhum arquivo ou ponteiro.',
    actions: [
      {
        type: 'RESET',
        config: { totalBlocks: 10, blockSizeKB: 4 },
        description: 'Configura volume pequeno de 10 blocos × 4 KB (40 KB físicos).',
      },
      {
        type: 'CREATE',
        name: 'base.bin',
        sizeBlocks: 6,
        initialData: 'base-v1',
        description: 'Cria "base.bin" (6 blocos: #0 a #5). Restam 4 blocos livres.',
      },
      {
        type: 'CLONE',
        sourceName: 'base.bin',
        cloneName: 'clone_1.bin',
        description: 'Cria 1º clone "clone_1.bin" (lógico: 12 blocos, físico: 6 blocos).',
      },
      {
        type: 'CLONE',
        sourceName: 'base.bin',
        cloneName: 'clone_2.bin',
        description: 'Cria 2º clone "clone_2.bin" (lógico: 18 blocos, físico: 6 blocos).',
      },
      {
        type: 'CLONE',
        sourceName: 'base.bin',
        cloneName: 'clone_3.bin',
        description:
          'Cria 3º clone "clone_3.bin" (24 blocos lógicos cabendo em um disco de 10 blocos!).',
      },
      {
        type: 'MODIFY',
        fileName: 'clone_1.bin',
        logicalBlockIndex: 0,
        newData: 'c1-mod0',
        description: '1ª edição CoW em "clone_1.bin" [bloco 0] → consome bloco #6 (3 livres).',
      },
      {
        type: 'MODIFY',
        fileName: 'clone_2.bin',
        logicalBlockIndex: 1,
        newData: 'c2-mod1',
        description: '2ª edição CoW em "clone_2.bin" [bloco 1] → consome bloco #7 (2 livres).',
      },
      {
        type: 'MODIFY',
        fileName: 'clone_3.bin',
        logicalBlockIndex: 2,
        newData: 'c3-mod2',
        description: '3ª edição CoW em "clone_3.bin" [bloco 2] → consome bloco #8 (1 livre).',
      },
      {
        type: 'MODIFY',
        fileName: 'clone_1.bin',
        logicalBlockIndex: 3,
        newData: 'c1-mod3',
        description: '4ª edição CoW em "clone_1.bin" [bloco 3] → consome bloco #9 (0 livres — disco 100% cheio!).',
      },
      {
        type: 'MODIFY',
        fileName: 'clone_2.bin',
        logicalBlockIndex: 4,
        newData: 'c2-fail',
        description:
          '5ª edição CoW em "clone_2.bin" [bloco 4] → dispara ENOSPC controlado sem corromper o volume.',
      },
    ],
  },
];

/**
 * Executa uma única ação de cenário diretamente sobre a instância real do APFSEngine.
 */
export function executeScenarioAction(
  engine: APFSEngine,
  action: ScenarioAction
): OperationResult {
  switch (action.type) {
    case 'RESET':
      return engine.resetVolume(action.config);
    case 'CREATE':
      return engine.createFile(action.name, action.sizeBlocks, action.initialData);
    case 'CLONE':
      return engine.cloneFile(action.sourceName, action.cloneName);
    case 'MODIFY':
      return engine.modifyFileBlock(action.fileName, action.logicalBlockIndex, action.newData);
    case 'DELETE':
      return engine.deleteFile(action.fileName);
  }
}

/**
 * Executa todas as ações de um cenário em sequência sobre a instância real do APFSEngine.
 */
export function runFullScenario(
  engine: APFSEngine,
  scenario: ScenarioDefinition
): OperationResult[] {
  return scenario.actions.map((action) => executeScenarioAction(engine, action));
}
