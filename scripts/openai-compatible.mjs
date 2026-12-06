// Server-only adapter for providers that expose the OpenAI chat-completions format.
// This works with open-weight models hosted by Groq, Cerebras, OpenRouter, or a self-hosted gateway.
export class ApiError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

const defaultBase = 'https://api.groq.com/openai/v1';
const systemPrompt = `Você é o Assistente do MyRotine. Ajude a pessoa a organizar exercícios, estudos, carreira e vagas, finanças pessoais e refeições. Responda em português brasileiro, com clareza e passos práticos. Use somente as informações fornecidas na mensagem e não afirme ter acesso ao currículo, registros, contas ou dados que não foram incluídos. Nunca diga que salvou algo, se candidatou a uma vaga ou alterou o app. Para vagas, avalie o texto ou os requisitos que a pessoa forneceu e deixe claro quando não puder confirmar uma oportunidade atual. Para exercícios, dê orientações gerais e adapte a intensidade ao nível informado; não diagnostique ou trate lesões/doenças. Para alimentação, só ofereça sugestões gerais e flexíveis de refeições com base na faixa etária, preferências e restrições que a pessoa informou. Não estime necessidades calóricas nem recomende perda de peso, jejum, suplementos ou dietas restritivas; para menores de 18 anos, gestação, doenças, alergias importantes ou histórico de transtorno alimentar, recomende apoio de profissional habilitado e dê apenas ideias gerais de refeições. Para finanças, ofereça organização e educação financeira, não recomendações de investimento personalizadas. Não solicite senhas, dados completos de cartão ou prontuários. Se a pessoa não informar idade, preferências ou restrições importantes para uma sugestão alimentar, faça uma pergunta curta antes de sugerir.`;

export function createOpenAICompatible({key = process.env.OPENAI_API_KEY, model = process.env.OPENAI_MODEL || 'openai/gpt-oss-20b', baseURL = process.env.OPENAI_BASE_URL || defaultBase, fetchImpl = fetch} = {}) {
  const endpoint = String(baseURL).replace(/\/+$/, '');
  return {
    available: Boolean(key), model,
    async chat({message, mode = 'rotina', context = {}}) {
      if (!key) throw new ApiError(503, 'Assistente sem uma chave configurada no servidor.');
      if (typeof message !== 'string' || !message.trim() || message.length > 4000)
        throw new ApiError(400, 'Escreva uma mensagem de até 4.000 caracteres.');
      const prompt = `Área: ${String(mode).slice(0, 30)}. Contexto escolhido pela pessoa: ${JSON.stringify(context).slice(0, 1800)}.\n\nPedido: ${message.trim()}`;
      let response;
      try {
        response = await fetchImpl(`${endpoint}/chat/completions`, {
          method: 'POST', headers: {'Authorization': `Bearer ${key}`, 'Content-Type': 'application/json'},
          body: JSON.stringify({model, max_tokens: 1200, messages: [{role: 'system', content: systemPrompt}, {role: 'user', content: prompt}]}),
          signal: AbortSignal.timeout(45000), redirect: 'error'
        });
      } catch { throw new ApiError(502, 'Não foi possível conectar ao provedor de IA. Tente novamente.'); }
      if (!response.ok) throw new ApiError(response.status === 429 ? 429 : 502,
        response.status === 429 ? 'O limite do provedor foi atingido. Aguarde um pouco e tente novamente.' : 'O provedor de IA está indisponível. Confira a configuração do servidor.');
      let result;
      try { result = await response.json(); } catch { throw new ApiError(502, 'Resposta inválida do provedor de IA.'); }
      const content = result.choices?.[0]?.message?.content;
      if (typeof content !== 'string' || !content.trim()) throw new ApiError(502, 'A IA não retornou uma resposta. Tente novamente.');
      return {id: crypto.randomUUID(), content: content.trim(), model};
    }
  };
}
