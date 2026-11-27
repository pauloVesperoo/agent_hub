# Agent Hub

Central desktop para criar, agendar e acompanhar agentes de IA que pesquisam na web e entregam relatórios. Cada agente é um prompt com ferramentas liberadas, um agendamento e um histórico de resultados; quem executa é o [Claude Code](https://docs.claude.com/en/docs/claude-code/overview) em modo não interativo.

![Painel](docs/painel.png)

## O que ele faz

- **Agentes agendados:** dias da semana e horário por agente, com recuperação de execuções perdidas quando o PC estava desligado.
- **Criação de agentes a partir de uma descrição:** você escreve o que quer em português e um LLM monta nome, ícone e prompt; também há modelos prontos (radar de um tema, monitor de preços, eventos, tutor diário, pesquisa profunda).
- **Instrução extra por execução:** rodar um agente uma vez com uma orientação a mais, sem mudar o prompt dele.
- **Histórico pesquisável:** todos os resultados ficam salvos localmente em Markdown, com busca, favoritos e filtro por agente.
- **Escolha de modelo por agente** (padrão da conta, Sonnet, Opus, Haiku ou outro).
- **Execução segura:** os agentes só podem buscar e ler páginas da web; editar arquivos e rodar comandos fica sempre bloqueado.
- **Notificações do Windows e bandeja do sistema:** o app continua agendando com a janela fechada.
- **Atualização automática a partir do código-fonte:** a versão instalada percebe mudanças na pasta do projeto, gera um novo instalador e se reinstala quando nenhum agente está rodando.

| Resultados | Novo agente |
| --- | --- |
| ![Resultados](docs/resultados.png) | ![Novo agente](docs/novo-agente.png) |

## Arquitetura

```mermaid
flowchart LR
  UI["Interface<br/>React + Tailwind"] -- IPC via preload --> Main["Processo principal<br/>Electron"]
  Main --> Sched["Agendador<br/>(a cada 30 s)"]
  Sched --> Engine
  Main --> Engine["Motor<br/>claude -p"]
  Engine -- "WebSearch / WebFetch" --> Web[(Web)]
  Engine --> Store[("JSON local<br/>agentes, execuções")]
  Main --> Store
  Main --> Notif["Notificações<br/>e bandeja"]
```

- `electron/engine.ts`: chama o Claude Code com o prompt pela entrada padrão, a data de hoje no topo, ferramentas liberadas e bloqueadas, limite de tempo e cancelamento (mata a árvore de processos no Windows).
- `electron/main.ts`: janela, bandeja, IPC, agendador e atualização automática.
- `electron/store.ts`: agentes, execuções e configurações em arquivos JSON na pasta de dados do usuário.
- `shared/`: tipos e regras de agendamento usados pelos dois lados.
- `src/`: interface em React, TypeScript e Tailwind v4.

O motor é isolado em um arquivo só, então trocar o Claude Code por outro harness de agentes (ou por uma API direta) não mexe na interface nem no agendador.

## Como rodar

Pré-requisitos: Node.js 20+ e o Claude Code instalado e logado.

```bash
npm install -g @anthropic-ai/claude-code
claude            # faça login uma vez

npm install
npm run dev       # modo desenvolvimento, recarrega sozinho
npm run instalar  # gera o instalador do Windows e instala
```

## Stack

Electron, React 18, TypeScript, Tailwind CSS v4, Vite, electron-builder, Claude Code CLI.

## Licença

MIT
