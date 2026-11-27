import { useEffect, useState } from 'react';
import type { Agent, RunMeta } from '../../shared/types';
import { fmtDateTime, STATUS_LABEL, STATUS_STYLE } from '../util';

interface Props {
  agents: Agent[];
  onOpen: (agentId: string, runId: string) => void;
}

export default function HistoryView({ agents, onOpen }: Props) {
  const [q, setQ] = useState('');
  const [agentId, setAgentId] = useState('');
  const [onlyFav, setOnlyFav] = useState(false);
  const [results, setResults] = useState<RunMeta[]>([]);

  useEffect(() => {
    const t = setTimeout(() => window.hub.searchRuns(q).then(setResults), 200);
    return () => clearTimeout(t);
  }, [q]);

  const shown = results.filter((r) => (!agentId || r.agentId === agentId) && (!onlyFav || r.favorite));
  const icon = (id: string) => agents.find((a) => a.id === id)?.icon ?? '🤖';

  return (
    <div className="max-w-4xl p-8">
      <h1 className="text-2xl font-semibold text-zinc-50">Histórico</h1>
      <p className="mt-1 text-zinc-400">Busque em tudo que seus agentes já entregaram.</p>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Buscar por empresa, palavra, link..."
          className="min-w-[240px] flex-1 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-indigo-500"
        />
        <select
          value={agentId}
          onChange={(e) => setAgentId(e.target.value)}
          className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-zinc-100"
        >
          <option value="">Todos os agentes</option>
          {agents.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
        <label className="flex items-center gap-1.5 text-sm text-zinc-300">
          <input type="checkbox" checked={onlyFav} onChange={(e) => setOnlyFav(e.target.checked)} /> só favoritos
        </label>
      </div>

      <div className="mt-5 divide-y divide-zinc-900 rounded-xl border border-zinc-800">
        {shown.length === 0 && <p className="p-6 text-sm text-zinc-500">Nada encontrado.</p>}
        {shown.map((r) => (
          <button key={r.id} onClick={() => onOpen(r.agentId, r.id)} className="block w-full px-4 py-3 text-left hover:bg-zinc-900">
            <div className="flex items-center gap-2 text-sm">
              <span>{icon(r.agentId)}</span>
              <span className="font-medium text-zinc-200">{r.agentName}</span>
              <span className="text-zinc-500">{fmtDateTime(r.startedAt)}</span>
              {r.favorite && <span>★</span>}
              <span className={`ml-auto rounded px-1.5 py-0.5 text-[11px] ${STATUS_STYLE[r.status]}`}>{STATUS_LABEL[r.status]}</span>
            </div>
            <p className="mt-1 line-clamp-2 text-xs text-zinc-500">{r.preview}</p>
          </button>
        ))}
      </div>
    </div>
  );
}
