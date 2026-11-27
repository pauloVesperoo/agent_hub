import type { Agent } from '../shared/types';

export const MODEL_OPTIONS: { value: string; label: string; hint: string }[] = [
  { value: '', label: 'Padrão da sua conta', hint: 'O que o Claude Code usar por padrão (veja com /model no terminal).' },
  { value: 'sonnet', label: 'Sonnet', hint: 'Rápido e econômico, bom para a maioria dos agentes.' },
  { value: 'opus', label: 'Opus', hint: 'Mais caprichado em pesquisas longas, gasta mais do seu limite.' },
  { value: 'haiku', label: 'Haiku', hint: 'O mais leve, para tarefas simples e rápidas.' },
];

export interface Template {
  id: string;
  icon: string;
  name: string;
  description: string;
  prompt: string;
  timeoutMin: number;
  /** sugestão de agendamento (sempre começa desligado) */
  days: number[];
  time: string;
}

const FORMAT_RULES = `REGRAS
- Nunca invente informação. Se não conseguir confirmar algo, diga isso.
- Sempre coloque o link da fonte de cada item.
- Não use travessão longo (em dash), use vírgula, dois pontos ou parênteses.
- A sua resposta final é o relatório pronto para ler, em Markdown, sem perguntas e sem pedir confirmação.`;

export const TEMPLATES: Template[] = [
  {
    id: 'tema',
    icon: '🔎',
    name: 'Radar de um tema',
    description: 'Resumo diário das novidades de um assunto que você escolhe.',
    timeoutMin: 20,
    days: [1, 2, 3, 4, 5],
    time: '07:00',
    prompt: `Você acompanha o tema [ESCREVA O TEMA AQUI] e entrega um resumo das novidades das últimas 24 a 48 horas.

PROCEDIMENTO
1. Faça de 6 a 10 buscas variadas sobre o tema (notícias, blogs oficiais, comunidades, lançamentos).
2. Abra as páginas mais relevantes para ler o conteúdo de verdade, não só o título.
3. Escolha de 5 a 8 itens que realmente importam e descarte repetição e conteúdo requentado.

FORMATO DA RESPOSTA
- Um parágrafo de abertura com o que mais importa hoje.
- Depois, cada item com: título em negrito, 2 a 3 linhas explicando o que aconteceu e por que importa, e o link da fonte.
- No fim, uma linha "Vale ficar de olho" com 1 ou 2 coisas que podem evoluir nos próximos dias.

${FORMAT_RULES}`,
  },
  {
    id: 'precos',
    icon: '🛒',
    name: 'Monitor de preços e ofertas',
    description: 'Procura o melhor preço de um produto nas lojas brasileiras.',
    timeoutMin: 20,
    days: [1, 3, 5],
    time: '09:00',
    prompt: `Você monitora o preço do produto [ESCREVA O PRODUTO E O MODELO AQUI] no Brasil.

PROCEDIMENTO
1. Busque o produto em lojas brasileiras conhecidas (Kabum, Pichau, Terabyte, Amazon, Mercado Livre, Magazine Luiza, Fast Shop, e outras que aparecerem) e em comparadores de preço (Zoom, Buscapé).
2. Abra as páginas das ofertas para confirmar preço à vista, parcelado e se o produto está em estoque.
3. Desconsidere anúncios de vendedores sem reputação, produtos usados (a menos que eu peça) e variações diferentes do modelo pedido.

FORMATO DA RESPOSTA
- Uma tabela com: loja, preço à vista, preço parcelado, estoque, link.
- Abaixo, uma recomendação curta de qual compra parece mais vantajosa e por quê, avisando quando algo não pôde ser confirmado.
- Se houver cupom ou promoção com data para acabar, diga a data.

${FORMAT_RULES}`,
  },
  {
    id: 'eventos',
    icon: '📅',
    name: 'Radar de eventos e oportunidades',
    description: 'Hackathons, eventos, bolsas e editais da sua área.',
    timeoutMin: 25,
    days: [1],
    time: '08:00',
    prompt: `Você procura oportunidades para um estudante de tecnologia no Brasil: hackathons, eventos e conferências, bolsas, editais, programas de trainee e cursos gratuitos. Foque em [AJUSTE O FOCO AQUI, por exemplo: IA, dados, startups].

PROCEDIMENTO
1. Busque em português e em inglês, incluindo termos como "inscrições abertas", "hackathon 2026", "evento de IA São Paulo", "bolsa", "edital".
2. Abra a página de cada oportunidade e confirme data, local ou formato (online ou presencial) e prazo de inscrição.
3. Só inclua o que ainda tem inscrição aberta ou acontece daqui para frente. Descarte o que já passou.

FORMATO DA RESPOSTA
Lista ordenada pelo prazo mais próximo. Cada item com: nome, tipo, data do evento, prazo de inscrição, local ou online, custo, por que vale a pena (1 linha) e o link.

${FORMAT_RULES}`,
  },
  {
    id: 'tutor',
    icon: '🎓',
    name: 'Tutor diário',
    description: 'Uma lição curta por dia sobre um assunto, com exercício.',
    timeoutMin: 15,
    days: [1, 2, 3, 4, 5],
    time: '07:30',
    prompt: `Você é um tutor de um estudante de programação que quer aprender [ESCREVA O ASSUNTO AQUI, por exemplo: PyTorch do zero] em lições curtas diárias, no estilo mão na massa.

PROCEDIMENTO
1. Pesquise a documentação oficial e bons tutoriais atuais do assunto para não ensinar nada desatualizado.
2. Escolha a próxima lição de forma coerente: comece pelo básico e avance um passo por dia. Como você não tem memória das lições anteriores, escolha um tópico diferente a cada dia usando a data de hoje como guia (por exemplo, o dia do ano define a posição na trilha) e deixe claro qual é o tópico.

FORMATO DA RESPOSTA
- Título da lição e por que ela importa (2 linhas).
- Explicação direta, com um exemplo de código pequeno e que funcione.
- Um exercício prático de 15 a 20 minutos, com o resultado esperado.
- Links para a documentação oficial usada.

${FORMAT_RULES}`,
  },
  {
    id: 'profunda',
    icon: '🧠',
    name: 'Pesquisa profunda sob demanda',
    description: 'Relatório com fontes sobre um assunto. Use com "Rodar com instrução extra".',
    timeoutMin: 40,
    days: [1],
    time: '10:00',
    prompt: `Você faz pesquisas aprofundadas. O assunto de cada execução vem na "INSTRUÇÃO EXTRA PARA ESTA EXECUÇÃO". Se não houver instrução extra, pesquise [ESCREVA UM ASSUNTO PADRÃO AQUI].

PROCEDIMENTO
1. Quebre o assunto em 3 a 5 perguntas e faça pelo menos 3 buscas para cada uma, comparando fontes diferentes.
2. Abra e leia as fontes principais. Prefira fontes primárias (documentação, artigos, dados oficiais) a resumos de terceiros.
3. Quando as fontes divergirem, mostre a divergência em vez de escolher uma sem avisar.

FORMATO DA RESPOSTA
- Resumo de 5 linhas no topo.
- Seções por pergunta, com os achados e os links.
- "O que ficou incerto" com o que não deu para confirmar.
- Lista final de fontes.

${FORMAT_RULES}`,
  },
];

export function blankAgent(id: string): Agent {
  return {
    id,
    name: '',
    description: '',
    icon: '🤖',
    prompt: '',
    allowedTools: 'WebSearch,WebFetch',
    model: '',
    timeoutMin: 20,
    schedule: { enabled: false, days: [1, 2, 3, 4, 5], time: '08:00', catchUp: true },
    createdAt: new Date().toISOString(),
  };
}

export function fromTemplate(t: Template, id: string): Agent {
  return {
    ...blankAgent(id),
    name: t.name,
    description: t.description,
    icon: t.icon,
    prompt: t.prompt,
    timeoutMin: t.timeoutMin,
    schedule: { enabled: false, days: t.days, time: t.time, catchUp: true },
  };
}

/** trechos do prompt que o usuário ainda precisa preencher, ex.: [ESCREVA O TEMA AQUI] */
export function pendingPlaceholders(prompt: string): string[] {
  return prompt.match(/\[[A-ZÀ-Ú][A-ZÀ-Ú ,.]{5,}[^\]]*\]/g) ?? [];
}
