import { useState } from 'react';
import type { Agent } from '../../shared/types';
import { DAY_LABELS } from '../../shared/schedule';
import { MODEL_OPTIONS, pendingPlaceholders } from '../templates';

interface Props {
  initial: Agent;
  isNew: boolean;
  onSave: (agent: Agent) => void;
  onDelete?: () => void;
}

const field = 'w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-indigo-500';
const label = 'block text-sm font-medium text-zinc-300 mb-1';

export default function AgentForm({ initial, isNew, onSave, onDelete }: Props) {
  const [a, setA] = useState<Agent>(initial);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const set = <K extends keyof Agent>(k: K, v: Agent[K]) => setA((prev) => ({ ...prev, [k]: v }));
  const setSched = <K extends keyof Agent['schedule']>(k: K, v: Agent['schedule'][K]) =>
    setA((prev) => ({ ...prev, schedule: { ...prev.schedule, [k]: v } }));

  const toggleDay = (d: number) =>
    setSched('days', a.schedule.days.includes(d) ? a.schedule.days.filter((x) => x !== d) : [...a.schedule.days, d].sort());

  const pending = pendingPlaceholders(a.prompt);
  const noDays = a.schedule.enabled && a.schedule.days.length === 0;
  const valid = a.name.trim().length > 0 && a.prompt.trim().length > 0 && !noDays;
  const knownModel = MODEL_OPTIONS.some((m) => m.value === a.model);
  const modelHint = MODEL_OPTIONS.find((m) => m.value === a.model)?.hint ?? 'Nome de modelo personalizado, repassado ao Claude Code.';

  return (
    <div className="p-8 max-w-3xl space-y-5">
      <div className="grid grid-cols-[80px_1fr] gap-3">
        <div>
          <label className={label}>Ícone</label>
          <input className={`${field} text-center text-xl`} value={a.icon} maxLength={4} onChange={(e) => set('icon', e.target.value)} />
        </div>
        <div>
          <label className={label}>Nome</label>
          <input className={field} value={a.name} onChange={(e) => set('name', e.target.value)} placeholder="Ex.: Resumo de e-mails" />
        </div>
      </div>

      <div>
        <label className={label}>Descrição curta</label>
        <input className={field} value={a.description} onChange={(e) => set('description', e.target.value)} />
      </div>

      <div>
        <label className={label}>Instruções do agente (prompt)</label>
        <textarea
          className={`${field} font-mono leading-relaxed`}
          rows={16}
          value={a.prompt}
          onChange={(e) => set('prompt', e.target.value)}
          placeholder="Descreva o que o agente deve fazer, as fontes, o formato da resposta e as regras."
        />
        {pending.length > 0 && (
          <p className="mt-1 text-xs text-amber-300">Falta preencher: {pending.join(' ')}</p>
        )}
        <p className="mt-1 text-xs text-zinc-500">A data de hoje é adicionada automaticamente no começo. A resposta final do agente é o que aparece nos resultados.</p>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div className="col-span-2">
          <label className={label}>Ferramentas liberadas</label>
          <input className={field} value={a.allowedTools} onChange={(e) => set('allowedTools', e.target.value)} />
          <p className="mt-1 text-xs text-zinc-500">Padrão: WebSearch,WebFetch. Ler/editar arquivos e rodar comandos ficam sempre bloqueados.</p>
        </div>
        <div>
          <label className={label}>Limite (min)</label>
          <input
            type="number"
            min={1}
            className={field}
            value={a.timeoutMin}
            onChange={(e) => set('timeoutMin', Math.max(1, Number(e.target.value) || 1))}
          />
        </div>
      </div>

      <div>
        <label className={label}>Modelo</label>
        <select className={field} value={knownModel ? a.model : '__custom'} onChange={(e) => set('model', e.target.value === '__custom' ? 'claude-' : e.target.value)}>
          {MODEL_OPTIONS.map((m) => (
            <option key={m.value} value={m.value}>
              {m.label}
            </option>
          ))}
          <option value="__custom">Outro (digitar o nome)</option>
        </select>
        {!knownModel && <input className={`${field} mt-2`} value={a.model} onChange={(e) => set('model', e.target.value.trim())} placeholder="ex.: claude-sonnet-5-5" />}
        <p className="mt-1 text-xs text-zinc-500">{modelHint}</p>
      </div>

      <fieldset className="rounded-xl border border-zinc-800 p-4 space-y-3">
        <legend className="px-2 text-sm font-medium text-zinc-300">Agendamento</legend>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={a.schedule.enabled} onChange={(e) => setSched('enabled', e.target.checked)} />
          Rodar automaticamente enquanto o app estiver aberto (ou na bandeja)
        </label>
        <div className="flex flex-wrap items-center gap-2">
          {DAY_LABELS.map((d, i) => (
            <button
              key={d}
              type="button"
              onClick={() => toggleDay(i)}
              className={`rounded-md px-2.5 py-1 text-sm border ${
                a.schedule.days.includes(i) ? 'border-indigo-500 bg-indigo-500/15 text-indigo-200' : 'border-zinc-700 text-zinc-400'
              }`}
            >
              {d}
            </button>
          ))}
          <input type="time" className={`${field} !w-auto ml-2`} value={a.schedule.time} onChange={(e) => setSched('time', e.target.value || '07:00')} />
        </div>
        {noDays && <p className="text-xs text-amber-300">Escolha pelo menos um dia para o agendamento.</p>}
        <label className="flex items-center gap-2 text-sm text-zinc-300">
          <input type="checkbox" checked={a.schedule.catchUp} onChange={(e) => setSched('catchUp', e.target.checked)} />
          Se o PC estava desligado no horário, rodar assim que o app abrir
        </label>
      </fieldset>

      <div className="flex items-center gap-3 pt-2">
        <button
          disabled={!valid}
          onClick={() => onSave({ ...a, name: a.name.trim(), icon: a.icon.trim() || '🤖' })}
          className="rounded-lg bg-indigo-500 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-400 disabled:opacity-40"
        >
          {isNew ? 'Criar agente' : 'Salvar alterações'}
        </button>
        {!isNew && onDelete && (
          <button
            onClick={() => (confirmDelete ? onDelete() : setConfirmDelete(true))}
            className="rounded-lg border border-red-500/40 px-4 py-2 text-sm text-red-300 hover:bg-red-500/10"
          >
            {confirmDelete ? 'Confirmar: apagar agente' : 'Apagar agente'}
          </button>
        )}
      </div>
    </div>
  );
}
