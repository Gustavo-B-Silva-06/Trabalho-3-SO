# Simulador Interativo APFS — Clonagem de Arquivos com Copy-on-Write (CoW)

**Autores:** Gustavo Silva e Andressa Silva  
**Disciplina:** Sistemas Operacionais

Aplicação web interativa e didática desenvolvida para a disciplina de **Sistemas Operacionais**, modelando o mecanismo de **Clonagem de Arquivos (*File Cloning*) com Copy-on-Write (CoW)** do sistema de arquivos **APFS (Apple File System)** presente no **macOS Sequoia 15**.

---

## 1. Identificação do Sistema Operacional e Mecanismo Simulado

- **Sistema Operacional:** macOS Sequoia 15 (arquitetura **Apple Silicon** — ARM64).
- **Sistema de Arquivos:** APFS (*Apple File System*), padrão da Apple otimizado para unidades de estado sólido (SSD/NVMe).
- **Mecanismo Simulado:** **Clonagem de Arquivos com Copy-on-Write (CoW)**.
  - Diferentemente da cópia tradicional (*deep copy*), em que todos os blocos de dados são imediatamente duplicados no disco, a clonagem no APFS cria instantaneamente um novo *inode* apontando para os **mesmos blocos físicos** do arquivo original, consumindo **0 blocos extras** de dados no momento da clonagem.
  - A duplicação física de dados ocorre **sob demanda** (*lazy allocation*) apenas quando um bloco compartilhado (`refCount > 1`) sofre uma operação de escrita (*Copy-on-Write*), alocando um novo bloco físico somente para o bloco modificado e mantendo os demais clones intactos.

---

## 2. Objetivo da Simulação

O objetivo desta simulação é tornar visível, mensurável e auditável o comportamento interno das estruturas de dados de um sistema de arquivos moderno ao executar operações de criação, clonagem, edição (*Copy-on-Write*) e exclusão de arquivos:

1. **Demonstrar a deduplicação instantânea por clonagem:** provar que o espaço lógico aparente pode superar com folga o espaço físico real ocupado no SSD.
2. **Evidenciar o isolamento de escritas via Copy-on-Write:** mostrar passo a passo como a modificação de um único bloco em um clone aloca apenas 1 bloco físico novo no bitmap, decrementa o `refCount` do bloco original e atualiza somente o ponteiro lógico afetado.
3. **Comprovar a segurança no ciclo de vida dos arquivos:** demonstrar que excluir o arquivo original **não destrói os clones**, pois blocos físicos só são liberados no bitmap quando seu contador de referências (`refCount`) chega a `0`.
4. **Ilustrar o tratamento atômico de situações limite (`ENOSPC`):** demonstrar o que ocorre quando um volume com clones *overprovisioned* fica sem blocos físicos livres durante uma escrita CoW, abortando a operação sem corromper dados ou ponteiros.

---

## 3. Linguagem de Programação, Stack e Dependências

A aplicação é **100% client-side** (sem backend), priorizando facilidade de execução local, portabilidade e inspeção direta do código-fonte:

- **Linguagem:** TypeScript (`^5.8.3`) com checagem estrita (`strict: true`).
- **Interface Web:** React (`^19.1.0`) + React DOM (`^19.1.0`).
- **Empacotador / Servidor de Desenvolvimento:** Vite (`^6.3.5`) com `@vitejs/plugin-react`.
- **Estilização:** Tailwind CSS (`^4.1.7`) via `@tailwindcss/vite`.
- **Ícones:** `lucide-react` (`^0.511.0`).

### Arquitetura em Camadas

```text
src/
├── engine/
│   ├── types.ts        # Tipagens explícitas das estruturas do APFS simplificado
│   ├── apfsEngine.ts   # Motor puro de simulação (zero dependência de React)
│   └── scenarios.ts    # 3 cenários reproduzíveis que executam comandos reais no motor
├── components/
│   ├── MetricsBar.tsx   # Barra superior de métricas (físico, lógico, economia CoW)
│   ├── ControlPanel.tsx # Parâmetros do volume, operações livres e guia de cenários
│   ├── DiskGrid.tsx     # Mapa visual do SSD, inspetor de bloco e bitmap sincronizado
│   ├── InodeTable.tsx   # Tabela de arquivos/inodes com destaque de blocos no SSD
│   └── ExecutionLog.tsx # Log cronológico detalhado das micro-etapas internas
├── App.tsx             # Orquestração da interface sobre os snapshots do motor
├── index.css           # Estilos globais Tailwind e animação breve de realce
└── main.tsx            # Ponto de entrada da aplicação React
```

---

## 4. Instruções de Instalação e Execução

### Pré-requisitos
- **Node.js** 18+ (recomendado Node 20 ou 24 LTS) e **npm**.

### Passo a Passo

```bash
# 1. Instalar as dependências do projeto
npm install

# 2. Iniciar o servidor de desenvolvimento (Vite)
npm run dev
```

Após executar `npm run dev`, acesse a URL exibida no terminal (por padrão `http://localhost:5173`).

### Comandos Adicionais

```bash
# Verificar tipos TypeScript sem gerar arquivos
npm run typecheck

# Gerar build de produção otimizado
npm run build
```

---

## 5. Descrição dos Parâmetros de Entrada Configuráveis

### Parâmetros do Volume APFS
- **Total de Blocos Físicos (`totalBlocks`):** inteiro configurável entre **8 e 64 blocos** (padrão: `32`). Define o tamanho do array físico do SSD e do bitmap de espaço livre.
- **Tamanho do Bloco (`blockSizeKB`):** configurável entre **4 KB** (padrão, equivalente ao tamanho de bloco típico do APFS em SSDs), **8 KB** ou **16 KB**. Influencia diretamente todas as métricas em KB (capacidade física, espaço lógico e economia por clonagem).

### Parâmetros das Operações
- **Criar Arquivo (`createFile`):**
  - `name`: nome único e não vazio do arquivo.
  - `sizeBlocks`: quantidade inteira de blocos (`1 <= sizeBlocks <= totalBlocks`).
  - `initialData`: prefixo textual gravado nos blocos (ex.: `rel-v1` gera `rel-v1-b0`, `rel-v1-b1`, ...).
- **Clonar Arquivo (`cloneFile`):**
  - `sourceName`: arquivo existente na tabela de inodes.
  - `cloneName`: nome único e não vazio para o novo clone.
- **Editar Bloco (`modifyFileBlock`):**
  - `fileName`: arquivo alvo existente.
  - `logicalBlockIndex`: índice lógico do bloco dentro do arquivo (`0` a `sizeBlocks - 1`).
  - `newData`: novo conteúdo textual a ser gravado no bloco.
- **Excluir Arquivo (`deleteFile`):**
  - `fileName`: nome do arquivo a remover da tabela de inodes.

---

## 6. Estruturas de Dados Implementadas no `apfsEngine.ts`

Toda a lógica de simulação reside na classe pura `APFSEngine` (`src/engine/apfsEngine.ts`), com tipos declarados em `src/engine/types.ts`:

1. **Disco Físico (`blocks: Block[]`):**
   - Array indexado de `0` a `totalBlocks - 1`, representando os blocos físicos do SSD.
   - Cada `Block` armazena:
     - `id: number` — endereço físico do bloco.
     - `status: 'free' | 'allocated'` — estado de alocação.
     - `refCount: number` — contador de referências (quantos inodes apontam para o bloco).
     - `data: string` — conteúdo textual armazenado.
     - `owners: string[]` — lista dos IDs de inodes que referenciam o bloco.

2. **Bitmap de Espaço Livre (`bitmap: number[]`):**
   - Vetor binário de comprimento `totalBlocks` estritamente sincronizado com `blocks` (`0` = bloco livre, `1` = bloco ocupado).
   - Utilizado pelo alocador para encontrar blocos livres em `createFile` e na alocação sob demanda do Copy-on-Write em `modifyFileBlock`.

3. **Tabela de Arquivos / Inodes (`inodes: Inode[]`):**
   - Lista de descritores de arquivo, numerados a partir do Inode `#101`.
   - Cada `Inode` contém:
     - `inodeId: number` — identificador único do inode.
     - `name: string` — nome do arquivo.
     - `sizeBlocks: number` — tamanho lógico em blocos.
     - `blockPointers: number[]` — vetor ordenado de ponteiros físicos (mapeamento bloco lógico → bloco físico).
     - `clonedFrom: string | null` — nome do arquivo de origem, caso seja um clone.
     - `createdAtStep: number` — passo da simulação em que foi criado.

4. **Log de Execução (`logs: StepLog[]`):**
   - Histórico cronológico imutável de todas as operações (`INIT`, `CREATE`, `CLONE`, `MODIFY`, `DELETE`, `ERROR`).
   - Registra título, carimbo de hora, blocos físicos afetados, código de erro (`ENOSPC`, `EINVAL`, `EEXIST`, `ENOENT`, `ERANGE`) e a lista detalhada de micro-etapas executadas sobre o bitmap, blocos e tabela de inodes.

### Regra de Escrita Adotada em `modifyFileBlock`
- **Bloco exclusivo (`refCount === 1`):** realiza **sobrescrita direta (*in-place*)** no bloco físico atual, mantendo o bitmap inalterado (explicitado no log a cada operação).
- **Bloco compartilhado (`refCount > 1`):** dispara **Copy-on-Write (CoW)** — busca 1 bloco livre no bitmap, grava o novo dado com `refCount = 1`, decrementa `refCount` do bloco antigo preservando os demais clones e atualiza apenas o ponteiro daquele índice lógico no inode editado. Se não houver bloco livre, retorna erro `ENOSPC` de forma atômica.

---

## 7. Exemplos de Uso e Resultados Esperados dos 3 Cenários de Teste

Os 3 cenários estão definidos em `src/engine/scenarios.ts` e executam comandos reais no `APFSEngine`, podendo ser executados **em modo Passo a Passo** (ideal para apresentação em projetor) ou **Executar Tudo**:

### Cenário 1 — Funcionamento Normal (Clone + CoW)
- **Configuração:** `32 blocos × 4 KB` (128 KB).
- **Passos executados:**
  1. Cria `relatorio.txt` (4 blocos: `#0, #1, #2, #3`).
  2. Clona `relatorio.txt` → `relatorio_v2.txt` (0 blocos extras; `refCount` dos blocos `#0..#3` sobe para `2`).
  3. Edita o bloco lógico `1` de `relatorio_v2.txt` com `"rel-v2-ed"`.
- **Resultado esperado:**
  - Copy-on-Write aloca apenas o bloco `#4` para `relatorio_v2.txt` (ponteiros passam a `[0, 4, 2, 3]`).
  - `relatorio.txt` permanece intacto apontando para `[0, 1, 2, 3]`, com bloco `#1` preservando `"rel-v1-b1"` (`refCount = 1`).
  - **Métricas finais:** 5 blocos físicos usados (20 KB), 8 blocos lógicos (32 KB), **economia de 3 blocos (37,5%)** e 3 blocos compartilhados.

### Cenário 2 — Variação de Parâmetros (16 KB) e Ciclo de Vida
- **Configuração:** `32 blocos × 16 KB` (512 KB).
- **Passos executados:**
  1. Cria `video.mov` (5 blocos = 80 KB: `#0..#4`).
  2. Gera 2 clones: `video_corteA.mov` e `video_corteB.mov` (`refCount = 3` nos blocos `#0..#4`).
  3. Edita bloco `0` de `video_corteA.mov` (CoW → `#5`), bloco `4` de `video_corteB.mov` (CoW → `#6`) e bloco `2` do original `video.mov` (CoW → bloco exclusivo `#7`).
  4. Exclui o arquivo original `video.mov`.
- **Resultado esperado:**
  - O bloco exclusivo `#7` (que possuía `refCount = 1`) vai para `refCount = 0` e é **liberado no bitmap (`0`)**.
  - Os blocos `#0, #1, #3 e #4` têm `refCount` decrementado, mas continuam com `refCount > 0` e **permanecem preservados** no disco para `video_corteA.mov` e `video_corteB.mov`.
  - **Métricas finais:** 7 blocos físicos usados (112 KB), 10 blocos lógicos (160 KB), **economia de 3 blocos (30,0%)**.

### Cenário 3 — Situação Limite (`ENOSPC` em CoW)
- **Configuração:** volume pequeno de `10 blocos × 4 KB` (40 KB).
- **Passos executados:**
  1. Cria `base.bin` (6 blocos: `#0..#5`, restando 4 blocos livres).
  2. Cria 3 clones (`clone_1.bin`, `clone_2.bin`, `clone_3.bin`). O espaço lógico chega a **24 blocos (96 KB)** dentro de um disco físico de apenas **10 blocos (40 KB)**!
  3. Executa 4 edições CoW (`clone_1.bin[0]`, `clone_2.bin[1]`, `clone_3.bin[2]`, `clone_1.bin[3]`), alocando os blocos `#6, #7, #8 e #9` (disco atinge 10/10 = 100% cheio).
  4. Tenta uma 5ª edição CoW em `clone_2.bin[4]`.
- **Resultado esperado:**
  - O motor consulta o bitmap, identifica 0 blocos livres e dispara o erro controlado **`ENOSPC`**.
  - A operação é abortada atomicamente: nenhum dado existente, `refCount` ou ponteiro de inode é corrompido, e o log registra todas as etapas da proteção.

---

## 8. Limitações e Simplificações em Relação ao APFS Real

Por se tratar de um simulador didático focado na compreensão do algoritmo de clonagem e Copy-on-Write, diversas estruturas complexas do APFS real do macOS Sequoia 15 foram intencionalmente simplificadas:

- **Ausência de B-trees de metadados (*Object Map* e *File System Tree*):** no APFS real, inodes, diretórios e extensões são indexados por árvores B com Copy-on-Write nos próprios nós de metadados; aqui utilizamos uma tabela linear de inodes em memória.
- **Alocação por blocos fixos em vez de *Extents* variáveis:** o APFS real armazena intervalos contíguos de blocos (*extents*) e suporta compressão transparente; o simulador trabalha com ponteiros individuais de blocos de tamanho fixo para facilitar a visualização 1:1 no grid.
- **Sem *Space Sharing* em containers multi-volume:** no APFS real, vários volumes compartilham dinamicamente o espaço livre de um mesmo *APFS Container*; o simulador representa um único volume isolado.
- **Sem criptografia nativa por arquivo/chave e *checksums* de metadados:** recursos como criptografia AES-XTS por arquivo (Secure Enclave no Apple Silicon) e somas de verificação Fletcher-64 não são modelados.
- **Sem *Snapshots* de volume completo ou *Crash Protection* transacional:** o APFS real utiliza *Copy-on-Write* inclusive para blocos exclusivos durante transações de *checkpoint* para garantir atomicidade contra queda de energia; no simulador, blocos exclusivos (`refCount === 1`) utilizam sobrescrita *in-place* (regra explicitada no log) para destacar a diferença de consumo físico entre blocos exclusivos e compartilhados.

---

## 9. Referências Consultadas

1. **Apple Inc.** *Apple File System Reference (APFS)* — Apple Developer Documentation. Disponível em: https://developer.apple.com/support/downloads/Apple-File-System-Reference.pdf
2. **Apple Inc.** *About Apple File System (APFS)* — Apple Developer Documentation. Disponível em: https://developer.apple.com/documentation/foundation/file_system/about_apple_file_system
3. **TANENBAUM, Andrew S.; BOS, Herbert.** *Sistemas Operacionais Modernos*. 4. ed. São Paulo: Pearson Education do Brasil, 2016. (Capítulo 4 — Sistemas de Arquivos).
4. **SILBERSCHATZ, Abraham; GALVIN, Peter B.; GAGNE, Greg.** *Fundamentos de Sistemas Operacionais*. 9. ed. Rio de Janeiro: LTC, 2015. (Capítulos 11 e 12 — Interface e Implementação de Sistemas de Arquivos).
