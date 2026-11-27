import { spawn, execFile, ChildProcess } from 'child_process';
import { randomUUID } from 'crypto';
import type { Agent, AgentDraft, EngineCheck, Run, RunTrigger, Settings } from '../shared/types';
import { saveRun, workspaceDir } from './store';

export const isWin = process.platform === 'win32';

export function command(settings: Settings): string {
  const c = settings.claudePath.trim() || 'claude';
  // com shell no Windows, caminho com espaço precisa de aspas
  return isWin && /\s/.test(c) && !c.startsWith('"') ? `"${c}"` : c;
}

export function killTree(child: ChildProcess) {
  if (!child.pid) return;
  if (isWin) {
    spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { windowsHide: true });
  } else {
    child.kill('SIGTERM');
  }
}

export function todayPt(): string {
  return new Date().toLocaleDateString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

/** Confere se o Claude Code está instalado e acessível. */
export function checkEngine(settings: Settings): Promise<EngineCheck> {
  return new Promise((resolve) => {
    const child = spawn(command(settings), ['--version'], { shell: isWin, windowsHide: true });
    let out = '';
    let err = '';
    const timer = setTimeout(() => {
      killTree(child);
      resolve({ ok: false, detail: 'O comando demorou demais para responder.' });
    }, 15000);
    child.stdout?.on('data', (d) => (out += d));
    child.stderr?.on('data', (d) => (err += d));
    child.on('error', () => {
      clearTimeout(timer);
      resolve({
        ok: false,
        detail:
          'Claude Code não encontrado. Instale (npm install -g @anthropic-ai/claude-code), abra um terminal e rode "claude" uma vez para fazer login. Ou informe o caminho do executável em Configurações.',
      });
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (code === 0) resolve({ ok: true, detail: `Claude Code ${out.trim()}` });
      else resolve({ ok: false, detail: (err || out).trim() || `Saiu com código ${code}.` });
    });
  });
}

export interface RunHandle {
  run: Run;
  cancel: () => void;
}

/**
 * Executa um agente com o Claude Code em modo não interativo (claude -p).
 * O prompt vai pela entrada padrão, então não há problema de aspas no Windows.
 * Só as ferramentas liberadas no agente (padrão: busca e leitura da web) são usadas;
 * ler/editar arquivos e rodar comandos ficam bloqueados.
 */
export function startRun(
  agent: Agent,
  trigger: RunTrigger,
  settings: Settings,
  onUpdate: (run: Run) => void,
  extra?: string,
): RunHandle {
  const run: Run = {
    id: randomUUID(),
    agentId: agent.id,
    agentName: agent.name,
    startedAt: new Date().toISOString(),
    status: 'running',
    trigger,
    output: '',
    favorite: false,
    read: false,
    model: agent.model.trim(),
    ...(extra?.trim() ? { extra: extra.trim() } : {}),
  };
  saveRun(run);
  onUpdate(run);

  const args = ['-p'];
  const allowed = agent.allowedTools.trim();
  if (allowed) args.push('--allowedTools', allowed.replace(/\s+/g, ''));
  args.push('--disallowedTools', 'Bash,Edit,Write,NotebookEdit');
  if (agent.model.trim()) args.push('--model', agent.model.trim());

  const extraBlock = extra?.trim()
    ? `\n\nINSTRUÇÃO EXTRA PARA ESTA EXECUÇÃO (vale só hoje, tem prioridade sobre o resto):\n${extra.trim()}`
    : '';
  const prompt = `Hoje é ${todayPt()} (fuso America/Sao_Paulo).\n\n${agent.prompt}${extraBlock}`;

  let stdout = '';
  let stderr = '';
  let cancelled = false;
  let finished = false;

  const finish = (patch: Partial<Run>) => {
    if (finished) return;
    finished = true;
    clearTimeout(timer);
    Object.assign(run, patch, { finishedAt: new Date().toISOString() });
    saveRun(run);
    onUpdate(run);
  };

  const child = spawn(command(settings), args, {
    cwd: workspaceDir(),
    shell: isWin,
    windowsHide: true,
    env: process.env,
  });

  const timer = setTimeout(() => {
    killTree(child);
    finish({
      status: 'error',
      output: stdout.trim(),
      error: `Passou do limite de ${agent.timeoutMin} minutos e foi interrompido.`,
    });
  }, Math.max(1, agent.timeoutMin) * 60_000);

  child.stdout?.setEncoding('utf8');
  child.stderr?.setEncoding('utf8');
  child.stdout?.on('data', (d: string) => (stdout += d));
  child.stderr?.on('data', (d: string) => (stderr += d));

  child.on('error', (e: NodeJS.ErrnoException) => {
    finish({
      status: 'error',
      error:
        e.code === 'ENOENT'
          ? 'Claude Code não encontrado. Veja a aba Configurações para testar a instalação.'
          : e.message,
    });
  });

  child.on('close', (code) => {
    if (cancelled) {
      finish({ status: 'cancelled', output: stdout.trim(), error: 'Cancelado por você.' });
    } else if (code === 0 && stdout.trim()) {
      finish({ status: 'done', output: stdout.trim() });
    } else {
      const msg = stderr.trim() || (code === 0 ? 'O agente terminou sem devolver resultado.' : `Claude Code saiu com código ${code}.`);
      finish({ status: 'error', output: stdout.trim(), error: msg });
    }
  });

  child.stdin?.on('error', () => {
    /* o processo pode fechar a entrada antes do fim; o 'close' trata o resultado */
  });
  child.stdin?.end(prompt, 'utf8');

  return {
    run,
    cancel: () => {
      if (finished) return;
      cancelled = true;
      killTree(child);
    },
  };
}

const draftPrompt = (description: string) => `Você ajuda a montar agentes de IA que rodam sozinhos, sem conversa, com acesso à busca e leitura da web. O usuário descreveu o que quer:

<<<
${description}
>>>

Crie as instruções (prompt) do agente. O prompt deve ser escrito em português do Brasil, em segunda pessoa para o agente, e conter:
- o objetivo e o contexto do usuário (só o que ele disse; não invente fatos sobre ele);
- um procedimento claro, com várias buscas variadas e como filtrar;
- as regras: nunca inventar informação, sempre dar o link da fonte, dizer quando não conseguiu confirmar algo;
- o formato exato da resposta final (a resposta final do agente é o que o usuário lê, então ela deve ser o relatório pronto, em Markdown, sem perguntas e sem pedir confirmação);
- nunca usar travessão longo, usar vírgula, dois pontos ou parênteses.

Responda SOMENTE com um objeto JSON válido, sem cercas de código e sem texto antes ou depois, neste formato:
{"name": "nome curto do agente", "description": "uma frase dizendo o que ele faz", "icon": "um único emoji", "prompt": "o prompt completo", "timeoutMin": 20}`;

/** Pede ao Claude Code (sem ferramentas) para montar o rascunho de um agente. */
export function draftAgent(
  description: string,
  settings: Settings,
): Promise<{ ok: boolean; draft?: AgentDraft; message?: string }> {
  return new Promise((resolve) => {
    const child = spawn(
      command(settings),
      ['-p', '--disallowedTools', 'Bash,Edit,Write,NotebookEdit,WebSearch,WebFetch'],
      { cwd: workspaceDir(), shell: isWin, windowsHide: true, env: process.env },
    );
    let out = '';
    let err = '';
    const timer = setTimeout(() => {
      killTree(child);
      resolve({ ok: false, message: 'Demorou demais para montar o agente. Tente de novo.' });
    }, 3 * 60_000);
    child.stdout?.setEncoding('utf8');
    child.stderr?.setEncoding('utf8');
    child.stdout?.on('data', (d: string) => (out += d));
    child.stderr?.on('data', (d: string) => (err += d));
    child.on('error', () => {
      clearTimeout(timer);
      resolve({ ok: false, message: 'Claude Code não encontrado. Veja Configurações.' });
    });
    child.on('close', () => {
      clearTimeout(timer);
      const a = out.indexOf('{');
      const b = out.lastIndexOf('}');
      if (a < 0 || b <= a) {
        resolve({ ok: false, message: (err || out).trim().slice(0, 300) || 'Não consegui montar o agente. Tente descrever de outro jeito.' });
        return;
      }
      try {
        const j = JSON.parse(out.slice(a, b + 1));
        if (typeof j.prompt !== 'string' || !j.prompt.trim()) throw new Error('sem prompt');
        resolve({
          ok: true,
          draft: {
            name: String(j.name ?? 'Novo agente').slice(0, 60),
            description: String(j.description ?? '').slice(0, 200),
            icon: String(j.icon ?? '🤖').slice(0, 4),
            prompt: j.prompt.replace(/—/g, ','),
            timeoutMin: Math.min(60, Math.max(5, Number(j.timeoutMin) || 20)),
          },
        });
      } catch {
        resolve({ ok: false, message: 'A resposta veio num formato inesperado. Tente de novo.' });
      }
    });
    child.stdin?.on('error', () => {
      /* o 'close' trata o resultado */
    });
    child.stdin?.end(draftPrompt(description), 'utf8');
  });
}

// usado só para testes manuais
export function versionOf(file: string): Promise<string> {
  return new Promise((resolve) => execFile(file, ['--version'], (_e, out) => resolve(String(out).trim())));
}
