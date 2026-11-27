export interface Schedule {
  enabled: boolean;
  /** 0 = domingo ... 6 = sábado */
  days: number[];
  /** HH:MM, horário local do computador */
  time: string;
  /** se o app estava fechado/PC dormindo no horário, roda assim que abrir */
  catchUp: boolean;
}

export interface Agent {
  id: string;
  name: string;
  description: string;
  icon: string;
  prompt: string;
  /** ferramentas liberadas para o Claude Code, separadas por vírgula */
  allowedTools: string;
  /** vazio = modelo padrão do Claude Code */
  model: string;
  timeoutMin: number;
  schedule: Schedule;
  lastScheduledDate?: string;
  createdAt: string;
}

export type RunStatus = 'running' | 'done' | 'error' | 'cancelled';
export type RunTrigger = 'manual' | 'schedule';

export interface Run {
  id: string;
  agentId: string;
  agentName: string;
  startedAt: string;
  finishedAt?: string;
  status: RunStatus;
  trigger: RunTrigger;
  output: string;
  error?: string;
  favorite: boolean;
  read: boolean;
  /** modelo pedido ao Claude Code; vazio = padrão da conta */
  model?: string;
  /** instrução extra dada só nessa execução */
  extra?: string;
}

export type RunMeta = Omit<Run, 'output'> & { preview: string };

export interface Settings {
  /** caminho do executável do Claude Code; vazio = "claude" no PATH */
  claudePath: string;
  closeToTray: boolean;
  notify: boolean;
  /** recompila e reinstala sozinho quando o código do projeto muda */
  autoUpdate: boolean;
}

export interface EngineCheck {
  ok: boolean;
  detail: string;
}

/** rascunho de agente gerado a partir de uma descrição em português */
export interface AgentDraft {
  name: string;
  description: string;
  icon: string;
  prompt: string;
  timeoutMin: number;
}

export interface AppInfo {
  version: string;
  /** dá para atualizar a partir do código-fonte (modo dev ou instalado a partir da pasta do projeto) */
  canRebuild: boolean;
  installed: boolean;
  projectDir?: string;
  builtAt?: number;
  updateAvailable: boolean;
  updating: boolean;
}

export interface HubApi {
  listAgents(): Promise<Agent[]>;
  saveAgent(agent: Agent): Promise<Agent[]>;
  deleteAgent(id: string): Promise<Agent[]>;
  runAgent(id: string, extra?: string): Promise<{ ok: boolean; message?: string }>;
  draftAgent(description: string): Promise<{ ok: boolean; draft?: AgentDraft; message?: string }>;
  exportAgent(id: string): Promise<{ ok: boolean; message?: string }>;
  importAgents(): Promise<{ ok: boolean; agents: Agent[]; message?: string }>;
  searchRuns(query: string): Promise<RunMeta[]>;
  cancelRun(runId: string): Promise<void>;
  listRuns(agentId?: string): Promise<RunMeta[]>;
  getRun(id: string): Promise<Run | null>;
  updateRun(id: string, patch: Partial<Pick<Run, 'favorite' | 'read'>>): Promise<void>;
  deleteRun(id: string): Promise<void>;
  getSettings(): Promise<Settings>;
  saveSettings(s: Settings): Promise<Settings>;
  checkEngine(): Promise<EngineCheck>;
  appInfo(): Promise<AppInfo>;
  rebuildApp(): Promise<{ ok: boolean; message: string }>;
  onRunEvent(cb: (m: RunMeta) => void): () => void;
  onNavigate(cb: (agentId: string) => void): () => void;
  onUpdateFailed(cb: (message: string) => void): () => void;
}
