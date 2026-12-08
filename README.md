# Milagres

Site de votação natalino: os visitantes escolhem qual presente será aberto.
Hospedado na **Cloudflare Pages** (site + API + banco de dados D1, tudo no plano gratuito),
com o código versionado neste repositório do GitHub.

- `/` – página principal (pública)
- `/admin.html` – resultados e controle das rodadas (protegida por senha, conferida no servidor)

## Estrutura

```
public/            → tudo que vai para o navegador
  index.html       → página de votação
  admin.html       → página de resultados
  css/style.css
  js/config.js     → ⚙️ nomes, posições, empilhamento, imagens e sons
  js/main.js       → cena, brilho, zoom, pop-up
  js/audio.js      → música (Noite Feliz, domínio público), lareira e vento gerados no navegador
  js/neve.js       → nevasca
  js/api.js        → comunicação com o servidor
  js/admin.js      → página de resultados
  imgs/            → imagens otimizadas (fundo, pessoas, presentes)
ferramentas/       → script que gera as imagens a partir das artes originais
functions/api/     → rotas do servidor (rodam na Cloudflare)
servidor/util.js   → funções compartilhadas do servidor
schema.sql         → criação do banco de dados
wrangler.toml      → configuração da Cloudflare
```

## Publicar pela primeira vez

Precisa do [Node.js](https://nodejs.org) instalado. Todos os comandos são rodados dentro desta pasta.

1. **Entrar na Cloudflare pelo terminal**
   ```
   npx wrangler login
   ```
2. **Criar o banco de dados**
   ```
   npx wrangler d1 create milagres
   ```
   Copie o `database_id` que aparecer e cole no `wrangler.toml`, no lugar de `COLE_AQUI_O_ID_DO_BANCO`.
3. **Criar as tabelas**
   ```
   npx wrangler d1 execute milagres --remote --file=schema.sql
   ```
4. **Enviar para o GitHub** (commit + push).
5. **Criar o projeto na Cloudflare:** painel → *Workers & Pages* → *Create* → *Pages* →
   *Connect to Git* → escolha `yyRed-dev/Milagres`.
   - Framework preset: **None**
   - Build command: *(vazio)*
   - Build output directory: **public**
6. **Definir a senha da área restrita:** no projeto → *Settings* → *Variables and Secrets* →
   *Add* → tipo **Secret**, nome `ADMIN_SENHA`, valor = sua senha. Depois faça um novo deploy
   (*Deployments* → *Retry deployment*) para a senha valer.
7. **Conferir o banco:** em *Settings* → *Bindings* deve aparecer `DB → milagres`
   (vem do `wrangler.toml`). Se não aparecer, adicione um binding D1 com nome `DB`.

Pronto: o site fica em `https://milagres.pages.dev` (ou o nome que a Cloudflare der).
A cada `git push`, a Cloudflare publica a nova versão sozinha.

## Testar no computador

### Teste completo (com votação de verdade) — recomendado
Simula a Cloudflare no seu PC: site + servidor + banco de dados local.

```
cd "C:\Users\Joao Pedro\Desktop\Vscode\Git\Milagres"
copy .dev.vars.exemplo .dev.vars
npx wrangler d1 execute milagres --local --file=schema.sql
npx wrangler pages dev
```
- Na primeira vez o `npx` pergunta se pode instalar o wrangler: responda `y`.
- Abra o `.dev.vars` e troque `troque-esta-senha` pela senha que quiser para testar.
- Abra **http://localhost:8788** (votação) e **http://localhost:8788/admin.html** (resultados).
- Para simular outra pessoa votando, use uma **janela anônima** ou outro navegador.
- Para parar: `Ctrl + C` no terminal. Os votos de teste ficam guardados em `.wrangler/`
  (apague essa pasta para zerar tudo).

### Teste rápido (só o visual)
Dê dois cliques em `public\index.html`, ou use a extensão **Live Server** do VS Code.
Cena, brilho, zoom, sons e pop-up funcionam, mas em **modo de teste**: o voto fica só no
seu navegador e a página de resultados não abre. Aberto com dois cliques, a área de clique
de cada pessoa vira um retângulo (o navegador bloqueia a leitura do contorno); pelo Live
Server ou pelo wrangler ela segue a silhueta exata.

## Imagens

`public/imgs/` tem as versões otimizadas para a web (~1,3 MB no total), geradas a partir das
artes originais em `imgs/Oficiais/` (que **não** vão para o GitHub: o PSD passa do limite de 100 MB).

Se o artista mandar uma versão nova, substitua os arquivos em `imgs/Oficiais/` mantendo os
nomes e rode:
```
pip install pillow numpy scipy
python ferramentas/processar.py
```
Se alguma caixa mudar, copie os números impressos no final para `public/js/config.js`.

## Como funciona a votação

- Cada navegador recebe um identificador e pode votar **uma vez por rodada**
  (guardado no navegador **e** conferido no servidor).
- O servidor também limita a 15 votos por conexão (wi-fi) por rodada, para dificultar abuso
  sem travar quem divide a mesma rede. Ajuste em `functions/api/votar.js` (`MAX_POR_CONEXAO`).
- Na página de resultados: **"Encerrar e desligar o vencedor"** fecha a rodada, desliga o mais votado
  e libera todos para votar de novo. As chaves ligam/desligam cada pessoa manualmente.
- Após 10 senhas erradas, o endereço fica bloqueado por 15 minutos.

## Sons

Por padrão, tudo é gerado pelo próprio navegador (sem arquivos e sem direitos autorais):
caixinha de música tocando *Noite Feliz* (Franz Gruber, 1818 — domínio público), lareira e vento.
Para usar arquivos próprios, coloque-os em `public/audio/` e preencha `audio` no `config.js`.
Boas fontes de áudio livre: Pixabay (música e efeitos) e Freesound (filtre por licença CC0).
