# Funil CRM

CRM comercial para quem vende conversando: quadro de oportunidades, funil de ligações, painel diário e indicadores, com um assistente de IA que pode participar do atendimento.

![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white) ![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white) ![Supabase](https://img.shields.io/badge/Supabase-Postgres-3FCF8E?logo=supabase&logoColor=white) ![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white) ![MCP](https://img.shields.io/badge/MCP-conector-7c3aed) ![MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-green)

![Quadro de oportunidades](docs/oportunidades.png)

**[▶ Ver a demonstração online](https://crm-comercial-zeta-beige.vercel.app)** (dados fictícios; o primeiro carregamento leva alguns segundos)

Ou rode na sua máquina, sem criar conta em nada:

```bash
git clone https://github.com/monosodrac/crm-comercial.git
cd crm-comercial
npm ci
npm run dev
```

Sem arquivo `.env`, o app abre em **modo demonstração**: um PostgreSQL completo roda dentro do navegador, com 90 oportunidades fictícias. Tudo pode ser editado; recarregar a página volta ao começo.

## Índice

- [Telas](#telas)
- [Como as peças se encaixam](#como-as-peças-se-encaixam)
- [Ferramentas](#ferramentas)
- [Integrações](#integrações)
- [Usar com o seu Supabase](#usar-com-o-seu-supabase)
- [Estrutura do projeto](#estrutura-do-projeto)
- [Limitações conhecidas](#limitações-conhecidas)

## Telas

| Tela | Para que serve |
|---|---|
| **Painel** | Visão do dia (pendências, envios, respostas, ligações, reuniões, com os últimos 10 dias úteis em barras) e visão por período, comparada com o período anterior. |
| **Indicadores** | Semana a semana ou mês a mês, gráfico por indicador, desfechos, nichos, qualidade dos dados e exportação em CSV. |
| **Oportunidades** | Kanban por etapa. Arrastar muda a etapa e grava o histórico. Filtro por vários responsáveis e ordenação em vários níveis. |
| **Funil** | Fila de ligações com etapas próprias, prazo por etapa e rodízio entre as pessoas. |
| **Contatos** e **Empresas** | Cadastros com busca. Nada é apagado: arquiva-se. |

| Painel | Funil de ligações |
|---|---|
| ![Painel](docs/painel.png) | ![Funil](docs/funil.png) |

![Indicadores](docs/indicadores.png)

## Como as peças se encaixam

```mermaid
flowchart LR
  subgraph Navegador
    APP[App React]
    DEMO[(PGlite<br/>modo demonstração)]
  end
  subgraph Supabase
    AUTH[Auth]
    DB[(Postgres<br/>esquema crm + RLS)]
    RT[Realtime]
    ST[Storage]
  end
  APP -->|login| AUTH
  APP -->|consultas e funções| DB
  RT -->|mudanças ao vivo| APP
  APP -->|fotos| ST
  APP -.sem .env.-> DEMO
  CLAUDE[Claude] -->|MCP + OAuth| API[api/mcp.ts na Vercel] --> DB
  WA[WhatsApp] <--> CW[Chatwoot] <--> N8N[n8n + IA] --> DB
```

A regra de negócio fica no banco. O app, o conector de IA e a automação de mensagens leem e gravam nas mesmas tabelas, então as mesmas regras valem para os três.

## Ferramentas

| Ferramenta | Papel no projeto |
|---|---|
| [React 18](https://react.dev) + [TypeScript](https://www.typescriptlang.org) | Interface e tipagem das linhas do banco (`src/types/db.ts`). |
| [Vite](https://vite.dev) | Servidor de desenvolvimento e build. |
| [Tailwind CSS](https://tailwindcss.com) + [shadcn/ui](https://ui.shadcn.com) (Radix) | Componentes acessíveis, tema claro e escuro por variáveis CSS (`src/index.css`). |
| [dnd-kit](https://dndkit.com) | Arrastar e soltar nos dois quadros. Enquanto um cartão é arrastado, as atualizações ao vivo ficam em espera. |
| [Recharts](https://recharts.org) | Gráficos dos indicadores. |
| [React Router](https://reactrouter.com) | Navegação entre as telas. |
| [date-fns](https://date-fns.org) | Períodos e comparações (`src/lib/periodos.ts`). |
| [PGlite](https://pglite.dev) | PostgreSQL em WebAssembly, usado só no modo demonstração. |

## Integrações

### Supabase: banco, login, tempo real e fotos

- **Banco** (`supabase/schema.sql`): tudo no esquema `crm`. A visão `v_oportunidades_app` junta oportunidade, empresa, contato, responsáveis e conversa. Os números das telas vêm de funções SQL (`painel_diario`, `indicadores_periodo`, `funil_por_origem`, `qualidade_dados` e outras), então não há conta refeita no navegador.
- **Gatilhos:** mudança de etapa gera histórico; toda alteração vai para `alteracoes` com o antes e o depois; uma conversa efetiva move o lead para "Em conversa"; exclusão é bloqueada.
- **Acesso:** login não basta. A pessoa precisa estar em `crm.usuarios_app`, e isso é cobrado por Row Level Security. Só a chave pública (anon) vai para o navegador.
- **Tempo real:** o app assina as mudanças das tabelas e recarrega só as linhas afetadas (`src/hooks/use-oportunidades.ts`).
- **Storage:** bucket `avatares` para as fotos da equipe.

### Modo demonstração: o mesmo banco, no navegador

`src/demo/client.ts` implementa o pedaço do `supabase-js` que o app usa e o traduz para SQL no PGlite, rodando o **mesmo** `schema.sql` da versão real. As funções dos indicadores não são simuladas. Os dados vêm de `supabase/seed.sql`, com datas relativas a hoje.

### Conector MCP: usar o CRM conversando com o Claude

`api/mcp.ts` é um servidor [Model Context Protocol](https://modelcontextprotocol.io) remoto, publicado como função da Vercel. Cada pessoa entra com a própria conta (OAuth do Supabase) e o conector age com o token dela, sujeito às mesmas regras do app.

| Ferramenta | O que faz |
|---|---|
| `buscar_lead`, `ver_lead` | Localiza e mostra o lead com o histórico. |
| `meus_leads_no_funil` | Lista a fila de quem está conectado. |
| `registrar_ligacao` | Grava uma ligação feita, sem duplicar. |
| `definir_proxima_acao` | Marca o próximo passo e a data. |
| `mover_no_funil` | Muda a etapa no funil. |

Não há SQL livre, chave de serviço nem exclusão. Para ligar: publique na Vercel, ative o servidor OAuth em *Authentication* no Supabase (a tela de consentimento é `src/pages/autorizar.tsx`) e adicione `https://seu-app/api/mcp` como conector no Claude.

### WhatsApp: Chatwoot, n8n e um assistente de IA

**Os fluxos de automação não estão neste repositório**; o CRM está pronto para recebê-los. O desenho que ele espera:

1. O [Chatwoot](https://www.chatwoot.com) recebe e envia as mensagens do WhatsApp.
2. Um fluxo no [n8n](https://n8n.io) passa a mensagem a um modelo de IA e grava o resultado com a chave de serviço, que fica só no servidor.
3. O CRM mostra o que aconteceu, a partir destas tabelas:

| Tabela | O que a automação grava |
|---|---|
| `conversas_agente` | Estado da conversa, número usado, se passou para uma pessoa. |
| `mensagens_conversa` | Cada mensagem, marcando resposta automática, oferta apresentada e convite. |
| `interacoes` | Envios e respostas (`fonte = 'agente'`; `fonte_id` começa com `disparo:` ou `followup:`). |
| `numeros_whatsapp`, `config_agente` | Tetos diários e liga/desliga. |

No app, o botão **humano** da ficha marca que uma pessoa assumiu a conversa. O botão "Abrir no Chatwoot" aparece quando `VITE_CHATWOOT_BASE_URL` está definido.

### Vercel

`vercel.json` publica o app como página única e expõe a descoberta OAuth do conector (`api/oauth-recurso.ts`).

## Usar com o seu Supabase

1. Crie um projeto em [supabase.com](https://supabase.com).
2. No *SQL Editor*, rode `supabase/schema.sql` e depois `supabase/supabase.sql`.
3. Em *Settings > API > Exposed schemas*, adicione `crm`.
4. Crie o usuário em *Authentication* e libere o acesso com os comandos do fim de `supabase/supabase.sql`.
5. Copie `.env.example` para `.env` e preencha a URL e a chave anon.
6. `npm run dev`, ou publique na Vercel com as mesmas variáveis.

Não rode `seed.sql` num banco de verdade: são dados fictícios.

## Estrutura do projeto

```
api/            conector MCP e descoberta OAuth (funções da Vercel)
src/pages/      uma tela por arquivo
src/components/ componentes por assunto (leads, painel, layout, ui)
src/hooks/      leitura do banco e tempo real
src/demo/       cliente que roda o banco no navegador
supabase/       esquema, extras do Supabase e dados fictícios
docs/           imagens deste README
```

| Comando | Faz |
|---|---|
| `npm run dev` | Desenvolvimento |
| `npm run build` | Confere os tipos e gera `dist/` |
| `npm run preview` | Serve o que foi gerado |

## Limitações conhecidas

- Interface e banco em português, com fuso `America/Sao_Paulo`.
- Na demonstração, o primeiro carregamento baixa o PostgreSQL (cerca de 16 MB) e o envio de foto não funciona.
- O tempo real da demonstração vale só para a aba aberta.
- O painel diário foi pensado para dois números de WhatsApp.
- Não há testes automatizados.

## Contribuir

Abra uma *issue* descrevendo o problema ou a ideia antes de um *pull request*.

## Licença

[MIT](LICENSE).
