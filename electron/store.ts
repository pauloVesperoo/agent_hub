import { app } from 'electron';
import fs from 'fs';
import path from 'path';
import type { Agent, Run, RunMeta, Settings } from '../shared/types';
import { defaultAgents } from './defaultAgents';

const dataDir = () => app.getPath('userData');
const agentsFile = () => path.join(dataDir(), 'agents.json');
const settingsFile = () => path.join(dataDir(), 'settings.json');
const runsDir = () => path.join(dataDir(), 'runs');

function ensureDirs() {
  fs.mkdirSync(runsDir(), { recursive: true });
  fs.mkdirSync(path.join(dataDir(), 'workspace'), { recursive: true });
}

function readJson<T>(file: string, fallback: T): T {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8')) as T;
  } catch {
    return fallback;
  }
}

function writeJson(file: string, data: unknown) {
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmp, file);
}

export function workspaceDir(): string {
  ensureDirs();
  return path.join(dataDir(), 'workspace');
}

// ---------- agentes ----------
export function loadAgents(): Agent[] {
  ensureDirs();
  if (!fs.existsSync(agentsFile())) {
    const seeded = defaultAgents();
    writeJson(agentsFile(), seeded);
    return seeded;
  }
  return readJson<Agent[]>(agentsFile(), []);
}

export function saveAgents(agents: Agent[]) {
  writeJson(agentsFile(), agents);
}

export function getAgent(id: string): Agent | undefined {
  return loadAgents().find((a) => a.id === id);
}

export function upsertAgent(agent: Agent): Agent[] {
  const agents = loadAgents();
  const i = agents.findIndex((a) => a.id === agent.id);
  if (i >= 0) {
    // não deixa a tela sobrescrever o controle interno do agendador
    agents[i] = { ...agent, lastScheduledDate: agents[i].lastScheduledDate };
  } else {
    agents.push(agent);
  }
  saveAgents(agents);
  return agents;
}

export function removeAgent(id: string): Agent[] {
  const agents = loadAgents().filter((a) => a.id !== id);
  saveAgents(agents);
  return agents;
}

export function markScheduled(id: string, dateKey: string) {
  const agents = loadAgents();
  const a = agents.find((x) => x.id === id);
  if (a) {
    a.lastScheduledDate = dateKey;
    saveAgents(agents);
  }
}

// ---------- configurações ----------
const defaultSettings: Settings = { claudePath: '', closeToTray: true, notify: true, autoUpdate: true };

export function loadSettings(): Settings {
  return { ...defaultSettings, ...readJson<Partial<Settings>>(settingsFile(), {}) };
}

export function saveSettings(s: Settings): Settings {
  const merged = { ...defaultSettings, ...s };
  writeJson(settingsFile(), merged);
  return merged;
}

// ---------- execuções ----------
const runFile = (id: string) => path.join(runsDir(), `${id}.json`);

export function saveRun(run: Run) {
  ensureDirs();
  writeJson(runFile(run.id), run);
}

export function loadRun(id: string): Run | null {
  if (!/^[\w-]+$/.test(id)) return null;
  const r = readJson<Run | null>(runFile(id), null);
  return r;
}

export function toMeta(r: Run): RunMeta {
  const { output, ...rest } = r;
  const preview = (output || r.error || '').replace(/\s+/g, ' ').trim().slice(0, 180);
  return { ...rest, preview };
}

export function listRuns(agentId?: string): RunMeta[] {
  ensureDirs();
  const out: RunMeta[] = [];
  for (const f of fs.readdirSync(runsDir())) {
    if (!f.endsWith('.json')) continue;
    const r = readJson<Run | null>(path.join(runsDir(), f), null);
    if (!r) continue;
    if (agentId && r.agentId !== agentId) continue;
    out.push(toMeta(r));
  }
  out.sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  return out;
}

/** Busca de texto em todos os resultados salvos (nome do agente e conteúdo). */
export function searchRuns(query: string): RunMeta[] {
  ensureDirs();
  const q = query.trim().toLowerCase();
  const out: RunMeta[] = [];
  for (const f of fs.readdirSync(runsDir())) {
    if (!f.endsWith('.json')) continue;
    const r = readJson<Run | null>(path.join(runsDir(), f), null);
    if (!r) continue;
    const text = `${r.output}\n${r.error ?? ''}`;
    if (q && !`${r.agentName}\n${text}`.toLowerCase().includes(q)) continue;
    const meta = toMeta(r);
    const i = q ? text.toLowerCase().indexOf(q) : -1;
    if (i >= 0) {
      const from = Math.max(0, i - 60);
      meta.preview = (from > 0 ? '...' : '') + text.slice(from, i + 140).replace(/\s+/g, ' ').trim();
    }
    out.push(meta);
  }
  out.sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  return out;
}

export function patchRun(id: string, patch: Partial<Pick<Run, 'favorite' | 'read'>>) {
  const r = loadRun(id);
  if (!r) return;
  saveRun({ ...r, ...patch });
}

export function deleteRun(id: string) {
  if (!/^[\w-]+$/.test(id)) return;
  try {
    fs.unlinkSync(runFile(id));
  } catch {
    /* já não existe */
  }
}

/** Execuções que ficaram "rodando" porque o app fechou no meio. */
export function failStaleRuns() {
  ensureDirs();
  for (const f of fs.readdirSync(runsDir())) {
    if (!f.endsWith('.json')) continue;
    const r = readJson<Run | null>(path.join(runsDir(), f), null);
    if (r && r.status === 'running') {
      saveRun({
        ...r,
        status: 'error',
        finishedAt: new Date().toISOString(),
        error: 'O app foi fechado durante a execução.',
      });
    }
  }
}

