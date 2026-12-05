export type BlockStatus = 'free' | 'allocated';

export interface Block {
  /** Endereço físico do bloco no SSD (0 .. totalBlocks - 1) */
  id: number;
  /** Estado atual do bloco físico */
  status: BlockStatus;
  /** Contador de referências (quantos inodes/arquivos apontam para este bloco) */
  refCount: number;
  /** Etiqueta curta ou conteúdo textual armazenado no bloco */
  data: string;
  /** IDs dos inodes (como string, ex.: "101") que referenciam este bloco */
  owners: string[];
}

export interface Inode {
  /** Identificador único do inode (iniciando em 101) */
  inodeId: number;
  /** Nome do arquivo no diretório raiz simulado */
  name: string;
  /** Tamanho lógico do arquivo em blocos */
  sizeBlocks: number;
  /** Lista ordenada de endereços físicos dos blocos que compõem o arquivo */
  blockPointers: number[];
  /** Nome do arquivo de origem, caso tenha sido criado via clonagem APFS */
  clonedFrom: string | null;
  /** Número do passo da simulação em que o inode foi criado */
  createdAtStep: number;
}

export type OperationType = 'INIT' | 'CREATE' | 'CLONE' | 'MODIFY' | 'DELETE' | 'ERROR';

export type APFSErrorCode = 'ENOSPC' | 'EINVAL' | 'EEXIST' | 'ENOENT' | 'ERANGE';

export interface StepLog {
  /** Número sequencial do passo registrado */
  step: number;
  /** Horário formatado da operação */
  timestamp: string;
  /** Tipo da operação executada */
  operation: OperationType;
  /** Resumo curto da operação */
  title: string;
  /** Micro-etapas internas executadas sobre bitmap, blocos e tabela de inodes */
  details: string[];
  /** Blocos físicos envolvidos/modificados nesta operação */
  affectedBlocks: number[];
  /** Indica se a operação foi concluída com sucesso */
  success: boolean;
  /** Código POSIX/APFS de erro, quando aplicável */
  errorCode?: APFSErrorCode;
}

export interface VolumeConfig {
  /** Quantidade total de blocos físicos no volume (8 a 64) */
  totalBlocks: number;
  /** Tamanho de cada bloco físico em KB (ex.: 4, 8, 16) */
  blockSizeKB: number;
}

export interface VolumeMetrics {
  totalBlocks: number;
  usedPhysicalBlocks: number;
  freePhysicalBlocks: number;
  totalPhysicalKB: number;
  usedPhysicalKB: number;
  logicalBlocks: number;
  logicalKB: number;
  savedBlocks: number;
  savedKB: number;
  savingsPercent: number;
  sharedBlocksCount: number;
  exclusiveBlocksCount: number;
  fileCount: number;
}

export interface APFSState {
  config: VolumeConfig;
  blocks: Block[];
  /** Bitmap sincronizado com o disco físico: 0 = livre, 1 = ocupado */
  bitmap: number[];
  inodes: Inode[];
  logs: StepLog[];
  stepCount: number;
  nextInodeId: number;
  /** Blocos afetados na última operação (para realce visual) */
  lastAffectedBlocks: number[];
  /** Contador monotônico para acionar animações de destaque na UI */
  lastOperationId: number;
  metrics: VolumeMetrics;
}

export interface OperationResult {
  ok: boolean;
  state: APFSState;
  log: StepLog;
  error?: {
    code: APFSErrorCode;
    message: string;
  };
}

export type ScenarioAction =
  | { type: 'RESET'; config: VolumeConfig; description: string }
  | { type: 'CREATE'; name: string; sizeBlocks: number; initialData: string; description: string }
  | { type: 'CLONE'; sourceName: string; cloneName: string; description: string }
  | { type: 'MODIFY'; fileName: string; logicalBlockIndex: number; newData: string; description: string }
  | { type: 'DELETE'; fileName: string; description: string };

export interface ScenarioDefinition {
  id: string;
  shortTitle: string;
  title: string;
  badge: string;
  summary: string;
  expectedOutcome: string;
  actions: ScenarioAction[];
}
