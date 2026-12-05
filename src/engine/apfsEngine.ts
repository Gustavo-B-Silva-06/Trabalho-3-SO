import {
  APFSErrorCode,
  APFSState,
  Block,
  Inode,
  OperationResult,
  OperationType,
  StepLog,
  VolumeConfig,
  VolumeMetrics,
} from './types';

export const MIN_BLOCKS = 8;
export const MAX_BLOCKS = 64;
export const ALLOWED_BLOCK_SIZES_KB = [4, 8, 16] as const;

export const DEFAULT_CONFIG: VolumeConfig = {
  totalBlocks: 32,
  blockSizeKB: 4,
};

function formatTime(): string {
  const now = new Date();
  return now.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function createEmptyBlocks(totalBlocks: number): Block[] {
  return Array.from({ length: totalBlocks }, (_, id) => ({
    id,
    status: 'free',
    refCount: 0,
    data: '',
    owners: [],
  }));
}

function computeMetrics(config: VolumeConfig, blocks: Block[], inodes: Inode[]): VolumeMetrics {
  const totalBlocks = config.totalBlocks;
  let usedPhysicalBlocks = 0;
  let sharedBlocksCount = 0;
  let exclusiveBlocksCount = 0;

  for (const block of blocks) {
    if (block.status === 'allocated') {
      usedPhysicalBlocks += 1;
      if (block.refCount > 1) {
        sharedBlocksCount += 1;
      } else if (block.refCount === 1) {
        exclusiveBlocksCount += 1;
      }
    }
  }

  const freePhysicalBlocks = totalBlocks - usedPhysicalBlocks;
  const logicalBlocks = inodes.reduce((sum, inode) => sum + inode.sizeBlocks, 0);
  const savedBlocks = Math.max(0, logicalBlocks - usedPhysicalBlocks);
  const savingsPercent =
    logicalBlocks > 0 ? Number(((savedBlocks / logicalBlocks) * 100).toFixed(1)) : 0;

  return {
    totalBlocks,
    usedPhysicalBlocks,
    freePhysicalBlocks,
    totalPhysicalKB: totalBlocks * config.blockSizeKB,
    usedPhysicalKB: usedPhysicalBlocks * config.blockSizeKB,
    logicalBlocks,
    logicalKB: logicalBlocks * config.blockSizeKB,
    savedBlocks,
    savedKB: savedBlocks * config.blockSizeKB,
    savingsPercent,
    sharedBlocksCount,
    exclusiveBlocksCount,
    fileCount: inodes.length,
  };
}

function cloneStateSnapshot(state: APFSState): APFSState {
  return {
    config: { ...state.config },
    blocks: state.blocks.map((b) => ({ ...b, owners: [...b.owners] })),
    bitmap: [...state.bitmap],
    inodes: state.inodes.map((inode) => ({
      ...inode,
      blockPointers: [...inode.blockPointers],
    })),
    logs: state.logs.map((log) => ({
      ...log,
      details: [...log.details],
      affectedBlocks: [...log.affectedBlocks],
    })),
    stepCount: state.stepCount,
    nextInodeId: state.nextInodeId,
    lastAffectedBlocks: [...state.lastAffectedBlocks],
    lastOperationId: state.lastOperationId,
    metrics: { ...state.metrics },
  };
}

/**
 * Motor puro de simulação do APFS (Clonagem de Arquivos com Copy-on-Write).
 * Não possui nenhuma dependência de React ou de interface gráfica.
 */
export class APFSEngine {
  private state: APFSState;

  constructor(initialConfig: Partial<VolumeConfig> = {}) {
    const config = this.normalizeConfig(initialConfig);
    this.state = this.buildFreshState(config);
  }

  private normalizeConfig(partial: Partial<VolumeConfig>): VolumeConfig {
    const totalBlocks = partial.totalBlocks ?? DEFAULT_CONFIG.totalBlocks;
    const blockSizeKB = partial.blockSizeKB ?? DEFAULT_CONFIG.blockSizeKB;
    return { totalBlocks, blockSizeKB };
  }

  private buildFreshState(config: VolumeConfig): APFSState {
    const blocks = createEmptyBlocks(config.totalBlocks);
    const bitmap = Array.from({ length: config.totalBlocks }, () => 0);
    const inodes: Inode[] = [];
    const initLog: StepLog = {
      step: 1,
      timestamp: formatTime(),
      operation: 'INIT',
      title: `Volume APFS montado (${config.totalBlocks} blocos × ${config.blockSizeKB} KB = ${
        config.totalBlocks * config.blockSizeKB
      } KB)`,
      details: [
        `1. Inicializou array físico de ${config.totalBlocks} blocos com status='free' e refCount=0.`,
        `2. Inicializou bitmap de espaço livre com ${config.totalBlocks} bits zerados (0).`,
        `3. Inicializou tabela de inodes vazia (próximo Inode ID: #101).`,
      ],
      affectedBlocks: [],
      success: true,
    };

    return {
      config,
      blocks,
      bitmap,
      inodes,
      logs: [initLog],
      stepCount: 1,
      nextInodeId: 101,
      lastAffectedBlocks: [],
      lastOperationId: 1,
      metrics: computeMetrics(config, blocks, inodes),
    };
  }

  /** Retorna um snapshot imutável do estado atual do volume */
  public getState(): APFSState {
    return cloneStateSnapshot(this.state);
  }

  private appendLog(
    operation: OperationType,
    title: string,
    details: string[],
    affectedBlocks: number[],
    success: boolean,
    errorCode?: APFSErrorCode
  ): StepLog {
    this.state.stepCount += 1;
    this.state.lastOperationId += 1;
    this.state.lastAffectedBlocks = [...affectedBlocks];

    const log: StepLog = {
      step: this.state.stepCount,
      timestamp: formatTime(),
      operation,
      title,
      details,
      affectedBlocks: [...affectedBlocks],
      success,
      errorCode,
    };

    this.state.logs.push(log);
    this.state.metrics = computeMetrics(this.state.config, this.state.blocks, this.state.inodes);
    return log;
  }

  private fail(
    code: APFSErrorCode,
    title: string,
    message: string,
    extraDetails: string[] = []
  ): OperationResult {
    const details = [`Erro ${code}: ${message}`, ...extraDetails];
    const log = this.appendLog('ERROR', title, details, [], false, code);
    return {
      ok: false,
      state: this.getState(),
      log,
      error: { code, message },
    };
  }

  /**
   * 1. Configurar / Reiniciar Volume APFS
   */
  public resetVolume(partialConfig: Partial<VolumeConfig> = {}): OperationResult {
    const totalBlocks = partialConfig.totalBlocks ?? this.state.config.totalBlocks;
    const blockSizeKB = partialConfig.blockSizeKB ?? this.state.config.blockSizeKB;

    if (!Number.isInteger(totalBlocks) || totalBlocks < MIN_BLOCKS || totalBlocks > MAX_BLOCKS) {
      return this.fail(
        'EINVAL',
        'Falha ao configurar volume',
        `Quantidade de blocos inválida (${totalBlocks}). Informe um número inteiro entre ${MIN_BLOCKS} e ${MAX_BLOCKS}.`
      );
    }

    if (!Number.isFinite(blockSizeKB) || blockSizeKB <= 0) {
      return this.fail(
        'EINVAL',
        'Falha ao configurar volume',
        `Tamanho de bloco inválido (${blockSizeKB} KB). O valor deve ser maior que zero.`
      );
    }

    this.state = this.buildFreshState({ totalBlocks, blockSizeKB });
    const latestLog = this.state.logs[this.state.logs.length - 1];
    return {
      ok: true,
      state: this.getState(),
      log: { ...latestLog, details: [...latestLog.details], affectedBlocks: [] },
    };
  }

  /**
   * 2. Criar Arquivo (aloca blocos livres pelo bitmap com refCount = 1)
   */
  public createFile(name: string, sizeBlocks: number, initialData?: string): OperationResult {
    const cleanName = name.trim();
    if (!cleanName) {
      return this.fail(
        'EINVAL',
        'Falha ao criar arquivo',
        'O nome do arquivo não pode estar vazio.'
      );
    }

    if (this.state.inodes.some((inode) => inode.name === cleanName)) {
      return this.fail(
        'EEXIST',
        `Falha ao criar "${cleanName}"`,
        `Já existe um arquivo chamado "${cleanName}" no volume.`
      );
    }

    if (!Number.isInteger(sizeBlocks) || sizeBlocks <= 0) {
      const sizeLabel = Number.isNaN(sizeBlocks) ? 'vazio' : `${sizeBlocks} blocos`;
      return this.fail(
        'EINVAL',
        `Falha ao criar "${cleanName}"`,
        `Tamanho inválido (${sizeLabel}). Informe um inteiro maior que 0.`
      );
    }

    if (sizeBlocks > this.state.config.totalBlocks) {
      return this.fail(
        'EINVAL',
        `Falha ao criar "${cleanName}"`,
        `Tamanho solicitado (${sizeBlocks} blocos) excede a capacidade total do volume (${this.state.config.totalBlocks} blocos).`
      );
    }

    const freeIndices: number[] = [];
    for (let i = 0; i < this.state.bitmap.length; i++) {
      if (this.state.bitmap[i] === 0) {
        freeIndices.push(i);
        if (freeIndices.length === sizeBlocks) break;
      }
    }

    if (freeIndices.length < sizeBlocks) {
      const totalFree = this.state.bitmap.filter((bit) => bit === 0).length;
      return this.fail(
        'ENOSPC',
        `ENOSPC ao criar "${cleanName}"`,
        `Disco cheio: solicitados ${sizeBlocks} blocos, mas apenas ${totalFree} bloco(s) livre(s) no bitmap.`,
        ['Operação abortada atomicamente: nenhum bloco foi alocado e nenhum inode foi criado.']
      );
    }

    const inodeId = this.state.nextInodeId;
    this.state.nextInodeId += 1;

    const baseLabel = (initialData ?? '').trim() || cleanName.split('.')[0].slice(0, 8) || 'dados';
    const ownerTag = String(inodeId);

    freeIndices.forEach((physicalId, logicalIdx) => {
      this.state.bitmap[physicalId] = 1;
      this.state.blocks[physicalId] = {
        id: physicalId,
        status: 'allocated',
        refCount: 1,
        data: `${baseLabel}-b${logicalIdx}`,
        owners: [ownerTag],
      };
    });

    const newInode: Inode = {
      inodeId,
      name: cleanName,
      sizeBlocks,
      blockPointers: [...freeIndices],
      clonedFrom: null,
      createdAtStep: this.state.stepCount + 1,
    };
    this.state.inodes.push(newInode);

    const log = this.appendLog(
      'CREATE',
      `Arquivo "${cleanName}" criado (${sizeBlocks} blocos, ${sizeBlocks * this.state.config.blockSizeKB} KB)`,
      [
        `1. Consultou bitmap de espaço livre → encontrou blocos físicos [${freeIndices.join(', ')}].`,
        `2. Marcou bits [${freeIndices.join(', ')}] como 1 no bitmap e definiu refCount = 1 com dados "${baseLabel}-b*".`,
        `3. Registrou Inode #${inodeId} ("${cleanName}") com ponteiros [${freeIndices.join(', ')}].`,
      ],
      freeIndices,
      true
    );

    return { ok: true, state: this.getState(), log };
  }

  /**
   * 3. Clonar Arquivo (APFS Clone: 0 blocos físicos extras, compartilha ponteiros e incrementa refCount)
   */
  public cloneFile(sourceName: string, cloneName: string): OperationResult {
    const cleanSource = sourceName.trim();
    const cleanClone = cloneName.trim();

    if (!cleanClone) {
      return this.fail(
        'EINVAL',
        'Falha ao clonar arquivo',
        'O nome do clone não pode estar vazio.'
      );
    }

    const sourceInode = this.state.inodes.find((inode) => inode.name === cleanSource);
    if (!sourceInode) {
      return this.fail(
        'ENOENT',
        `Falha ao clonar "${cleanSource}"`,
        `Arquivo de origem "${cleanSource}" não encontrado na tabela de inodes.`
      );
    }

    if (this.state.inodes.some((inode) => inode.name === cleanClone)) {
      return this.fail(
        'EEXIST',
        `Falha ao clonar para "${cleanClone}"`,
        `Já existe um arquivo chamado "${cleanClone}" no volume.`
      );
    }

    const inodeId = this.state.nextInodeId;
    this.state.nextInodeId += 1;
    const ownerTag = String(inodeId);

    const sharedPointers = [...sourceInode.blockPointers];
    for (const blockId of sharedPointers) {
      const block = this.state.blocks[blockId];
      block.refCount += 1;
      block.owners.push(ownerTag);
    }

    const cloneInode: Inode = {
      inodeId,
      name: cleanClone,
      sizeBlocks: sourceInode.sizeBlocks,
      blockPointers: sharedPointers,
      clonedFrom: sourceInode.name,
      createdAtStep: this.state.stepCount + 1,
    };
    this.state.inodes.push(cloneInode);

    const log = this.appendLog(
      'CLONE',
      `Clone "${cleanClone}" criado a partir de "${sourceInode.name}" (0 blocos extras)`,
      [
        `1. Localizou Inode #${sourceInode.inodeId} ("${sourceInode.name}") com ponteiros [${sharedPointers.join(', ')}].`,
        `2. Copiou apenas metadados e ponteiros para novo Inode #${inodeId} ("${cleanClone}") — 0 blocos físicos alocados no bitmap.`,
        `3. Incrementou refCount dos blocos compartilhados [${sharedPointers.join(', ')}] e vinculou o Inode #${inodeId} em owners.`,
      ],
      sharedPointers,
      true
    );

    return { ok: true, state: this.getState(), log };
  }

  /**
   * 4. Editar Bloco de um Arquivo (In-place se refCount === 1; Copy-on-Write se refCount > 1)
   */
  public modifyFileBlock(
    fileName: string,
    logicalBlockIndex: number,
    newData: string
  ): OperationResult {
    const cleanName = fileName.trim();
    const cleanData = newData.trim();

    const inode = this.state.inodes.find((item) => item.name === cleanName);
    if (!inode) {
      return this.fail(
        'ENOENT',
        `Falha ao editar "${cleanName}"`,
        `Arquivo "${cleanName}" não encontrado na tabela de inodes.`
      );
    }

    if (!Number.isInteger(logicalBlockIndex)) {
      const indexLabel = Number.isNaN(logicalBlockIndex) ? 'vazio' : String(logicalBlockIndex);
      return this.fail(
        'EINVAL',
        `Falha ao editar "${cleanName}"`,
        `Índice lógico de bloco inválido (${indexLabel}). Informe um número inteiro entre 0 e ${inode.sizeBlocks - 1}.`
      );
    }

    if (logicalBlockIndex < 0 || logicalBlockIndex >= inode.sizeBlocks) {
      return this.fail(
        'ERANGE',
        `Falha ao editar "${cleanName}"`,
        `Índice lógico de bloco ${logicalBlockIndex} fora dos limites permitidos (0 a ${inode.sizeBlocks - 1}).`
      );
    }

    if (!cleanData) {
      return this.fail(
        'EINVAL',
        `Falha ao editar "${cleanName}"`,
        'O novo dado do bloco não pode estar vazio.'
      );
    }

    const oldPhysicalId = inode.blockPointers[logicalBlockIndex];
    const oldBlock = this.state.blocks[oldPhysicalId];
    const ownerTag = String(inode.inodeId);

    // Caso 1: bloco exclusivo (refCount === 1) → sobrescrita no lugar (regra explicitada no log)
    if (oldBlock.refCount === 1) {
      const previousData = oldBlock.data;
      oldBlock.data = cleanData;

      const log = this.appendLog(
        'MODIFY',
        `Editado bloco lógico ${logicalBlockIndex} de "${cleanName}" (sobrescrita direta no bloco #${oldPhysicalId})`,
        [
          `1. Resolveu bloco lógico ${logicalBlockIndex} do Inode #${inode.inodeId} → bloco físico #${oldPhysicalId}.`,
          `2. Verificou refCount = 1 (bloco exclusivo, sem outros clones apontando para ele).`,
          `3. Regra adotada para bloco exclusivo: sobrescrita in-place no bloco #${oldPhysicalId} ("${previousData}" → "${cleanData}"), sem alterar o bitmap.`,
        ],
        [oldPhysicalId],
        true
      );

      return { ok: true, state: this.getState(), log };
    }

    // Caso 2: bloco compartilhado (refCount > 1) → Copy-on-Write (CoW)
    const freeBlockId = this.state.bitmap.indexOf(0);
    if (freeBlockId === -1) {
      return this.fail(
        'ENOSPC',
        `ENOSPC no Copy-on-Write em "${cleanName}" [bloco lógico ${logicalBlockIndex}]`,
        `Não há blocos livres no bitmap para isolar a escrita do bloco compartilhado #${oldPhysicalId} (refCount = ${oldBlock.refCount}).`,
        [
          `1. Bloco físico #${oldPhysicalId} é compartilhado por ${oldBlock.refCount} inodes (owners: #${oldBlock.owners.join(', #')}).`,
          `2. Consultou bitmap → 0 blocos livres disponíveis.`,
          `3. Operação CoW abortada atomicamente: nenhum dado, refCount ou ponteiro foi corrompido.`,
        ]
      );
    }

    // Aloca novo bloco físico para a versão modificada
    this.state.bitmap[freeBlockId] = 1;
    this.state.blocks[freeBlockId] = {
      id: freeBlockId,
      status: 'allocated',
      refCount: 1,
      data: cleanData,
      owners: [ownerTag],
    };

    // Desvincula o inode editado do bloco antigo, preservando os demais clones intactos
    const oldRefBefore = oldBlock.refCount;
    oldBlock.refCount -= 1;
    oldBlock.owners = oldBlock.owners.filter((id) => id !== ownerTag);

    // Atualiza somente o ponteiro daquele índice lógico no inode editado
    inode.blockPointers[logicalBlockIndex] = freeBlockId;

    const log = this.appendLog(
      'MODIFY',
      `Copy-on-Write em "${cleanName}" [bloco lógico ${logicalBlockIndex}]: #${oldPhysicalId} → novo #${freeBlockId}`,
      [
        `1. Bloco físico #${oldPhysicalId} tinha refCount = ${oldRefBefore} (compartilhado) → disparou Copy-on-Write (CoW).`,
        `2. Consultou bitmap → alocou novo bloco livre #${freeBlockId}, marcou bitmap[${freeBlockId}] = 1 e gravou "${cleanData}" com refCount = 1.`,
        `3. Decrementou refCount do bloco original #${oldPhysicalId} (${oldRefBefore} → ${oldBlock.refCount}) e preservou seu conteúdo "${oldBlock.data}" para os demais clones.`,
        `4. Atualizou ponteiro lógico[${logicalBlockIndex}] do Inode #${inode.inodeId} para #${freeBlockId}.`,
      ],
      [oldPhysicalId, freeBlockId],
      true
    );

    return { ok: true, state: this.getState(), log };
  }

  /**
   * 5. Excluir Arquivo (decrementa refCount; só libera no bitmap quando refCount chega a 0)
   */
  public deleteFile(fileName: string): OperationResult {
    const cleanName = fileName.trim();
    const inodeIndex = this.state.inodes.findIndex((item) => item.name === cleanName);

    if (inodeIndex === -1) {
      return this.fail(
        'ENOENT',
        `Falha ao excluir "${cleanName}"`,
        `Arquivo "${cleanName}" não encontrado na tabela de inodes.`
      );
    }

    const [removedInode] = this.state.inodes.splice(inodeIndex, 1);
    const ownerTag = String(removedInode.inodeId);

    const freedBlocks: number[] = [];
    const preservedBlocks: number[] = [];

    for (const blockId of removedInode.blockPointers) {
      const block = this.state.blocks[blockId];
      block.refCount = Math.max(0, block.refCount - 1);
      block.owners = block.owners.filter((id) => id !== ownerTag);

      if (block.refCount === 0) {
        block.status = 'free';
        block.data = '';
        this.state.bitmap[blockId] = 0;
        freedBlocks.push(blockId);
      } else {
        preservedBlocks.push(blockId);
      }
    }

    const details: string[] = [
      `1. Removeu Inode #${removedInode.inodeId} ("${removedInode.name}") da tabela de arquivos.`,
      `2. Decrementou refCount dos blocos [${removedInode.blockPointers.join(', ')}] e removeu #${removedInode.inodeId} de owners.`,
    ];

    if (freedBlocks.length > 0) {
      details.push(
        `3. Blocos com refCount = 0 liberados no bitmap (bit → 0): [${freedBlocks.join(', ')}].`
      );
    } else {
      details.push(
        `3. Nenhum bloco atingiu refCount = 0; 0 blocos liberados no bitmap.`
      );
    }

    if (preservedBlocks.length > 0) {
      details.push(
        `4. Blocos preservados por ainda possuírem refCount > 0 (clones intactos): [${preservedBlocks.join(', ')}].`
      );
    }

    const log = this.appendLog(
      'DELETE',
      `Arquivo "${removedInode.name}" excluído (${freedBlocks.length} liberado(s), ${preservedBlocks.length} preservado(s))`,
      details,
      [...removedInode.blockPointers],
      true
    );

    return { ok: true, state: this.getState(), log };
  }
}
