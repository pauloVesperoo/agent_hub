import type { RunMeta, RunStatus } from '../shared/types';

export function fmtDateTime(iso: string | Date): string {
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  return d.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function fmtRelative(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return 'agora há pouco';
  if (min < 60) return `há ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `há ${h} h`;
  const d = Math.floor(h / 24);
  return d === 1 ? 'ontem' : `há ${d} dias`;
}

export function fmtDuration(run: Pick<RunMeta, 'startedAt' | 'finishedAt'>): string {
  const end = run.finishedAt ? new Date(run.finishedAt).getTime() : Date.now();
  const sec = Math.max(0, Math.round((end - new Date(run.startedAt).getTime()) / 1000));
  if (sec < 60) return `${sec}s`;
  return `${Math.floor(sec / 60)}min ${sec % 60}s`;
}

export const STATUS_LABEL: Record<RunStatus, string> = {
  running: 'Rodando',
  done: 'Concluído',
  error: 'Falhou',
  cancelled: 'Cancelado',
};

export const STATUS_STYLE: Record<RunStatus, string> = {
  running: 'bg-indigo-500/15 text-indigo-300',
  done: 'bg-emerald-500/15 text-emerald-300',
  error: 'bg-red-500/15 text-red-300',
  cancelled: 'bg-zinc-500/20 text-zinc-300',
};

export function newId(): string {
  return crypto.randomUUID();
}
