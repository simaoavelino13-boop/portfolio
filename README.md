# Portfólio Dinâmico — Avelino Carlos Simão

Portfólio web dinâmico alimentado por [`data/portfolio.json`](data/portfolio.json) com rotas Serverless na Vercel (`api/`) e servidor local equivalente (`serve.mjs`).

## Projetos incluídos

- **Ultimate Burn CrossFit** — https://ultimate-burn-crossfit-site.vercel.app/
- **Fabulous Planner** — https://fabulous-planner-eventos-solutions.vercel.app/
- **verGo** — https://ver-go.vercel.app/
- **MD Flor Spa** — https://md-flor-spa.vercel.app/

Para adicionar, editar ou remover projetos, bio, links ou contactos, basta editar [`data/portfolio.json`](data/portfolio.json) — todas as páginas (`/`, `/about`, `/work`, `/work/<slug>`, `/contact`, `/links`, `/fr/...`) e a API `/api/portfolio` atualizam-se dinamicamente.

---

## Como testar no teu PC

### Pré-requisitos
- **Node.js** 18+ instalado

### Passos
1. Abre o terminal na pasta do projeto:
   ```bash
   cd /home/avelsima/Projetos/Projetos/sharlee-replica
   ```
2. Inicia o servidor dinâmico local:
   ```bash
   npm start
   ```
   *(ou `node serve.mjs`)*
3. Abre no navegador:
   - **http://127.0.0.1:4173**
   - API JSON em tempo real: **http://127.0.0.1:4173/api/portfolio**

Para parar o servidor no terminal, prime `Ctrl + C`.

---

## Como publicar na Vercel (Produção)

O projeto já está pronto para produção na Vercel com [`vercel.json`](vercel.json):
- **Serverless Functions** em `api/`:
  - [`api/page.js`](api/page.js) — renderiza dinamicamente as páginas HTML com os dados de `data/portfolio.json`
  - [`api/next-data.js`](api/next-data.js) — serve dinamicamente os JSONs de `/_next/data/...` para navegação client-side
  - [`api/portfolio.js`](api/portfolio.js) — endpoint REST `/api/portfolio`
- **Assets estáticos** em `mirror/` servidos diretamente pela CDN da Vercel.

### Opção 1 — Via Dashboard da Vercel (GitHub)
1. Acede a https://vercel.com/new
2. Importa o repositório **`simaoavelino13-boop/portfolio`**
3. Clica em **Deploy** (o `vercel.json` configura tudo automaticamente).

### Opção 2 — Via Vercel CLI
```bash
npm i -g vercel
vercel login
vercel --prod
```
