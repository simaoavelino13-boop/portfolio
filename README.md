# Portfólio — Avelino Carlos Simão

Portfólio web estático (Next.js exportado em `mirror/`) configurado com os dados do CV, currículo em PDF e projetos em produção.

## Projetos incluídos

- **Ultimate Burn CrossFit** — https://ultimate-burn-crossfit-site.vercel.app/
- **Fabulous Planner** — https://fabulous-planner-eventos-solutions.vercel.app/
- **verGo** — https://ver-go.vercel.app/
- **MD Flor Spa** — https://md-flor-spa.vercel.app/

---

## Como testar no teu PC

### Pré-requisitos
- **Node.js** 18+ instalado

### Passos
1. Abre o terminal na pasta do projeto:
   ```bash
   cd /home/avelsima/Projetos/Projetos/sharlee-replica
   ```
2. (Opcional, caso tenhas editado algum ficheiro HTML) Regenera os ficheiros estáticos de navegação:
   ```bash
   npm run build
   ```
3. Inicia o servidor local:
   ```bash
   npm start
   ```
   *(ou `node serve.mjs`)*
4. Abre no navegador:
   - **http://127.0.0.1:4173**

Para parar o servidor no terminal, prime `Ctrl + C`.

---

## Como publicar na Vercel (Produção)

O projeto já está pronto para produção na Vercel com [`vercel.json`](vercel.json) (`outputDirectory: "mirror"`, `cleanUrls: true`, `buildCommand: "node scripts/build-next-data.mjs"`) e [`.vercelignore`](.vercelignore).

### Opção 1 — Via Vercel CLI (mais rápido)
1. Instala a CLI da Vercel (se ainda não tiveres):
   ```bash
   npm i -g vercel
   ```
2. Faz login na tua conta Vercel:
   ```bash
   vercel login
   ```
3. Na raiz do projeto, publica em produção:
   ```bash
   vercel --prod
   ```
   Confirma as opções padrão (o `vercel.json` já define o `outputDirectory` como `mirror` e o comando de build).

### Opção 2 — Via GitHub + Dashboard da Vercel
1. Faz push deste repositório para o teu GitHub.
2. Na Vercel (**Add New → Project**), importa o repositório.
3. A Vercel lê automaticamente o `vercel.json`:
   - **Framework Preset:** Other (`null`)
   - **Build Command:** `node scripts/build-next-data.mjs`
   - **Output Directory:** `mirror`
4. Clica em **Deploy**.

---

## Estrutura principal

- `mirror/` — Site estático servido localmente e na Vercel
- `mirror/cv-avelino-simao.pdf` — Currículo em PDF acessível em `/cv-avelino-simao.pdf`
- `serve.mjs` — Servidor HTTP local com clean URLs e suporte a `_next/data`
- `scripts/build-next-data.mjs` — Gera os JSONs estáticos em `mirror/_next/data/` para navegação client-side
- `vercel.json` — Configuração de produção da Vercel
