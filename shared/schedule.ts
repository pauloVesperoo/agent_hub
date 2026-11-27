import type { Schedule } from './types';

export const DAY_LABELS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

function parseTime(time: string): [number, number] {
  const [h, m] = time.split(':').map(Number);
  return [Number.isFinite(h) ? h : 0, Number.isFinite(m) ? m : 0];
}

export function localDateKey(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Próxima execução prevista (ou null se agendamento desligado). */
export function nextRun(s: Schedule, from: Date = new Date()): Date | null {
  if (!s.enabled || s.days.length === 0) return null;
  const [h, m] = parseTime(s.time);
  for (let i = 0; i < 8; i++) {
    const d = new Date(from);
    d.setDate(from.getDate() + i);
    d.setHours(h, m, 0, 0);
    if (d > from && s.days.includes(d.getDay())) return d;
  }
  return null;
}

/** Deve rodar agora? lastKey = data (local) da última execução agendada. */
export function isDue(s: Schedule, lastKey: string | undefined, now: Date = new Date()): boolean {
  if (!s.enabled || !s.days.includes(now.getDay())) return false;
  if (lastKey === localDateKey(now)) return false;
  const [h, m] = parseTime(s.time);
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const target = h * 60 + m;
  return s.catchUp ? nowMin >= target : nowMin === target;
}

export function describeSchedule(s: Schedule): string {
  if (!s.enabled) return 'Agendamento desligado';
  if (s.days.length === 7) return `Todo dia às ${s.time}`;
  if (s.days.length === 5 && [1, 2, 3, 4, 5].every((d) => s.days.includes(d))) {
    return `Seg a sex às ${s.time}`;
  }
  return `${s.days.map((d) => DAY_LABELS[d]).join(', ')} às ${s.time}`;
}
