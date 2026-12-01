# Vitrine da Fran Calheira

Site de vitrine para Instagram: reúne os looks, os achados, os cupons e uma lojinha de desapego num lugar só.
É uma página leve (HTML, CSS e JavaScript puros, sem etapa de build) com um painel para editar tudo e um banco de dados no Supabase.

## O que tem aqui

| Pasta / arquivo | Para que serve |
| --- | --- |
| `index.html` + `assets/site.js` + `assets/site.css` | O site que o público vê |
| `painel/` + `assets/painel.js` + `assets/painel.css` | O painel de edição (endereço: `seusite.com.br/painel/`) |
| `assets/dados.js` | Conversa com o banco de dados (usado pelo site e pelo painel) |
| `assets/config.js` | **O único arquivo que você precisa editar** para ligar o banco |
| `assets/demo.js` | Dados de exemplo do modo demonstração |
| `supabase/schema.sql` | Cria as tabelas e as regras de acesso |
| `supabase/functions/` | Busca de foto e preço das peças (`produto-info`, publicada), além de frete, pagamento (PagBank) e confirmação de pagamento (não publicadas) |

## O que o site faz

**Página inicial**
- Topo com foto, nome, frase, botão do Instagram e botão de copiar o link do site.
- Atalho de busca: "Qual peça você viu no Instagram?".
- **Último post** em destaque, com a data e o número de peças.
- **Cupons do dia**: faixa de cupons com logo da loja, porcentagem em destaque, botão de copiar e link para a loja.
- **Últimos posts**: grade com os 6 posts anteriores.
- **Seções**: cartões numerados com fotos. A seção principal fica escura e no topo; seções podem ser agrupadas (por exemplo "Lives", com uma seção por loja).
- Menu fixo: Início, Buscar, Cupons e a seção principal. No celular fica embaixo, estilo aplicativo; no computador, em cima.

**Páginas internas** (cada uma tem endereço próprio, por exemplo `seusite.com.br/#reels-28-11`, bom para divulgar nos stories)
- **Seção**: grade com as capas das vitrines, data e número de peças.
- **Grupo**: as vitrines separadas por loja, com atalhos para pular até cada loja.
- **Vitrine**: cupons daquele post, link para assistir o reels, filtro por categoria e os produtos. Tocar no produto abre a loja pelo link de afiliado.
- **Busca**: procura em todos os produtos por nome, loja, categoria ou vitrine, sem depender de acento; filtro por loja e sugestões.
- **Cupons**: todos os cupons, com copiar e "entrar na loja".
- **Loja (Desapega)**: peças únicas à venda, simulador de frete por CEP, página da peça com galeria e formulário de compra (o endereço é preenchido sozinho pelo CEP), entrega por SEDEX ou retirada, pagamento por Pix ou cartão no PagBank. A peça fica reservada enquanto a pessoa paga e sai de venda sozinha quando o pagamento é confirmado.

**Outros cuidados**
- O botão de copiar cupom funciona dentro do navegador do Instagram e do WhatsApp (onde o jeito comum falha).
- Animações de entrada, que são desligadas para quem pede menos movimento no aparelho.
- Conta **visitas** (pessoas, páginas, origem: Instagram, WhatsApp, Google…) e **cliques** (produtos, cupons copiados, idas à loja). Sem cookies de terceiros: só um código aleatório guardado no navegador.

## O painel (`/painel/`)

| Aba | O que edita |
| --- | --- |
| Vitrines | Um Reels por vitrine. Dá para **colar a mensagem da automação** (título, link do Reels e as peças com os links) e o painel monta a vitrine sozinho, buscando foto e preço de cada peça na página da loja |
| Seções | As seções da página inicial, a seção principal e os grupos |
| Cupons | Os cupons das lojas parceiras |
| Loja | As peças do Desapega, com várias fotos |
| Pedidos | Compras feitas, situação e código de rastreio |
| Perfil | Nome, foto, frase, Instagram |
| Ajustes | Nome da 4ª aba do menu, sugestões da busca, frete e retirada |
| Cliques / Visitas | Os números dos últimos 7, 30 ou 90 dias |

As fotos enviadas são reduzidas no próprio navegador antes de subir, para o site continuar rápido.

### Colar a mensagem do Reels

Na aba Vitrines, cole a mensagem que a automação do Instagram envia e toque em **Montar a vitrine**. O painel entende este formato:

```
Reel Renner brilho além das festas 30/11        <- título (opcional; a data vira a data do post)
https://www.instagram.com/reel/XXXX/             <- link do Reels (opcional)
🔥 35% off cupom FRANCALHEIRA SEM MÍNIMO         <- cupom (opcional)
📌 Vestido curto acetinado ideal G               <- nome da peça ("ideal G" / "uso P" vira observação)
https://tidd.ly/xxxx                             <- link da peça, na linha de baixo
MAIS OFERTAS                                     <- daqui para baixo é ignorado (grupos de WhatsApp)
```

Depois de montar, o painel busca foto e preço de cada peça pela função `produto-info` (só funciona para quem está logado no painel). Peça esgotada na loja costuma vir sem preço. Confira e toque em Salvar.

O visual do site segue a identidade do site de desapegos: creme, vinho, Fraunces nos títulos e Instrument Sans nos textos. As cores e fontes ficam no começo de `assets/site.css`.

## Situação atual

O site está no ar em **https://vitrine.cuponsdafran.com.br** e o painel em **https://vitrine.cuponsdafran.com.br/painel/** (projeto `solucoes-fran` na Vercel; o endereço `solucoes-fran.vercel.app` também funciona).

O cartão Desapega da página inicial abre a loja que já existia, em `desapegos.cuponsdafran.com.br`. Isso é o campo "Abrir outro site" da seção, no painel; se ele for esvaziado, a seção volta a usar a loja embutida da vitrine.

O site já está ligado ao banco de dados: projeto **vitrine-fran** no Supabase (região São Paulo), com as tabelas e regras de `supabase/schema.sql` aplicadas. O endereço e a chave pública estão em `assets/config.js`.

Ainda falta: cadastrar o conteúdo pelo painel. As funções de frete e pagamento não foram publicadas, porque a loja embutida não está em uso.

O projeto da Vercel não está ligado ao GitHub: mudanças no código só vão ao ar com uma nova publicação. Para publicar sozinho a cada alteração, conecte o repositório em Vercel → Project → Settings → Git.

## Modo demonstração

Se `assets/config.js` ficar com os campos vazios, o site abre com **dados de exemplo fictícios** e o painel funciona sem senha, guardando as edições só no navegador de quem está mexendo. Serve para conhecer e testar; **não é para ir ao ar assim**, porque cada visitante veria os exemplos e poderia abrir o painel de teste.

Para ver na sua máquina: abra a pasta com qualquer servidor simples, por exemplo `python3 -m http.server 8000`, e acesse `http://localhost:8000`.

## Colocar no ar

### 1. Banco de dados (Supabase)
1. Crie um projeto em [supabase.com](https://supabase.com).
2. Em **SQL Editor**, cole o conteúdo de `supabase/schema.sql` e clique em **Run**.
3. Em **Authentication → Users**, crie o usuário que vai entrar no painel (e-mail e senha). Em **Authentication → Sign In / Providers**, desligue "Allow new users to sign up".
4. De volta ao SQL Editor, libere esse e-mail como administrador:
   ```sql
   insert into public.admins (email) values ('email-da-fran@exemplo.com');
   ```
5. Em **Project Settings → API**, copie a **Project URL** e a chave **publishable** (ou `anon`) para `assets/config.js`. Nunca coloque a chave `service_role` no site.

Só com isso o site, os cupons, a busca, o painel e os números já funcionam. A loja precisa do passo 2.

### 2. Loja: frete e pagamento (opcional)
Com a [CLI do Supabase](https://supabase.com/docs/guides/cli) instalada, na pasta do projeto:

```bash
supabase link --project-ref SEU_PROJETO
supabase secrets set SITE_URL=https://seusite.com.br \
  PAGBANK_TOKEN=token_do_pagbank \
  WEBHOOK_SEGREDO=uma_frase_longa_e_aleatoria \
  MELHOR_ENVIO_TOKEN=token_do_melhor_envio \
  MELHOR_ENVIO_CONTATO="Vitrine (seu-email@exemplo.com)"
supabase functions deploy frete checkout pagbank-webhook
```

- `PAGBANK_TOKEN`: gerado na conta PagBank da Fran (área de integrações). Para testar sem dinheiro de verdade, use o token de sandbox e acrescente `PAGBANK_URL=https://sandbox.api.pagseguro.com`.
- `MELHOR_ENVIO_TOKEN` é opcional. Sem ele (ou se a cotação falhar), o frete vem da tabela por estado e do frete fixo definidos em **Ajustes**. Para o sandbox: `MELHOR_ENVIO_URL=https://sandbox.melhorenvio.com.br`.
- Em **Ajustes**, preencha a cidade e o CEP de origem.

### 3. Hospedagem
É um site estático: basta publicar a pasta. Na [Vercel](https://vercel.com), importe o repositório e publique sem configurar nada (o `vercel.json` já cuida dos cabeçalhos de segurança). Depois aponte o domínio.

Antes de divulgar, troque em `index.html` o título, a descrição e, se quiser, adicione uma imagem de compartilhamento (`og:image`).

## Segurança, em resumo
- Visitante só **lê** o que é público e só **grava** visitas e cliques. Não lê pedidos, nem números, nem a lista de administradores.
- Só os e-mails da tabela `admins` alteram conteúdo, mesmo que outra pessoa consiga criar uma conta.
- Preço e frete são sempre recalculados no servidor na hora da compra; o que vem do navegador não é usado para cobrar.
- A confirmação de pagamento exige um segredo no endereço **e** é conferida direto na API do PagBank antes de marcar o pedido como pago.

## O que foi testado e o que não foi
- **Testado**: todas as telas do site e do painel em modo demonstração (celular e computador); o `schema.sql` num Postgres real, incluindo as regras de acesso e a reserva de peça; o formato dos pedidos que o site faz ao Supabase.
- **Ainda não testado com serviço real**: as três funções de `supabase/functions/` (precisam das contas do PagBank e do Melhor Envio). Foram escritas seguindo a documentação oficial dos dois serviços. Faça uma compra de teste no sandbox antes de vender de verdade.
