import type { Agent, RunMeta } from '../../shared/types';
import { describeSchedule, nextRun } from '../../shared/schedule';
import { fmtDateTime, fmtRelative, STATUS_LABEL, STATUS_STYLE } from '../util';

interface Props {
  agents: Agent[];
  runs: RunMeta[];
  onOpen: (agentId: string) => void;
  onRun: (agentId: string) => void;
  onCancel: (runId: string) => void;
  onNew: () => void;
  onToggleSchedule: (agent: Agent) => void;
}

export default function Dashboard({ agents, runs, onOpen, onRun, onCancel, onNew, onToggleSchedule }: Props) {
  return (
    <div className="p-8 max-w-5xl">
      <h1 className="text-2xl font-semibold text-zinc-50">Painel</h1>
      <p className="text-zinc-400 mt-1">Seus agentes, o que estão fazendo e o que entregaram por último.</p>

      <div className="grid gap-4 mt-6 md:grid-cols-2">
        {agents.map((agent) => {
          const mine = runs.filter((r) => r.agentId === agent.id);
          const running = mine.find((r) => r.status === 'running');
          const last = mine.find((r) => r.status !== 'running');
          const unread = mine.filter((r) => r.status === 'done' && !r.read).length;
          const next = nextRun(agent.schedule);

          return (
            <div key={agent.id} className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-5 flex flex-col">
              <div className="flex items-start gap-3">
                <div className="text-3xl leading-none">{agent.icon}</div>
                <div className="min-w-0 flex-1">
                  <button onClick={() => onOpen(agent.id)} className="text-left text-lg font-medium text-zinc-50 hover:text-indigo-300">
                    {agent.name}
                  </button>
                  <p className="text-sm text-zinc-400 mt-0.5">{agent.description}</p>
                </div>
                {unread > 0 && (
                  <span className="shrink-0 rounded-full bg-indigo-500 px-2 py-0.5 text-xs font-medium text-white">
                    {unread} novo{unread > 1 ? 's' : ''}
                  </span>
                )}
              </div>

              <div className="mt-4 space-y-1.5 text-sm text-zinc-400">
                <div>
                  {running ? (
                    <span className={`rounded px-1.5 py-0.5 text-xs ${STATUS_STYLE.running}`}>Rodando desde {fmtDateTime(running.startedAt)}</span>
                  ) : last ? (
                    <>
                      Última execução {fmtRelative(last.startedAt)}{' '}
                      <span className={`rounded px-1.5 py-0.5 text-xs ${STATUS_STYLE[last.status]}`}>{STATUS_LABEL[last.status]}</span>
                    </>
                  ) : (
                    'Ainda não rodou'
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => onToggleSchedule(agent)}
                    title={agent.schedule.enabled ? 'Pausar agendamento' : 'Ativar agendamento'}
                    className={`rounded-full border px-2 py-0.5 text-xs ${
                      agent.schedule.enabled ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300' : 'border-zinc-700 text-zinc-400'
                    }`}
                  >
                    {agent.schedule.enabled ? 'Ativo' : 'Pausado'}
                  </button>
                  <span>
                  {describeSchedule(agent.schedule)}
                  {next && <span className="text-zinc-500"> (próxima: {fmtDateTime(next)})</span>}
                  </span>
                </div>
              </div>

              <div className="mt-5 flex gap-2">
                {running ? (
                  <button onClick={() => onCancel(running.id)} className="rounded-lg border border-red-500/40 px-3 py-1.5 text-sm text-red-300 hover:bg-red-500/10">
                    Cancelar
                  </button>
                ) : (
                  <button onClick={() => onRun(agent.id)} className="rounded-lg bg-indigo-500 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-400">
                    Rodar agora
                  </button>
                )}
                <button onClick={() => onOpen(agent.id)} className="rounded-lg border border-zinc-700 px-3 py-1.5 text-sm text-zinc-200 hover:bg-zinc-800">
                  Ver resultados
                </button>
              </div>
            </div>
          );
        })}

        <button
          onClick={onNew}
          className="rounded-xl border border-dashed border-zinc-700 p-5 text-zinc-400 hover:border-indigo-500 hover:text-indigo-300 min-h-[160px]"
        >
          + Novo agente
        </button>
      </div>
    </div>
  );
}
