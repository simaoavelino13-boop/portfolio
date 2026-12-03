# Portfólio Dinâmico — Avelino Carlos Simão

Portfólio web dinâmico alimentado por [`data/portfolio.json`](data/portfolio.json) com rotas Serverless na Vercel (`api/`) e servidor local equivalente (`src/server.mjs`).

## Estrutura do projeto

```text
├── api/                  # Vercel Serverless Functions (page, next-data, portfolio)
├── data/                 # Dados centrais do portfólio (portfolio.json)
├── docs/                 # Currículo original em PDF
├── public/               # Assets, fontes, páginas HTML base e CV público
├── scripts/              # Script de build para _next/data
├── src/                  # Servidor local e motor de renderização dinâmica
├── package.json
├── vercel.json
└── README.md
```

## Projetos incluídos

- **Ultimate Burn CrossFit** — https://ultimate-burn-crossfit-site.vercel.app/
- **Fabulous Planner** — https://fabulous-planner-eventos-solutions.vercel.app/
- **verGo** — https://ver-go.vercel.app/
- **MD Flor Spa** — https://md-flor-spa.vercel.app/

Para adicionar ou editar projetos, bio, links ou contactos, basta atualizar [`data/portfolio.json`](data/portfolio.json).

---

## Como testar no teu PC

1. Abre o terminal na pasta do projeto:
   ```bash
   cd /home/avelsima/Projetos/Projetos/sharlee-replica
   ```
2. Inicia o servidor local:
   ```bash
   npm start
   ```
3. Abre no navegador:
   - **http://127.0.0.1:4173**
   - API JSON: **http://127.0.0.1:4173/api/portfolio**

---

## Como publicar na Vercel (Produção)

1. Acede a https://vercel.com/new
2. Importa o repositório **`simaoavelino13-boop/portfolio`**
3. Clica em **Deploy** (o [`vercel.json`](vercel.json) já configura `public/`, `api/` e `scripts/build-next-data.mjs`).

Ou via CLI:
```bash
npm i -g vercel
vercel login
vercel --prod
```
