import { useEffect, useState } from 'react';
import type { Agent, Run, RunMeta } from '../../shared/types';
import AgentForm from './AgentForm';
import Markdown from './Markdown';
import { fmtDateTime, fmtDuration, STATUS_LABEL, STATUS_STYLE } from '../util';

interface Props {
  agent: Agent;
  runs: RunMeta[];
  initialRunId?: string | null;
  onRun: (extra?: string) => void;
  onDuplicate: () => void;
  onExport: () => void;
  onCancel: (runId: string) => void;
  onSave: (agent: Agent) => void;
  onDelete: () => void;
  onRunsChanged: () => void;
}

export default function AgentView({ agent, runs, initialRunId, onRun, onDuplicate, onExport, onCancel, onSave, onDelete, onRunsChanged }: Props) {
  const [tab, setTab] = useState<'results' | 'config'>('results');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selected, setSelected] = useState<Run | null>(null);
  const [onlyFav, setOnlyFav] = useState(false);
  const [extraOpen, setExtraOpen] = useState(false);
  const [extra, setExtra] = useState('');

  const running = runs.find((r) => r.status === 'running');
  const visible = onlyFav ? runs.filter((r) => r.favorite) : runs;

  // ao trocar de agente, volta para os resultados
  useEffect(() => {
    setTab('results');
    setSelectedId(initialRunId ?? null);
    setSelected(null);
    setExtraOpen(false);
  }, [agent.id, initialRunId]);

  // seleciona automaticamente o resultado mais recente
  useEffect(() => {
    if (!selectedId && runs.length > 0) setSelectedId(runs[0].id);
  }, [runs, selectedId]);

  // carrega o resultado completo; recarrega quando o status muda (ex.: terminou)
  const selectedStatus = runs.find((r) => r.id === selectedId)?.status;
  useEffect(() => {
    if (!selectedId) {
      setSelected(null);
      return;
    }
    let alive = true;
    window.hub.getRun(selectedId).then((r) => {
      if (!alive) return;
      setSelected(r);
      if (r && r.status !== 'running' && !r.read) {
        window.hub.updateRun(r.id, { read: true }).then(onRunsChanged);
      }
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, selectedStatus]);

  const toggleFav = async () => {
    if (!selected) return;
    await window.hub.updateRun(selected.id, { favorite: !selected.favorite });
    setSelected({ ...selected, favorite: !selected.favorite });
    onRunsChanged();
  };

  const remove = async () => {
    if (!selected) return;
    await window.hub.deleteRun(selected.id);
    setSelectedId(null);
    setSelected(null);
    onRunsChanged();
  };

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center gap-4 border-b border-zinc-800 px-8 py-4">
        <div className="text-3xl">{agent.icon}</div>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-xl font-semibold text-zinc-50">{agent.name}</h1>
          <p className="truncate text-sm text-zinc-400">{agent.description}</p>
        </div>
        <div className="flex rounded-lg border border-zinc-800 p-0.5 text-sm">
          {(['results', 'config'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`rounded-md px-3 py-1 ${tab === t ? 'bg-zinc-800 text-zinc-50' : 'text-zinc-400 hover:text-zinc-200'}`}
            >
              {t === 'results' ? 'Resultados' : 'Configurar'}
            </button>
          ))}
        </div>
        {running ? (
          <button onClick={() => onCancel(running.id)} className="rounded-lg border border-red-500/40 px-3 py-1.5 text-sm text-red-300 hover:bg-red-500/10">
            Cancelar
          </button>
        ) : (
          <div className="flex">
            <button onClick={() => onRun()} className="rounded-l-lg bg-indigo-500 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-400">
              Rodar agora
            </button>
            <button
              onClick={() => setExtraOpen((v) => !v)}
              title="Rodar com instrução extra"
              className="rounded-r-lg border-l border-indigo-400/50 bg-indigo-500 px-2 text-sm text-white hover:bg-indigo-400"
            >
              ▾
            </button>
          </div>
        )}
      </header>

      {extraOpen && !running && (
        <div className="flex items-start gap-3 border-b border-zinc-800 bg-zinc-900/60 px-8 py-3">
          <textarea
            value={extra}
            onChange={(e) => setExtra(e.target.value)}
            rows={2}
            autoFocus
            placeholder="Instrução só para esta execução. Ex.: foque só em lançamentos da Meta hoje, ou pesquise sobre RAG com bancos vetoriais."
            className="flex-1 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-indigo-500"
          />
          <button
            onClick={() => {
              onRun(extra);
              setExtra('');
              setExtraOpen(false);
              setTab('results');
              setSelectedId(null);
            }}
            disabled={!extra.trim()}
            className="rounded-lg bg-indigo-500 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-400 disabled:opacity-40"
          >
            Rodar com isso
          </button>
        </div>
      )}

      {tab === 'config' ? (
        <div className="min-h-0 flex-1 overflow-y-auto">
          <AgentForm key={agent.id} initial={agent} isNew={false} onSave={onSave} onDelete={onDelete} />
          <div className="flex gap-2 px-8 pb-8">
            <button onClick={onDuplicate} className="rounded-lg border border-zinc-700 px-3 py-1.5 text-sm text-zinc-200 hover:bg-zinc-800">
              Duplicar agente
            </button>
            <button onClick={onExport} className="rounded-lg border border-zinc-700 px-3 py-1.5 text-sm text-zinc-200 hover:bg-zinc-800">
              Exportar para arquivo
            </button>
          </div>
        </div>
      ) : (
        <div className="grid min-h-0 flex-1 grid-cols-[300px_1fr]">
          <aside className="flex min-h-0 flex-col border-r border-zinc-800">
            <div className="flex items-center justify-between px-4 py-2 text-xs text-zinc-500">
              <span>{runs.length} execuç{runs.length === 1 ? 'ão' : 'ões'}</span>
              <label className="flex items-center gap-1.5">
                <input type="checkbox" checked={onlyFav} onChange={(e) => setOnlyFav(e.target.checked)} /> só favoritos
              </label>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto">
              {visible.length === 0 && <p className="px-4 py-6 text-sm text-zinc-500">Nada por aqui ainda. Clique em "Rodar agora".</p>}
              {visible.map((r) => (
                <button
                  key={r.id}
                  onClick={() => setSelectedId(r.id)}
                  className={`block w-full border-b border-zinc-900 px-4 py-3 text-left hover:bg-zinc-900 ${selectedId === r.id ? 'bg-zinc-900' : ''}`}
                >
                  <div className="flex items-center gap-2 text-sm">
                    {r.status === 'done' && !r.read && <span className="h-2 w-2 rounded-full bg-indigo-400" />}
                    <span className="font-medium text-zinc-200">{fmtDateTime(r.startedAt)}</span>
                    {r.favorite && <span title="Favorito">★</span>}
                    <span className={`ml-auto rounded px-1.5 py-0.5 text-[11px] ${STATUS_STYLE[r.status]}`}>{STATUS_LABEL[r.status]}</span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs text-zinc-500">{r.preview || (r.status === 'running' ? 'Pesquisando...' : '')}</p>
                </button>
              ))}
            </div>
          </aside>

          <section className="min-h-0 overflow-y-auto">
            {!selected ? (
              <p className="p-8 text-zinc-500">Selecione uma execução.</p>
            ) : (
              <div className="p-8 max-w-3xl">
                <div className="mb-4 flex flex-wrap items-center gap-3 text-sm text-zinc-400">
                  <span className={`rounded px-1.5 py-0.5 text-xs ${STATUS_STYLE[selected.status]}`}>{STATUS_LABEL[selected.status]}</span>
                  <span>
                    {fmtDateTime(selected.startedAt)} · {fmtDuration(selected)} · {selected.trigger === 'schedule' ? 'agendado' : 'manual'} · modelo: {selected.model || 'padrão da conta'}
                  </span>
                  <div className="ml-auto flex gap-2">
                    <button onClick={toggleFav} className="rounded-md border border-zinc-700 px-2.5 py-1 hover:bg-zinc-800">
                      {selected.favorite ? '★ Favorito' : '☆ Favoritar'}
                    </button>
                    {selected.output && (
                      <button onClick={() => navigator.clipboard.writeText(selected.output)} className="rounded-md border border-zinc-700 px-2.5 py-1 hover:bg-zinc-800">
                        Copiar
                      </button>
                    )}
                    {selected.status !== 'running' && (
                      <button onClick={remove} className="rounded-md border border-zinc-700 px-2.5 py-1 hover:bg-zinc-800 hover:text-red-300">
                        Apagar
                      </button>
                    )}
                  </div>
                </div>

                {selected.extra && (
                  <p className="mb-4 rounded-lg border border-zinc-800 bg-zinc-900/60 p-3 text-sm text-zinc-300">
                    <span className="text-zinc-500">Instrução extra desta execução: </span>
                    {selected.extra}
                  </p>
                )}
                {selected.status === 'running' && (
                  <p className="rounded-lg border border-indigo-500/30 bg-indigo-500/10 p-4 text-indigo-200">
                    O agente está pesquisando. Isso costuma levar alguns minutos; você pode fechar a janela (ele continua na bandeja) e vai receber um aviso quando terminar.
                  </p>
                )}
                {selected.error && selected.status !== 'running' && (
                  <p className="mb-4 rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200 whitespace-pre-wrap">{selected.error}</p>
                )}
                {selected.output && <Markdown text={selected.output} />}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
