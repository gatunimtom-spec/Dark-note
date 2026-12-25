# Arquitetura e direção visual — Darknote

## Arquitetura

- Cliente React + TypeScript + Vite, servido como site estático no Netlify; rotas Wouter `/`, `/n/:slug` e `/admin` recebem fallback para `index.html`.
- Backend de produção em Netlify Functions sob `/api/*`, usando uma interface HTTP comum para publicação, leitura e gestão.
- Persistência de produção em Netlify Blobs, store `darknote-texts-v1`, com uma chave por slug e consistência forte. Listagem administrativa pagina/lista os blobs e filtra no servidor; o endpoint não revela dados sem autenticação.
- Adaptador de desenvolvimento em Express/MySQL existente pode atender à mesma API na prévia Manus; deploy Netlify não depende de `DATABASE_URL`, Drizzle ou servidor Express persistente.
- Rotas públicas: `POST /api/texts` cria um texto validado; `GET /api/texts/:slug` lê somente um texto. Rotas administrativas para sessão, listagem, edição e exclusão são protegidas por cookie assinado.
- A autenticação Netlify usa `DARKNOTE_ADMIN_PASSWORD` e `DARKNOTE_SESSION_SECRET`, apenas em runtime. Sessão em cookie `HttpOnly`, `Secure` no HTTPS e `SameSite=Lax`, com expiração curta e logout explícito; não persistir segredo em `localStorage`.
- Slugs sugeridos são normalizados; geração automática cria endereço legível e único. Escrita atômica condicionada (`onlyIfNew`) rejeita colisões sem sobrescrever registros. Edição conserva o slug.
- Limite de 50.000 caracteres para conteúdo e 80 para slug. Validação na fronteira da API; renderização de texto como texto simples, sem HTML executável.
- Nenhuma lista pública de notas. Qualquer pessoa que possui o link pode ler; a página informa essa condição.

## Direção de design

Opções consideradas: (1) caderno editorial escuro com acento verde-lima (0,08); (2) terminal monocromático com acento âmbar (0,05); (3) papel de arquivo grafite com azul frio (0,03). Escolhida a opção 1, preservando o tema escuro já solicitado.

- **Movimento de design:** caderno editorial digital — calmo, tátil e funcional, sem copiar literalmente o site de referência.
- **Princípios:** foco no texto; contraste confortável; hierarquia editorial clara; ações de publicação/admin visíveis e previsíveis.
- **Filosofia de cor:** fundos carvão e grafite reduzem o ruído; texto marfim facilita leitura prolongada; verde-lima destaca publicação e estado salvo sem tingir grandes áreas.
- **Paradigma de layout:** editor amplo e linear na página pública; painel administrativo com lista pesquisável e edição focada, adaptando-se para coluna única em telas pequenas.
- **Motivos assinatura:** filetes finos de separação; chips discretos de estado; bloco do editor com tratamento monoespaçado para o conteúdo.
- **Interação:** publicar é uma ação explícita, com confirmação visual e link copiável; alterações administrativas mostram estado salvo/erro e preservam o link.
- **Animação:** transições rápidas e sutis de opacidade/deslocamento em feedbacks; respeitar `prefers-reduced-motion`; evitar animação do texto em si.
- **Tipografia:** sistema sans-serif para interface e títulos; pilha monoespaçada de sistema apenas no conteúdo e nos metadados curtos; títulos compactos com hierarquia evidente.
- **Essência da marca:** um lugar simples para escrever algo e dar a cada texto seu próprio endereço; personalidade discreta, confiável e direta.
- **Voz:** objetiva e humana. Exemplos: “Escreva. Publique. Compartilhe o link.” e “O endereço do texto não muda quando você o edita.”
- **Marca:** wordmark tipográfico “rascunho” com marca de folha/linha simples em traço, sem imagens decorativas desnecessárias.
- **Cor de assinatura:** verde-lima suave, usado principalmente para CTA primário e estados de confirmação.

## Implantação e testes

- Netlify build publica `dist/public`; Netlify Functions são empacotadas da pasta `netlify/functions`. Rotas de API apontam à Function e rotas de interface retornam `index.html`.
- Segredos são configurados no painel do Netlify, nunca em `netlify.toml`, no repositório ou em valores `VITE_*`.
- Testar handlers contra storage isolado/falso e executar verificações full-stack localmente com Netlify CLI/Blobs local. Nunca gravar em dados de produção durante testes.
- Para prévia Manus, preservar o comando `pnpm dev`, o adaptador MySQL e os diagnósticos existentes sem ligar o deploy Netlify ao banco gerenciado.
