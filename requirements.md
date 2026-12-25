# Requisitos do produto — Darknote

## Objetivo

Um site escuro em que qualquer visitante possa escrever e publicar um texto persistente com um link próprio. A proprietária pode entrar num painel protegido para localizar, ler, editar e excluir qualquer registro.

## Fluxo público

- A página inicial oferece editor responsivo, título opcional e campo opcional para sugerir o final do link.
- Ao publicar, o texto é salvo em armazenamento persistente no Netlify e o site mostra um link permanente e copiável. Se o visitante não escolher o endereço, gerar um slug legível e exclusivo.
- Se o slug escolhido já existir, informar o conflito; nunca substituir outro texto.
- Cada link `/n/:slug` abre somente o texto correspondente após recarregar ou abrir em outro dispositivo. Textos não aparecem numa lista pública.
- Mostrar ao autor que qualquer pessoa com o link pode ler o texto.

## Painel administrativo

- A rota `/admin` exige uma senha mantida apenas como segredo de runtime (`DARKNOTE_ADMIN_PASSWORD`); a senha não pode estar no código, no bundle nem no navegador após o envio.
- A sessão deve ser validada no servidor por cookie assinado, `HttpOnly`, `Secure` em produção e `SameSite=Lax`. As operações administrativas nunca confiam em estado ou papel enviado pelo cliente.
- O painel lista todos os textos, ordenados do mais recente para o mais antigo, com busca por título, slug e conteúdo.
- A proprietária pode ler e editar o texto completo; alterações mantêm o slug/link existente.
- Excluir somente após confirmação explícita; exclusão permanente e rota pública indisponível após excluir.
- Listagem, edição e exclusão são inacessíveis sem sessão administrativa válida.

## Dados, segurança e comportamento

- Hospedagem alvo: Netlify Static + Netlify Functions; produção grava em Netlify Blobs, sem banco SQL ou arquivo TXT como fonte de verdade.
- O armazenamento Netlify deve usar consistência forte para que publicação, atualização e exclusão reflitam imediatamente na leitura.
- A prévia do projeto Manus pode continuar usando o MySQL gerenciado por um adaptador de desenvolvimento; esse banco não é dependência do deploy Netlify.
- API pública permite somente criação validada e consulta individual por slug; listagem e operações de gestão exigem sessão administrativa.
- Limitar texto a 50.000 caracteres e slug a 80; normalizar slugs e garantir exclusividade.
- Preservar acentos e quebras de linha. Renderizar como texto simples, nunca executar HTML inserido pelo autor.
- Interface escura, acessível por teclado e utilizável em celular.
- A implantação exige configurar `DARKNOTE_ADMIN_PASSWORD` e um `DARKNOTE_SESSION_SECRET` forte nas variáveis/segredos do Netlify. Os valores não são versionados.

## Decisões atualizadas

O destino pedido é Netlify. A versão de publicação manual por `dados.txt` e a dependência de login proprietário do Manus foram aposentadas para o site hospedado: produção usa Netlify Blobs e autenticação administrativa própria por senha secreta. O armazenamento MySQL permanece apenas para a prévia do projeto Manus, se necessário; não é usado pela implantação Netlify.
