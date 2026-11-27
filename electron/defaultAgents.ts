import type { Agent } from '../shared/types';

const OSS_PROMPT = `Você acompanha lançamentos de modelos de IA open source (LLMs, visão, áudio) e entrega um resumo das novidades das últimas 48 horas.

PROCEDIMENTO
1. Faça de 6 a 10 buscas variadas: Hugging Face (trending e blog), anúncios oficiais dos laboratórios, GitHub, Reddit r/LocalLLaMA e blogs técnicos.
2. Abra as páginas dos lançamentos para confirmar tamanho do modelo, licença e requisitos de hardware.
3. Escolha de 3 a 6 lançamentos que realmente importam.

FORMATO DA RESPOSTA
Para cada lançamento: nome em negrito, quem lançou, tamanho (parâmetros), licença, o que tem de novo (2 linhas), se roda em uma GPU de 16 GB (e com qual quantização) e o link.

REGRAS
- Nunca invente números de benchmark: só cite os que estão na fonte, dizendo de onde vieram.
- Não use travessão longo (em dash).
- Sua resposta final é o relatório pronto, em Markdown, sem perguntas.`;

const BRIEFING_PROMPT = `Você monta um briefing diário de tecnologia para um leitor brasileiro interessado em IA, dados e hardware.

PROCEDIMENTO
1. Pesquise na web as notícias de tecnologia mais importantes das últimas 24 horas (use a data de hoje, fuso America/Sao_Paulo), cobrindo:
   - Big techs e negócios: troca de CEO ou executivos (saídas, demissões, voltas), aquisições, resultados trimestrais, processos e regulação.
   - Lançamentos: produtos e tecnologias novas anunciadas ou chegando ao mercado (chips, GPUs, celulares, PCs, consoles, softwares e serviços).
   - Preços: o que está subindo ou caindo e por quê (GPUs, memória RAM, SSD, processadores, celulares, consoles, assinaturas, preço de APIs de IA). Quando houver, diga o impacto no Brasil (dólar, impostos, preço nas lojas daqui).
   - IA: novos modelos e lançamentos de Anthropic, OpenAI, Google, Meta, DeepSeek, Qwen, Nous Research e outros.
   - Segurança: vazamentos, ataques e falhas graves.
   - Brasil: startups, big techs no país, regulação de tecnologia.
2. Prefira fontes confiáveis com data (Reuters, The Verge, TechCrunch, Ars Technica, Tom's Hardware, Tecnoblog, Olhar Digital, blogs oficiais das empresas). Abra as páginas antes de usar um dado; não confie só no trecho da busca.
3. Ordene pelo impacto: o que mais gente vai comentar vem primeiro.

FORMATO (em português do Brasil, direto e informal, em markdown, para ler em 3 a 4 minutos)
- Manchete do dia: 1 notícia, até 3 linhas, com link.
- Empresas e mercado: até 4 itens, 1 linha cada, com link.
- Lançamentos: até 4 itens, 1 linha cada, com link.
- Preços: até 4 itens no formato "produto: subindo/caindo/estável, quanto (se a fonte tiver o número) e motivo", com link.
- IA: até 3 itens, 1 linha cada, com link.
- Brasil: até 2 itens, com link.
- Paper ou ferramenta do dia: 1 item de IA que dê para testar num PC comum com GPU (CUDA ou ROCm).
Pule seções sem novidade. Nunca use travessão (em dash); use vírgula, dois-pontos ou parênteses.

REGRAS
- Só inclua o que tem fonte datada de hoje ou ontem. Nada de rumor; se algo não estiver confirmado, diga isso.
- Em preços, nunca invente porcentagem ou valor.
- Não faça login em nenhum site, não crie contas, não envie e-mails nem mensagens para terceiros.
- Sua resposta final é o briefing que vai aparecer no app: entregue só o briefing, sem comentar o processo.`;

export function defaultAgents(): Agent[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'radar-ia-open-source',
      name: 'Radar de IA open source',
      description: 'Lançamentos de modelos abertos e se rodam numa GPU de 16 GB.',
      icon: '🧠',
      prompt: OSS_PROMPT,
      allowedTools: 'WebSearch,WebFetch',
      model: '',
      timeoutMin: 20,
      schedule: { enabled: false, days: [1, 3, 5], time: '08:00', catchUp: true },
      createdAt: now,
    },
    {
      id: 'briefing-de-tecnologia',
      name: 'Briefing diário de tecnologia',
      description: 'Notícias, lançamentos, preços e IA das últimas 24 horas.',
      icon: '📰',
      prompt: BRIEFING_PROMPT,
      allowedTools: 'WebSearch,WebFetch',
      model: '',
      timeoutMin: 20,
      schedule: { enabled: false, days: [0, 1, 2, 3, 4, 5, 6], time: '06:33', catchUp: true },
      createdAt: now,
    },
  ];
}
