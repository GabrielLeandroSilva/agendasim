# AgendaSim

[![CI](https://github.com/GabrielLeandroSilva/agendasim/actions/workflows/ci.yml/badge.svg)](https://github.com/GabrielLeandroSilva/agendasim/actions/workflows/ci.yml)

> Agendamento online para salões de beleza: o salão monta serviços e horários, compartilha um link público e recebe agendamentos — o cliente escolhe o melhor horário sem trocar mensagem.

Monorepo full-stack: **SvelteKit** no front, **Hono** em **Cloudflare Workers** na API e **PostgreSQL (Neon)** com **Drizzle ORM**.

## Capturas

Interface real do SvelteKit rodando localmente, com a API respondida por um stub que segue o contrato descrito abaixo (o projeto ainda não tem deploy público — ver *Estado do projeto e limitações conhecidas*). Dados de demonstração do salão "Studio Bella".

| Serviços | Dia e horário |
|---|---|
| <img src="docs/screenshots/servicos.png" width="280" alt="Página pública do salão com a lista de serviços, duração e preço" /> | <img src="docs/screenshots/horarios.png" width="280" alt="Escolha de dia e horário, com horários ocupados desabilitados" /> |

## Funcionalidades

- **Página pública do salão** (`/salao/[slug]`): dados do salão, serviços, horários de funcionamento e disponibilidade por data
- **Agendamento online**: o cliente informa nome, telefone, serviço, data e hora; o agendamento nasce como `pendente`
- **Painel do salão** (`/painel`)
  - cadastro e login do responsável
  - configuração do salão (nome, slug, telefone, WhatsApp, imagem e horários de funcionamento)
  - CRUD de serviços (nome, duração em minutos, preço; exclusão é lógica via `ativo`)
  - agenda: lista de agendamentos e confirmação/recusa (`confirmado` / `recusado`)
- **API REST** com autenticação JWT (Bearer) nas rotas do painel
- **Tipos compartilhados** entre web e API (`packages/types`)

## Stack

- **Web:** SvelteKit 2, Svelte 5 (runes), Vite 8, TypeScript
- **API:** Hono 4, Cloudflare Workers (Wrangler 4), JWT HS256 com `jose`
- **Banco:** PostgreSQL serverless (Neon) com Drizzle ORM + drizzle-kit
- **Monorepo:** pnpm workspaces + Turborepo

## Estrutura

```text
.
├─ apps/
│  ├─ api/                 # Hono + Cloudflare Workers
│  │  ├─ src/
│  │  │  ├─ auth.ts        # cadastro, login e verificação de JWT
│  │  │  ├─ db/            # client Neon + schema Drizzle
│  │  │  ├─ routes/        # salao.ts · servico.ts · agendamento.ts
│  │  │  └─ index.ts       # entrada da API (CORS, /auth, rotas)
│  │  ├─ drizzle.config.ts
│  │  └─ wrangler.toml
│  └─ web/                 # SvelteKit
│     └─ src/
│        ├─ lib/api/       # client que fala com a API
│        └─ routes/
│           ├─ painel/     # cadastro, agenda, serviços, configurações
│           └─ salao/[slug]/
├─ packages/
│  └─ types/               # Salao, Servico, Agendamento, HorarioFuncionamento
├─ pnpm-workspace.yaml
└─ turbo.json
```

## Como rodar

**Pré-requisitos:** Node.js 22+, pnpm 11+ e um banco PostgreSQL (uma conta gratuita no [Neon](https://neon.tech) resolve).

```bash
pnpm install
```

Crie `apps/api/.dev.vars` com a connection string do banco:

```dotenv
DATABASE_URL="postgresql://usuario:senha@host.neon.tech/neondb?sslmode=require"
```

Crie as tabelas e suba web + API:

```bash
pnpm --filter api db:push   # drizzle-kit push (lê apps/api/.dev.vars)
pnpm dev                    # web em http://localhost:5173 · API em http://localhost:8787
```

> A API lê `DATABASE_URL` dos bindings do Worker (`wrangler dev` → `.dev.vars`).
> O front chama a API em `http://localhost:8787` (`apps/web/src/lib/api/index.ts`) e o CORS da API libera `http://localhost:5173`.
> Para inspecionar o banco: `pnpm --filter api db:studio`.

## API

Base local: `http://localhost:8787` · rotas com **Bearer** exigem `Authorization: Bearer <token>`.

| Método | Rota | Auth | O que faz |
|---|---|---|---|
| `POST` | `/auth/sign-up` | — | cria conta (`name`, `email`, `password`) e devolve token |
| `POST` | `/auth/sign-in` | — | login (`email`, `password`) e devolve token |
| `GET` | `/auth/me` | Bearer | usuário do token |
| `POST` | `/salao` | Bearer | cria o salão do usuário (`nome`, `telefone`, `whatsapp`, `slug`) |
| `GET` | `/salao/me` | Bearer | salão do usuário |
| `PUT` | `/salao/me` | Bearer | atualiza dados do salão |
| `GET` | `/salao/:slug` | — | dados públicos do salão + serviços + horários |
| `GET` | `/servico` | Bearer | lista serviços do salão |
| `POST` | `/servico` | Bearer | cria serviço (`nome`, `duracaoMinutos`, `preco`) |
| `PUT` | `/servico/:id` | Bearer | atualiza serviço |
| `DELETE` | `/servico/:id` | Bearer | desativa serviço (`ativo: false`) |
| `POST` | `/agendamento/:slug` | — | cria agendamento (`clienteNome`, `clienteTelefone`, `servicoId`, `data`, `hora`, `observacao`) |
| `GET` | `/agendamento/disponibilidade/:slug?data=YYYY-MM-DD` | — | horários disponíveis para a data |
| `GET` | `/agendamento` | Bearer | agendamentos do salão |
| `PUT` | `/agendamento/:id/status` | Bearer | atualiza status (`confirmado` ou `recusado`) |

## Modelo de dados

- `saloes` — id, slug único, nome, telefone, whatsapp, imagem, vínculo com o usuário
- `servicos` — id, salão, nome, duração (min), preço, ativo
- `horarios_funcionamento` — salão, dia da semana (0–6), abre, fecha, ativo
- `agendamentos` — id, salão, cliente (nome/telefone), serviço, data, hora, status (`pendente` | `confirmado` | `recusado`), observação
- `user` — conta do responsável (e-mail único e senha)

## Estado do projeto e limitações conhecidas

Projeto em desenvolvimento — ainda **sem deploy público** (web e API rodam localmente) e sem testes automatizados. Antes de usar em produção, tratar:

- [ ] mover o segredo JWT para variável de ambiente (hoje é uma constante de desenvolvimento em `apps/api/src/auth.ts`)
- [ ] trocar o hash de senha (SHA-256 sem salt) por bcrypt/Argon2
- [ ] autorizar `PUT /servico/:id` e `DELETE /servico/:id` pelo dono do salão
- [ ] validar entrada (ex.: Zod) e limitar CORS por ambiente
- [ ] deploy: API no Cloudflare Workers + web na Vercel/Cloudflare Pages (com `BASE_URL` da API por variável de ambiente)
- [ ] testes e CI

## Qualidade e testes

```bash
pnpm check      # svelte-check no apps/web
pnpm typecheck  # tsc --noEmit no apps/api
pnpm test       # Vitest — hash de senha e JWT (apps/api/src/auth.test.ts)
pnpm build      # build do web + dry-run do Worker (wrangler deploy --dry-run)
```

O workflow [`.github/workflows/ci.yml`](.github/workflows/ci.yml) roda check, typecheck, testes e build em cada push/PR para `main` (Node 22 + pnpm 11), sem deploy, sem banco e sem segredos.

## Licença

MIT © Gabriel Leandro Silva
