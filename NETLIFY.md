# Implantar o Darknote no Netlify

O site é publicado como frontend estático, e a API roda em Netlify Functions. As notas de produção ficam em Netlify Blobs; não é necessário criar um banco SQL. A prévia Manus continua separada e usa o MySQL do projeto.

1. Envie este projeto completo a um repositório Git que a conta Netlify possa acessar e importe esse repositório no Netlify.
2. Confirme a configuração de build: comando `pnpm build:static`, diretório de publicação `dist/public` e pasta de Functions `netlify/functions`. O `netlify.toml` deste projeto já declara esses valores.
3. No painel Netlify, abra **Project configuration → Environment variables** e configure `DARKNOTE_ADMIN_PASSWORD` com uma senha forte, exclusiva e de pelo menos 16 caracteres e `DARKNOTE_SESSION_SECRET` com pelo menos 32 caracteres aleatórios. Adicione os valores para os contextos Production e Deploy previews conforme desejar e execute um novo deploy após salvá-los.
4. Em **Storage → Blobs**, habilite/adicione o armazenamento do projeto se o Netlify solicitar. A aplicação cria e usa o store `darknote-texts-v1` em runtime.
5. Após o deploy, teste publicar um texto, abrir seu link `/n/...`, entrar em `/admin`, editar mantendo o endereço e excluir após a confirmação.

Não coloque os valores secretos no arquivo `netlify.toml`, em `VITE_*`, no Git ou no código. Sem a senha e a chave de sessão definidas no runtime, a área `/admin` mostrará que ainda precisa ser configurada. A implantação via upload de pasta estática não inclui Functions; use a integração Git do Netlify ou o Netlify CLI autenticado.
