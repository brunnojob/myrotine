# Arquitetura

MyRotine 0.1 é um aplicativo web local-first em português, sem dependências externas de runtime, com backend Node opcional para IA. Funciona em hospedagem estática e em localhost. Não é um serviço multiusuário de produção.

## Estrutura

- `web/app.js`: apresentação, navegação por hash, formulários e eventos.
- `web/domain.js`: validação, recorrência, dinheiro em centavos, CNPJ, backup e calendário.
- `web/evidence.js`: catálogo de fontes e conteúdo por faixa etária.
- `web/style.css`: sistema visual responsivo e estados de interação.
- `web/sw.js`: cache do aplicativo, sem cache de dados de terceiros.
- `scripts/`: servidor de desenvolvimento e build estático.
- `tests/`: testes de regras de negócio com Node Test Runner.

## Persistência e privacidade

Um documento JSON versionado é salvo em `localStorage`, na chave `myrotine.v1`. Não há telemetria, anúncios, SDKs externos, fontes remotas ou transferência automática de registros. A demonstração usa memória e é descartada ao sair/recarregar. A sincronização entre abas usa o evento `storage`; gravações simultâneas seguem last-write-wins. Não há sincronização entre aparelhos.

O armazenamento local **não é um cofre**: qualquer pessoa com acesso ao perfil do navegador pode ler os registros. Não armazenar número completo de cartão, CVV, senha ou prontuários. O backup JSON não é criptografado. A aplicação escapa texto antes de renderizar HTML, valida backups antes de importar e limita tamanho de arquivos. O servidor de desenvolvimento define CSP, nosniff e Referrer-Policy; em outro host, configure esses cabeçalhos no provedor.

## Registros

Tipos: tarefa, fatura, consulta, serviço, meta, alimentação e exercício. Campos comuns: UUID, título, categoria, data local, hora opcional, situação, observação, recorrência e antecedência. Campos específicos: valor em centavos, cliente/profissional/local, empresa, total da meta, progresso e unidade.

Empresas têm identificador, nome e CNPJ. Os dígitos verificadores são validados localmente no formato numérico e alfanumérico; isso não comprova existência, titularidade ou regularidade fiscal.

## Lembretes e recorrência

- A agenda e a central de pendências funcionam sem permissões extras.
- A API Notification é consultada a cada 30 segundos com o app aberto. O sistema operacional pode limitar entrega. Não há push em segundo plano.
- Ao concluir um registro recorrente, a próxima ocorrência é criada. Diária: +1 dia; semanal: +7 dias; mensal: mesmo dia no mês seguinte, limitado ao último dia disponível. O dia original é preservado: 31/01 → 28/02 → 31/03. Reabrir não remove a ocorrência futura.
- O arquivo ICS usa UTC convertido do fuso do dispositivo, `VALARM`, IDs estáveis e `RRULE`. Não inclui observações, valores ou contatos. O título é incluído, podendo ser sensível.
- Importe os eventos apenas uma vez e confira duplicatas/alertas. Reexportar não é sincronização. Para dias 29–31, a exportação usa BYMONTHDAY e BYSETPOS para ajustar meses curtos; confirme se o aplicativo de destino respeita essas regras.
- Alterar o fuso do dispositivo altera a interpretação dos horários locais. O fuso aparece em Preferências. Não há agenda de fusos por evento.

## Evolução para serviço multiusuário

Antes de receber dados reais de vários usuários: autenticação e autorização por proprietário, banco de dados com isolamento entre usuários, política de retenção/exclusão, criptografia e gestão de chaves, auditoria, backups com restauração testada, fila de lembretes com idempotência, consentimento de canais e revisão de privacidade. Não conectar o localStorage a um banco público sem essas etapas.

A camada de domínio é independente da UI; o adaptador de persistência pode ser substituído por uma API. A curadoria de saúde precisa de revisão clínica formal, versionamento e processo editorial antes de ampliar para orientações personalizadas.

## Assistente do MyRotine

`web/assistant.js` envia a mensagem, a área escolhida e somente os campos opcionais informados pela pessoa para `/api/ai/chat`. `scripts/server.mjs` usa `scripts/groq.mjs`, um adaptador do Groq para modelos abertos. A chave do Groq (`GROQ_API_KEY`), o modelo (`GROQ_MODEL`) e o endpoint (`GROQ_BASE_URL`) ficam apenas no ambiente Node. Um endpoint local compatível pode ser usado sem chave. O padrão aponta para Groq e o modelo `qwen/qwen3.8-27b`, um modelo de pesos abertos. Não há feedback remoto nem gravação do histórico no servidor; as respostas são renderizadas como texto escapado. O contexto local do usuário e o PDF do currículo não são enviados automaticamente.

A API valida a origem HTTP/HTTPS contra o host da requisição, usa cookies HttpOnly/SameSite com validade de uma hora e limita chamadas por sessão. IDs e limites ficam em memória. O endpoint é apenas um backend de demonstração pessoal: não há autenticação multiusuário, armazenamento persistente, cotas por conta ou proteção contra abuso distribuído. GitHub Pages publica somente os arquivos estáticos e não executa essa API; a conversa por IA requer um endpoint servidor hospedado em `/api/ai/`. O service worker ignora `/api/` e não armazena respostas.

## Carreira

O PDF fica no IndexedDB. O texto extraído e as preferências de busca ficam no estado local e entram no backup JSON. A área é sugerida a partir de termos do PDF e pode ser corrigida na tela. O ranking compara cargo, nível, preferências e termos em comum com o currículo. A coincidência de termos serve para ordenar resultados e não mede elegibilidade.

O site estático consulta a API pública da Joonow ao buscar vagas. O artefato `jobs.json` contém o feed da Remotive e, quando `SERPAPI_KEY` está configurada no workflow, um índice de anúncios que apontam para vagas do LinkedIn. O botão de busca do LinkedIn usa o cargo e os filtros confirmados. As consultas são independentes da API de IA.
