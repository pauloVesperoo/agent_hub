import fs from 'fs';
import { spawn } from 'child_process';
import { app, BrowserWindow, dialog, ipcMain, Menu, Notification, Tray, nativeImage, shell } from 'electron';
import path from 'path';
import type { Agent, Run, RunMeta, RunTrigger, Settings } from '../shared/types';
import { isDue, localDateKey } from '../shared/schedule';
import { checkEngine, draftAgent, RunHandle, startRun } from './engine';
import {
  deleteRun,
  failStaleRuns,
  getAgent,
  listRuns,
  loadAgents,
  loadRun,
  loadSettings,
  markScheduled,
  patchRun,
  removeAgent,
  saveSettings,
  searchRuns,
  toMeta,
  upsertAgent,
} from './store';

let win: BrowserWindow | null = null;
let tray: Tray | null = null;
let quitting = false;

/** execuções em andamento, por agente (um agente roda uma vez por vez) */
const active = new Map<string, RunHandle>();

const iconPath = path.join(__dirname, '..', '..', 'assets', 'icon.png');

function send(channel: string, payload: unknown) {
  if (win && !win.isDestroyed()) win.webContents.send(channel, payload);
}

function showWindow() {
  if (!win) return;
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
}

function createWindow() {
  win = new BrowserWindow({
    width: 1200,
    height: 780,
    minWidth: 900,
    minHeight: 600,
    backgroundColor: '#09090b',
    title: 'Agent Hub',
    icon: iconPath,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  win.loadFile(path.join(__dirname, '..', '..', 'dist', 'index.html'));

  // links dos resultados abrem no navegador, nunca dentro do app
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith('file://')) {
      e.preventDefault();
      if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    }
  });

  win.on('close', (e) => {
    if (!quitting && loadSettings().closeToTray) {
      e.preventDefault();
      win?.hide();
    }
  });
  win.on('closed', () => {
    win = null;
  });
}

function createTray() {
  const img = nativeImage.createFromPath(iconPath).resize({ width: 16, height: 16 });
  tray = new Tray(img);
  tray.setToolTip('Agent Hub');
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: 'Abrir Agent Hub', click: showWindow },
      { type: 'separator' },
      {
        label: 'Sair',
        click: () => {
          quitting = true;
          app.quit();
        },
      },
    ]),
  );
  tray.on('click', showWindow);
}

// ---------- execução ----------
function launch(agent: Agent, trigger: RunTrigger, extra?: string): { ok: boolean; message?: string } {
  if (active.has(agent.id)) return { ok: false, message: 'Esse agente já está rodando.' };
  const settings = loadSettings();

  const handle = startRun(agent, trigger, settings, (run: Run) => {
    send('run:event', toMeta(run));
    if (run.status !== 'running') {
      active.delete(agent.id);
      if (settings.notify && Notification.isSupported()) {
        const ok = run.status === 'done';
        const n = new Notification({
          title: ok ? `${agent.name}: pronto` : `${agent.name}: ${run.status === 'cancelled' ? 'cancelado' : 'falhou'}`,
          body: toMeta(run).preview || 'Abra o app para ver.',
          icon: iconPath,
        });
        n.on('click', () => {
          showWindow();
          send('navigate', agent.id);
        });
        n.show();
      }
    }
  }, extra);
  active.set(agent.id, handle);
  return { ok: true };
}

// ---------- agendador ----------
function tick() {
  const now = new Date();
  for (const agent of loadAgents()) {
    if (active.has(agent.id)) continue;
    if (!isDue(agent.schedule, agent.lastScheduledDate, now)) continue;
    markScheduled(agent.id, localDateKey(now));
    launch(agent, 'schedule');
  }
}

// ---------- IPC ----------
function registerIpc() {
  ipcMain.handle('agents:list', () => loadAgents());
  ipcMain.handle('agents:save', (_e, agent: Agent) => upsertAgent(agent));
  ipcMain.handle('agents:delete', (_e, id: string) => {
    active.get(id)?.cancel();
    return removeAgent(id);
  });
  ipcMain.handle('agents:run', (_e, id: string, extra?: string) => {
    const agent = getAgent(id);
    if (!agent) return { ok: false, message: 'Agente não encontrado.' };
    return launch(agent, 'manual', typeof extra === 'string' ? extra.slice(0, 2000) : undefined);
  });
  ipcMain.handle('agents:draft', (_e, description: string) => {
    if (typeof description !== 'string' || description.trim().length < 10) {
      return { ok: false, message: 'Descreva com um pouco mais de detalhe o que o agente deve fazer.' };
    }
    return draftAgent(description.trim().slice(0, 4000), loadSettings());
  });
  ipcMain.handle('agents:export', async (_e, id: string) => {
    const agent = getAgent(id);
    if (!agent || !win) return { ok: false, message: 'Agente não encontrado.' };
    const res = await dialog.showSaveDialog(win, {
      defaultPath: `${agent.name.replace(/[^\w-]+/g, '_') || 'agente'}.agent.json`,
      filters: [{ name: 'Agente', extensions: ['json'] }],
    });
    if (res.canceled || !res.filePath) return { ok: false };
    const { lastScheduledDate: _skip, ...rest } = agent;
    const payload = { agentHub: 1, agent: { ...rest, schedule: { ...rest.schedule, enabled: false } } };
    fs.writeFileSync(res.filePath, JSON.stringify(payload, null, 2), 'utf8');
    return { ok: true, message: res.filePath };
  });
  ipcMain.handle('agents:import', async () => {
    if (!win) return { ok: false, agents: loadAgents() };
    const res = await dialog.showOpenDialog(win, {
      properties: ['openFile'],
      filters: [{ name: 'Agente', extensions: ['json'] }],
    });
    if (res.canceled || !res.filePaths[0]) return { ok: false, agents: loadAgents() };
    try {
      const j = JSON.parse(fs.readFileSync(res.filePaths[0], 'utf8'));
      const a = j?.agent;
      if (!a || typeof a.name !== 'string' || typeof a.prompt !== 'string') throw new Error('formato');
      const imported: Agent = {
        id: `ag-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        name: a.name.slice(0, 60),
        description: String(a.description ?? '').slice(0, 200),
        icon: String(a.icon ?? '🤖').slice(0, 4),
        prompt: a.prompt,
        allowedTools: typeof a.allowedTools === 'string' ? a.allowedTools : 'WebSearch,WebFetch',
        model: typeof a.model === 'string' ? a.model : '',
        timeoutMin: Math.min(120, Math.max(1, Number(a.timeoutMin) || 20)),
        schedule: {
          enabled: false,
          days: Array.isArray(a.schedule?.days) ? a.schedule.days.filter((d: unknown) => Number.isInteger(d)) : [1, 2, 3, 4, 5],
          time: typeof a.schedule?.time === 'string' ? a.schedule.time : '08:00',
          catchUp: a.schedule?.catchUp !== false,
        },
        createdAt: new Date().toISOString(),
      };
      return { ok: true, agents: upsertAgent(imported), message: imported.id };
    } catch {
      return { ok: false, agents: loadAgents(), message: 'Esse arquivo não parece ser um agente exportado pelo Agent Hub.' };
    }
  });
  ipcMain.handle('runs:search', (_e, q: string) => searchRuns(typeof q === 'string' ? q : ''));
  ipcMain.handle('runs:cancel', (_e, runId: string) => {
    for (const h of active.values()) if (h.run.id === runId) h.cancel();
  });
  ipcMain.handle('runs:list', (_e, agentId?: string): RunMeta[] => listRuns(agentId));
  ipcMain.handle('runs:get', (_e, id: string) => loadRun(id));
  ipcMain.handle('runs:update', (_e, id: string, patch: Partial<Pick<Run, 'favorite' | 'read'>>) =>
    patchRun(id, { favorite: patch.favorite, read: patch.read }),
  );
  ipcMain.handle('runs:delete', (_e, id: string) => deleteRun(id));
  ipcMain.handle('settings:get', () => loadSettings());
  ipcMain.handle('settings:save', (_e, s: Settings) => saveSettings(s));
  ipcMain.handle('engine:check', () => checkEngine(loadSettings()));
  ipcMain.handle('app:info', () => appInfo());
  ipcMain.handle('app:rebuild', () => rebuildAndRestart());
}

// ---------- atualização (só quando roda a partir do código-fonte) ----------
const isDev = !app.isPackaged;

/** Modo dev: recarrega a janela quando a interface muda e reinicia o app quando o processo principal muda. */
function watchBuild() {
  if (!isDev || process.env.AGENT_HUB_DEV !== '1') return;
  const root = path.join(__dirname, '..', '..');
  let timerUi: NodeJS.Timeout | undefined;
  let timerMain: NodeJS.Timeout | undefined;
  try {
    fs.watch(path.join(root, 'dist'), { recursive: true }, () => {
      clearTimeout(timerUi);
      timerUi = setTimeout(() => win?.webContents.reloadIgnoringCache(), 400);
    });
    fs.watch(path.join(root, 'dist-electron'), { recursive: true }, () => {
      clearTimeout(timerMain);
      timerMain = setTimeout(() => {
        quitting = true;
        app.relaunch();
        app.exit(0);
      }, 800);
    });
  } catch {
    /* sem watcher, segue normal */
  }
}

interface SourceInfo {
  projectDir: string;
  builtAt: number;
}

/** Onde está o código-fonte e quando esta versão foi compilada (gravado por scripts/write-source.js). */
function sourceInfo(): SourceInfo | null {
  try {
    const j = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'source.json'), 'utf8'));
    if (typeof j.projectDir === 'string' && fs.existsSync(path.join(j.projectDir, 'package.json'))) return j;
  } catch {
    /* sem informação */
  }
  return null;
}

/** Última modificação no código do projeto. */
function latestSourceChange(projectDir: string): number {
  let latest = 0;
  const walk = (p: string, depth: number) => {
    let st: fs.Stats;
    try {
      st = fs.statSync(p);
    } catch {
      return;
    }
    if (st.isDirectory()) {
      if (depth > 6) return;
      for (const name of fs.readdirSync(p)) walk(path.join(p, name), depth + 1);
    } else if (st.mtimeMs > latest) {
      latest = st.mtimeMs;
    }
  };
  for (const rel of ['src', 'electron', 'shared', 'assets', 'scripts', 'package.json', 'index.html']) {
    walk(path.join(projectDir, rel), 0);
  }
  return latest;
}

let updating = false;
let lastFailedChange = 0;

function appInfo() {
  const src = sourceInfo();
  const latest = src ? latestSourceChange(src.projectDir) : 0;
  return {
    version: app.getVersion(),
    canRebuild: !!src,
    installed: app.isPackaged,
    projectDir: src?.projectDir,
    builtAt: src?.builtAt,
    updateAvailable: !!src && latest > src.builtAt + 2000,
    updating,
  };
}

function runNpm(script: string, cwd: string): Promise<{ ok: boolean; log: string }> {
  return new Promise((resolve) => {
    const child = spawn(`npm run ${script}`, { cwd, shell: true, windowsHide: true });
    let log = '';
    child.stdout?.on('data', (d) => (log += d));
    child.stderr?.on('data', (d) => (log += d));
    child.on('error', (e) => resolve({ ok: false, log: e.message }));
    child.on('close', (code) => resolve({ ok: code === 0, log: log || `npm saiu com código ${code}.` }));
  });
}

/**
 * Atualiza o app a partir do código-fonte.
 * Rodando pelo código (npm start): recompila e reinicia.
 * Instalado: gera um instalador novo na pasta do projeto, instala em silêncio por cima e reabre.
 */
async function rebuildAndRestart(): Promise<{ ok: boolean; message: string }> {
  const src = sourceInfo();
  if (!src) return { ok: false, message: 'Não encontrei a pasta do código-fonte desta versão.' };
  if (updating) return { ok: false, message: 'Já estou atualizando.' };
  updating = true;
  const startedChange = latestSourceChange(src.projectDir);

  if (!app.isPackaged) {
    const r = await runNpm('build', src.projectDir);
    updating = false;
    if (!r.ok) {
      lastFailedChange = startedChange;
      return { ok: false, message: r.log.slice(-1500) };
    }
    setTimeout(() => {
      quitting = true;
      app.relaunch();
      app.exit(0);
    }, 600);
    return { ok: true, message: 'Compilado. Reiniciando...' };
  }

  const r = await runNpm('build:installer', src.projectDir);
  const exe = path.join(src.projectDir, 'release', 'Agent-Hub-Setup.exe');
  if (!r.ok || !fs.existsSync(exe)) {
    updating = false;
    lastFailedChange = startedChange;
    return { ok: false, message: r.log.slice(-1500) || 'O instalador não foi gerado.' };
  }
  // instala por cima em silêncio e reabre o app no fim
  spawn(exe, ['/S', '--force-run'], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
  setTimeout(() => {
    quitting = true;
    for (const h of active.values()) h.cancel();
    app.exit(0);
  }, 300);
  return { ok: true, message: 'Instalando a versão nova. O app vai fechar e abrir de novo sozinho.' };
}

/** Atualização automática: quando o código mudou, ninguém mexe nele há 2 minutos e nenhum agente está rodando. */
function autoUpdateTick() {
  if (updating || active.size > 0) return;
  if (!app.isPackaged && process.env.AGENT_HUB_DEV === '1') return; // o modo dev já cuida disso
  if (!loadSettings().autoUpdate) return;
  const src = sourceInfo();
  if (!src) return;
  const latest = latestSourceChange(src.projectDir);
  if (latest <= src.builtAt + 2000) return;
  if (Date.now() - latest < 2 * 60_000) return;
  if (latest === lastFailedChange) return; // a última tentativa com esse código falhou; espera a próxima mudança
  rebuildAndRestart().then((r) => {
    if (!r.ok) send('update:failed', r.message);
  });
}

// ---------- ciclo de vida ----------
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', showWindow);

  app.whenReady().then(() => {
    failStaleRuns();
    registerIpc();
    createWindow();
    createTray();
    watchBuild();
    tick();
    setInterval(tick, 30_000);
    setInterval(autoUpdateTick, 60_000);
  });

  app.on('before-quit', () => {
    quitting = true;
    for (const h of active.values()) h.cancel();
  });

  app.on('window-all-closed', () => {
    // fica na bandeja; o menu da bandeja encerra o app
    if (quitting) app.quit();
  });
}
