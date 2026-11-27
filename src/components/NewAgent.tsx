import { useState } from 'react';
import type { Agent } from '../../shared/types';
import { blankAgent, fromTemplate, TEMPLATES } from '../templates';
import { newId } from '../util';
import AgentForm from './AgentForm';

interface Props {
  onSave: (agent: Agent) => void;
  onImported: (agents: Agent[], id: string) => void;
}

export default function NewAgent({ onSave, onImported }: Props) {
  const [draft, setDraft] = useState<Agent | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [desc, setDesc] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pick = (a: Agent) => {
    setDraft(a);
    setFormKey((k) => k + 1);
  };

  const generate = async () => {
    setBusy(true);
    setError(null);
    const res = await window.hub.draftAgent(desc);
    setBusy(false);
    if (!res.ok || !res.draft) {
      setError(res.message ?? 'Não deu certo. Tente de novo.');
      return;
    }
    pick({ ...blankAgent(newId()), ...res.draft });
  };

  const importFile = async () => {
    const res = await window.hub.importAgents();
    if (res.ok && res.message) onImported(res.agents, res.message);
    else if (res.message) setError(res.message);
  };

  if (draft) {
    return (
      <div>
        <div className="flex items-center gap-3 px-8 pt-8">
          <button onClick={() => setDraft(null)} className="rounded-lg border border-zinc-700 px-3 py-1.5 text-sm text-zinc-300 hover:bg-zinc-800">
            Voltar
          </button>
          <h1 className="text-2xl font-semibold text-zinc-50">Revise e crie</h1>
        </div>
        <AgentForm key={formKey} initial={draft} isNew onSave={onSave} />
      </div>
    );
  }

  return (
    <div className="max-w-4xl p-8">
      <h1 className="text-2xl font-semibold text-zinc-50">Novo agente</h1>
      <p className="mt-1 text-zinc-400">Descreva o que você quer, comece de um modelo pronto ou importe um agente de um arquivo.</p>

      <section className="mt-6 rounded-xl border border-indigo-500/30 bg-indigo-500/5 p-5">
        <h2 className="font-medium text-zinc-50">Descrever com suas palavras</h2>
        <p className="mt-1 text-sm text-zinc-400">
          O Claude escreve as instruções do agente para você. Depois você revisa e ajusta antes de criar. Quanto mais detalhe (fontes, filtros, formato), melhor.
        </p>
        <textarea
          value={desc}
          onChange={(e) => setDesc(e.target.value)}
          rows={4}
          disabled={busy}
          placeholder="Ex.: Todo dia de manhã, quero um resumo dos lançamentos de modelos de IA open source que rodam em GPU AMD, com link e se dá para rodar em 16 GB de VRAM."
          className="mt-3 w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-indigo-500"
        />
        <div className="mt-3 flex items-center gap-3">
          <button
            onClick={generate}
            disabled={busy || desc.trim().length < 10}
            className="rounded-lg bg-indigo-500 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-400 disabled:opacity-40"
          >
            {busy ? 'Montando o agente...' : 'Montar agente'}
          </button>
          {busy && <span className="text-sm text-zinc-400">Leva de 20 segundos a 1 minuto.</span>}
          {error && <span className="text-sm text-red-300">{error}</span>}
        </div>
      </section>

      <h2 className="mb-3 mt-8 text-sm font-medium uppercase tracking-wide text-zinc-500">Modelos prontos</h2>
      <div className="grid gap-3 md:grid-cols-2">
        {TEMPLATES.map((t) => (
          <button
            key={t.id}
            onClick={() => pick(fromTemplate(t, newId()))}
            className="flex gap-3 rounded-xl border border-zinc-800 bg-zinc-900/60 p-4 text-left hover:border-indigo-500/60"
          >
            <span className="text-2xl leading-none">{t.icon}</span>
            <span>
              <span className="block font-medium text-zinc-100">{t.name}</span>
              <span className="mt-0.5 block text-sm text-zinc-400">{t.description}</span>
            </span>
          </button>
        ))}
        <button
          onClick={() => pick(blankAgent(newId()))}
          className="flex gap-3 rounded-xl border border-dashed border-zinc-700 p-4 text-left hover:border-indigo-500/60"
        >
          <span className="text-2xl leading-none">＋</span>
          <span>
            <span className="block font-medium text-zinc-100">Em branco</span>
            <span className="mt-0.5 block text-sm text-zinc-400">Escreva o prompt do zero.</span>
          </span>
        </button>
        <button onClick={importFile} className="flex gap-3 rounded-xl border border-dashed border-zinc-700 p-4 text-left hover:border-indigo-500/60">
          <span className="text-2xl leading-none">📥</span>
          <span>
            <span className="block font-medium text-zinc-100">Importar de arquivo</span>
            <span className="mt-0.5 block text-sm text-zinc-400">Um agente exportado de outro Agent Hub (.agent.json).</span>
          </span>
        </button>
      </div>
    </div>
  );
}
