import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Agent, AppInfo, EngineCheck, RunMeta } from '../shared/types';
import Dashboard from './components/Dashboard';
import AgentView from './components/AgentView';
import NewAgent from './components/NewAgent';
import HistoryView from './components/HistoryView';
import SettingsView from './components/SettingsView';
import { newId } from './util';

type View = { kind: 'dashboard' } | { kind: 'agent'; id: string; runId?: string } | { kind: 'new' } | { kind: 'history' } | { kind: 'settings' };

export default function App() {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [runs, setRuns] = useState<RunMeta[]>([]);
  const [view, setView] = useState<View>({ kind: 'dashboard' });
  const [engine, setEngine] = useState<EngineCheck | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [appInfo, setAppInfo] = useState<AppInfo | null>(null);
  const [updatingApp, setUpdatingApp] = useState(false);

  const refreshRuns = useCallback(async () => setRuns(await window.hub.listRuns()), []);

  useEffect(() => {
    window.hub.listAgents().then(setAgents);
    refreshRuns();
    window.hub.checkEngine().then(setEngine);

    const offRun = window.hub.onRunEvent((m) => {
      setRuns((prev) => {
        const i = prev.findIndex((r) => r.id === m.id);
        if (i >= 0) {
          const copy = [...prev];
          copy[i] = m;
          return copy;
        }
        return [m, ...prev];
      });
    });
    const offNav = window.hub.onNavigate((id) => setView({ kind: 'agent', id }));
    const offUpd = window.hub.onUpdateFailed(() => setToast('A atualização automática falhou. Veja em Configurações.'));
    const loadInfo = () => window.hub.appInfo().then(setAppInfo);
    loadInfo();
    const infoTimer = setInterval(loadInfo, 60_000);
    return () => {
      offRun();
      offNav();
      offUpd();
      clearInterval(infoTimer);
    };
  }, [refreshRuns]);

  const flash = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const run = async (id: string, extra?: string) => {
    const res = await window.hub.runAgent(id, extra);
    if (!res.ok) flash(res.message ?? 'Não foi possível iniciar.');
  };

  const toggleSchedule = async (agent: Agent) => {
    const next = { ...agent, schedule: { ...agent.schedule, enabled: !agent.schedule.enabled } };
    if (next.schedule.enabled && next.schedule.days.length === 0) {
      flash('Escolha os dias em Configurar antes de ativar.');
      return;
    }
    setAgents(await window.hub.saveAgent(next));
  };

  const duplicate = async (agent: Agent) => {
    const copy: Agent = {
      ...agent,
      id: newId(),
      name: `${agent.name} (cópia)`,
      schedule: { ...agent.schedule, enabled: false },
      lastScheduledDate: undefined,
      createdAt: new Date().toISOString(),
    };
    setAgents(await window.hub.saveAgent(copy));
    setView({ kind: 'agent', id: copy.id });
    flash('Agente duplicado (agendamento desligado).');
  };

  const exportAgent = async (id: string) => {
    const res = await window.hub.exportAgent(id);
    if (res.ok) flash('Agente exportado.');
  };

  const saveAgent = async (agent: Agent) => {
    setAgents(await window.hub.saveAgent(agent));
    setView({ kind: 'agent', id: agent.id });
    flash('Agente salvo.');
  };

  const deleteAgent = async (id: string) => {
    setAgents(await window.hub.deleteAgent(id));
    setView({ kind: 'dashboard' });
    refreshRuns();
  };

  const unreadByAgent = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of runs) if (r.status === 'done' && !r.read) m.set(r.agentId, (m.get(r.agentId) ?? 0) + 1);
    return m;
  }, [runs]);
  const runningIds = useMemo(() => new Set(runs.filter((r) => r.status === 'running').map((r) => r.agentId)), [runs]);

  const currentAgent = view.kind === 'agent' ? agents.find((a) => a.id === view.id) : undefined;

  const navBtn = (active: boolean) =>
    `flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm ${active ? 'bg-zinc-800 text-zinc-50' : 'text-zinc-300 hover:bg-zinc-900'}`;

  return (
    <div className="flex h-full">
      <nav className="flex w-64 shrink-0 flex-col border-r border-zinc-800 bg-zinc-950 p-3">
        <div className="px-3 pb-4 pt-2 text-lg font-semibold text-zinc-50">Agent Hub</div>
        <button className={navBtn(view.kind === 'dashboard')} onClick={() => setView({ kind: 'dashboard' })}>
          <span>▦</span> Painel
        </button>

        <div className="mt-4 px-3 pb-1 text-xs uppercase tracking-wide text-zinc-500">Agentes</div>
        <div className="min-h-0 flex-1 space-y-0.5 overflow-y-auto">
          {agents.map((a) => (
            <button key={a.id} className={navBtn(view.kind === 'agent' && view.id === a.id)} onClick={() => setView({ kind: 'agent', id: a.id })}>
              <span>{a.icon}</span>
              <span className="min-w-0 flex-1 truncate">{a.name}</span>
              {runningIds.has(a.id) && <span className="h-2 w-2 animate-pulse rounded-full bg-indigo-400" title="Rodando" />}
              {(unreadByAgent.get(a.id) ?? 0) > 0 && (
                <span className="rounded-full bg-indigo-500 px-1.5 text-[11px] text-white">{unreadByAgent.get(a.id)}</span>
              )}
            </button>
          ))}
          <button className={navBtn(view.kind === 'new')} onClick={() => setView({ kind: 'new' })}>
            <span>＋</span> Novo agente
          </button>
        </div>

        <button className={navBtn(view.kind === 'history')} onClick={() => setView({ kind: 'history' })}>
          <span>🔍</span> Histórico
        </button>
        <button className={navBtn(view.kind === 'settings')} onClick={() => setView({ kind: 'settings' })}>
          <span>⚙</span> Configurações
        </button>
      </nav>

      <main className="relative min-w-0 flex-1 overflow-y-auto">
        {appInfo?.updateAvailable && view.kind !== 'settings' && (
          <div className="flex items-center gap-3 border-b border-indigo-500/30 bg-indigo-500/10 px-8 py-3 text-sm text-indigo-200">
            <span className="flex-1">Tem uma versão nova do app pronta no código.{runningIds.size > 0 ? ' Espere os agentes terminarem para atualizar.' : ''}</span>
            <button
              disabled={updatingApp || runningIds.size > 0}
              className="rounded-md border border-indigo-400/40 px-2.5 py-1 hover:bg-indigo-500/10 disabled:opacity-40"
              onClick={async () => {
                setUpdatingApp(true);
                const r = await window.hub.rebuildApp();
                if (!r.ok) {
                  setUpdatingApp(false);
                  flash('Não deu para atualizar. Veja em Configurações.');
                }
              }}
            >
              {updatingApp ? 'Atualizando...' : 'Atualizar agora'}
            </button>
          </div>
        )}

        {engine && !engine.ok && view.kind !== 'settings' && (
          <div className="flex items-center gap-3 border-b border-amber-500/30 bg-amber-500/10 px-8 py-3 text-sm text-amber-200">
            <span className="flex-1">{engine.detail}</span>
            <button className="rounded-md border border-amber-500/40 px-2.5 py-1 hover:bg-amber-500/10" onClick={() => setView({ kind: 'settings' })}>
              Configurar
            </button>
          </div>
        )}

        {view.kind === 'dashboard' && (
          <Dashboard
            agents={agents}
            runs={runs}
            onOpen={(id) => setView({ kind: 'agent', id })}
            onRun={run}
            onCancel={(rid) => window.hub.cancelRun(rid)}
            onNew={() => setView({ kind: 'new' })}
            onToggleSchedule={toggleSchedule}
          />
        )}

        {view.kind === 'agent' && currentAgent && (
          <div className="h-full">
            <AgentView
              agent={currentAgent}
              runs={runs.filter((r) => r.agentId === currentAgent.id)}
              initialRunId={view.kind === 'agent' ? view.runId : undefined}
              onRun={(extra) => run(currentAgent.id, extra)}
              onDuplicate={() => duplicate(currentAgent)}
              onExport={() => exportAgent(currentAgent.id)}
              onCancel={(rid) => window.hub.cancelRun(rid)}
              onSave={saveAgent}
              onDelete={() => deleteAgent(currentAgent.id)}
              onRunsChanged={refreshRuns}
            />
          </div>
        )}

        {view.kind === 'new' && (
          <NewAgent
            onSave={saveAgent}
            onImported={(list, id) => {
              setAgents(list);
              setView({ kind: 'agent', id });
              flash('Agente importado (agendamento desligado).');
            }}
          />
        )}

        {view.kind === 'history' && <HistoryView agents={agents} onOpen={(agentId, runId) => setView({ kind: 'agent', id: agentId, runId })} />}

        {view.kind === 'settings' && <SettingsView onEngineChecked={setEngine} />}

        {toast && (
          <div className="fixed bottom-6 right-6 rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2 text-sm text-zinc-100 shadow-lg">{toast}</div>
        )}
      </main>
    </div>
  );
}
