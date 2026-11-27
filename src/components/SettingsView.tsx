import { useEffect, useState } from 'react';
import type { AppInfo, EngineCheck, Settings } from '../../shared/types';

const field = 'w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-indigo-500';

export default function SettingsView({ onEngineChecked }: { onEngineChecked: (c: EngineCheck) => void }) {
  const [s, setS] = useState<Settings | null>(null);
  const [saved, setSaved] = useState(false);
  const [check, setCheck] = useState<EngineCheck | null>(null);
  const [checking, setChecking] = useState(false);
  const [info, setInfo] = useState<AppInfo | null>(null);
  const [updating, setUpdating] = useState(false);
  const [updateMsg, setUpdateMsg] = useState<string | null>(null);

  useEffect(() => {
    window.hub.getSettings().then(setS);
    window.hub.appInfo().then(setInfo);
  }, []);

  if (!s) return null;

  const save = async (next: Settings) => {
    setS(next);
    await window.hub.saveSettings(next);
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  };

  const test = async () => {
    setChecking(true);
    await window.hub.saveSettings(s);
    const c = await window.hub.checkEngine();
    setCheck(c);
    onEngineChecked(c);
    setChecking(false);
  };

  const update = async () => {
    setUpdating(true);
    setUpdateMsg(null);
    const res = await window.hub.rebuildApp();
    if (!res.ok) {
      setUpdating(false);
      setUpdateMsg(res.message);
    } else {
      setUpdateMsg(res.message);
    }
  };

  return (
    <div className="p-8 max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-zinc-50">Configurações</h1>
        {saved && <p className="mt-1 text-sm text-emerald-300">Salvo.</p>}
      </div>

      <section className="space-y-3 rounded-xl border border-zinc-800 p-5">
        <h2 className="font-medium text-zinc-100">Motor: Claude Code</h2>
        <p className="text-sm text-zinc-400">
          Os agentes rodam com o Claude Code instalado no seu PC (usa o login que você já fez nele). Se o comando "claude" não funcionar no terminal, informe o caminho
          completo do executável abaixo.
        </p>
        <input
          className={field}
          value={s.claudePath}
          placeholder='vazio = usar "claude" do PATH'
          onChange={(e) => setS({ ...s, claudePath: e.target.value })}
          onBlur={() => save(s)}
        />
        <div className="flex items-center gap-3">
          <button onClick={test} disabled={checking} className="rounded-lg bg-indigo-500 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-400 disabled:opacity-50">
            {checking ? 'Testando...' : 'Testar instalação'}
          </button>
          {check && <span className={`text-sm ${check.ok ? 'text-emerald-300' : 'text-red-300'}`}>{check.detail}</span>}
        </div>
      </section>

      <section className="space-y-3 rounded-xl border border-zinc-800 p-5">
        <h2 className="font-medium text-zinc-100">Comportamento</h2>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={s.closeToTray} onChange={(e) => save({ ...s, closeToTray: e.target.checked })} />
          Fechar a janela mantém o app na bandeja (necessário para os agendamentos continuarem rodando)
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={s.notify} onChange={(e) => save({ ...s, notify: e.target.checked })} />
          Avisar pelo Windows quando um agente terminar
        </label>
      </section>

      {info && (
        <section className="space-y-3 rounded-xl border border-zinc-800 p-5">
          <h2 className="font-medium text-zinc-100">Atualização</h2>
          <p className="text-sm text-zinc-400">
            Versão {info.version}
            {info.builtAt ? `, compilada em ${new Date(info.builtAt).toLocaleString('pt-BR')}` : ''}.{' '}
            {info.canRebuild
              ? info.updateAvailable
                ? 'O código mudou desde esta versão.'
                : 'Você está na versão mais recente do código.'
              : 'Não encontrei a pasta do código-fonte, então esta versão não se atualiza.'}
          </p>
          {info.canRebuild && (
            <>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={s.autoUpdate} onChange={(e) => save({ ...s, autoUpdate: e.target.checked })} />
                Atualizar sozinho quando o código mudar (espera 2 minutos sem mudanças e nenhum agente rodando)
              </label>
              <button onClick={update} disabled={updating} className="rounded-lg bg-indigo-500 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-400 disabled:opacity-50">
                {updating ? 'Atualizando...' : 'Atualizar agora'}
              </button>
              {info.projectDir && <p className="text-xs text-zinc-500">Código em {info.projectDir}</p>}
            </>
          )}
          {updateMsg && <pre className="max-h-40 overflow-auto whitespace-pre-wrap rounded-lg bg-zinc-900 p-3 text-xs text-zinc-300">{updateMsg}</pre>}
        </section>
      )}
    </div>
  );
}
