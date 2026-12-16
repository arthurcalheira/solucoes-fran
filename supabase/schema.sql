-- Vitrine: banco de dados (Supabase / Postgres)
-- Cole este arquivo inteiro no SQL Editor do Supabase e clique em Run. Pode rodar mais de uma vez sem estragar nada.

-- ---------------------------------------------------------------------------
-- Quem pode editar: só os e-mails desta lista (edite pelo SQL Editor)
-- ---------------------------------------------------------------------------
create table if not exists public.admins (email text primary key);
alter table public.admins enable row level security; -- sem regras: ninguém lê nem altera pelo site
revoke all on public.admins from anon, authenticated;

create or replace function public.eh_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins a where lower(a.email) = lower(coalesce(auth.jwt() ->> 'email', '')));
$$;
revoke all on function public.eh_admin() from public;
grant execute on function public.eh_admin() to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Conteúdo do site
-- ---------------------------------------------------------------------------
create table if not exists public.perfil (
  id int primary key default 1 check (id = 1),
  nome text not null default 'Fran Calheira',
  iniciais text not null default 'FC',
  arroba text not null default '',
  bio text not null default '',
  instagram text not null default '',
  tiktok text not null default '',
  youtube text not null default '',
  foto_url text not null default '',
  reels jsonb not null default '[]'
);
alter table public.perfil add column if not exists tiktok text not null default '';
alter table public.perfil add column if not exists youtube text not null default '';

create table if not exists public.config (
  id int primary key default 1 check (id = 1),
  aba_rotulo text not null default 'Looks',
  sugestoes jsonb not null default '["Vestido","Bolsa","Tênis","Sandália","Calça","Camisa"]',
  origem_texto text not null default '',
  origem_cep text not null default '',
  frete_envio numeric(10,2),
  frete_tabela jsonb not null default '[]',   -- [{ "uf": "SP MG", "valor": 24.9, "prazo": "3 dias úteis" }]
  retirada_ativa boolean not null default false,
  retirada_texto text not null default '',
  pacote jsonb not null default '{"altura":8,"largura":25,"comprimento":30,"peso":0.5}' -- cm e kg, para cotar o SEDEX
);

create table if not exists public.grupos (
  id text primary key,
  titulo text not null,
  descricao text not null default '',
  etiqueta text not null default '',
  singular text not null default 'vitrine',
  plural text not null default 'vitrines',
  ordem int not null default 0
);

create table if not exists public.secoes (
  id text primary key,
  titulo text not null,
  descricao text not null default '',
  instagram text not null default '',
  capa text not null default '',
  ordem int not null default 0,
  visivel boolean not null default true,
  destaque boolean not null default false,
  fora_dos_posts boolean not null default false,
  grupo text not null default '',
  marca text not null default '',
  link text not null default ''   -- se preenchido, o cartão da seção abre esse endereço (ex.: loja em outro site)
);
alter table public.secoes add column if not exists link text not null default '';

create table if not exists public.vitrines (
  id text primary key,
  secao text not null references public.secoes(id) on update cascade on delete restrict,
  titulo text not null,
  tipo text not null default '',
  loja text not null default '',
  capa text not null default '',
  reels text not null default '',
  post text not null default '',
  destaque boolean not null default false,
  visivel boolean not null default true,
  ordem int not null default 0,
  publicado_em date,
  cupons jsonb not null default '[]',    -- [{ loja, regra, codigo }]
  produtos jsonb not null default '[]',  -- [{ nome, link, foto, preco, cat, loja, tam, nota, botao }]
  criado_em timestamptz not null default now()
);
create index if not exists vitrines_secao_idx on public.vitrines (secao);

create table if not exists public.cupons_lojas (
  id text primary key default gen_random_uuid()::text,
  loja text not null,
  codigo text not null default '',
  regra text not null default '',
  link text not null default '',
  logo_url text not null default '',
  dominio text not null default '',
  minimo numeric(10,2),
  remarcados boolean not null default false,
  ordem int not null default 0,
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);
alter table public.cupons_lojas add column if not exists minimo numeric(10,2);
alter table public.cupons_lojas add column if not exists remarcados boolean not null default false;

-- ---------------------------------------------------------------------------
-- Loja (Desapega)
-- ---------------------------------------------------------------------------
create table if not exists public.desapega_pecas (
  id text primary key default gen_random_uuid()::text,
  nome text not null,
  descricao text not null default '',
  preco numeric(10,2) not null check (preco > 0),
  tamanho text not null default '',
  estado text not null default '',
  medidas text not null default '',
  foto_url text not null default '',
  fotos jsonb not null default '[]',
  status text not null default 'disponivel' check (status in ('disponivel', 'reservado', 'vendido')),
  reservado_ate timestamptz,
  ordem int not null default 0,
  criado_em timestamptz not null default now()
);

create table if not exists public.pedidos (
  id text primary key default gen_random_uuid()::text,
  peca_id text references public.desapega_pecas(id) on delete set null,
  peca_nome text not null default '',
  nome text not null,
  email text not null,
  telefone text not null default '',
  entrega text not null check (entrega in ('envio', 'retirada')),
  cep text not null default '', endereco text not null default '', numero text not null default '', complemento text not null default '',
  bairro text not null default '', cidade text not null default '', uf text not null default '',
  valor_peca numeric(10,2) not null,
  frete numeric(10,2) not null default 0,
  total numeric(10,2) not null,
  status text not null default 'pendente' check (status in ('pendente', 'pago', 'enviado', 'cancelado')),
  rastreio text not null default '',
  pagbank_checkout text not null default '',
  pagbank_pedido text not null default '',
  pago_em timestamptz,
  criado_em timestamptz not null default now()
);

-- Reserva a peça para uma compra, sem deixar duas pessoas pegarem a mesma
create or replace function public.reservar_peca(p_id text, p_minutos int default 35)
returns setof public.desapega_pecas language sql security definer set search_path = public as $$
  update public.desapega_pecas
     set status = 'reservado', reservado_ate = now() + make_interval(mins => p_minutos)
   where id = p_id
     and (status = 'disponivel' or (status = 'reservado' and (reservado_ate is null or reservado_ate < now())))
  returning *;
$$;
revoke all on function public.reservar_peca(text, int) from public, anon, authenticated;
grant execute on function public.reservar_peca(text, int) to service_role;

-- ---------------------------------------------------------------------------
-- Números: cliques e visitas (o site só consegue gravar; ler, só no painel)
-- ---------------------------------------------------------------------------
create table if not exists public.cliques (
  id bigint generated always as identity primary key,
  vitrine_id text check (char_length(vitrine_id) <= 60),
  alvo text not null check (alvo in ('produto', 'cupom', 'loja')),
  nome text check (char_length(nome) <= 200),
  loja text check (char_length(loja) <= 60),
  criado_em timestamptz not null default now()
);
create index if not exists cliques_criado_idx on public.cliques (criado_em desc);

create table if not exists public.visitas (
  id bigint generated always as identity primary key,
  visitante text not null check (char_length(visitante) <= 40),
  pagina text not null check (char_length(pagina) <= 80),
  origem text not null default '' check (char_length(origem) <= 80),
  aparelho text not null default '' check (aparelho in ('', 'Celular', 'Computador')),
  criado_em timestamptz not null default now()
);
create index if not exists visitas_criado_idx on public.visitas (criado_em desc);

-- ---------------------------------------------------------------------------
-- Permissões (RLS): visitante só lê o que é público; só admin altera
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['perfil','config','grupos','secoes','vitrines','cupons_lojas','desapega_pecas','pedidos','cliques','visitas'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists admin_tudo on public.%I', t);
    execute format('drop policy if exists leitura_publica on public.%I', t);
    execute format('drop policy if exists registro_publico on public.%I', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;

  -- leitura aberta
  foreach t in array array['perfil','config','grupos','desapega_pecas'] loop
    execute format('grant select on public.%I to anon', t);
    execute format('create policy leitura_publica on public.%I for select to anon, authenticated using (true)', t);
  end loop;
  -- leitura aberta só do que está marcado para aparecer
  foreach t in array array['secoes','vitrines'] loop
    execute format('grant select on public.%I to anon', t);
    execute format('create policy leitura_publica on public.%I for select to anon, authenticated using (visivel or public.eh_admin())', t);
  end loop;
  grant select on public.cupons_lojas to anon;
  create policy leitura_publica on public.cupons_lojas for select to anon, authenticated using (ativo or public.eh_admin());

  -- o site grava cliques e visitas, mas não lê
  foreach t in array array['cliques','visitas'] loop
    execute format('grant insert on public.%I to anon', t);
    execute format('create policy registro_publico on public.%I for insert to anon, authenticated with check (true)', t);
  end loop;

  -- admin faz tudo (pedidos: só admin enxerga)
  foreach t in array array['perfil','config','grupos','secoes','vitrines','cupons_lojas','desapega_pecas','pedidos','cliques','visitas'] loop
    execute format('create policy admin_tudo on public.%I for all to authenticated using (public.eh_admin()) with check (public.eh_admin())', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Fotos (Storage): qualquer um vê pelo endereço da foto, só admin envia
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public) values ('fotos', 'fotos', true) on conflict (id) do update set public = true;
drop policy if exists fotos_leitura on storage.objects;
drop policy if exists fotos_admin_envia on storage.objects;
drop policy if exists fotos_admin_altera on storage.objects;
drop policy if exists fotos_admin_apaga on storage.objects;
-- O bucket é público: as fotos abrem pelo endereço direto. Listar os arquivos, só admin.
create policy fotos_leitura on storage.objects for select to authenticated using (bucket_id = 'fotos' and public.eh_admin());
create policy fotos_admin_envia on storage.objects for insert to authenticated with check (bucket_id = 'fotos' and public.eh_admin());
create policy fotos_admin_altera on storage.objects for update to authenticated using (bucket_id = 'fotos' and public.eh_admin()) with check (bucket_id = 'fotos' and public.eh_admin());
create policy fotos_admin_apaga on storage.objects for delete to authenticated using (bucket_id = 'fotos' and public.eh_admin());

-- ---------------------------------------------------------------------------
-- Conteúdo inicial (só entra se ainda não existir)
-- ---------------------------------------------------------------------------
insert into public.perfil (id, nome, iniciais, arroba, instagram, bio) values (1, 'Fran Calheira', 'FC', '@fran.calheira', 'https://www.instagram.com/fran.calheira/', 'Tudo que eu uso e indico, num lugar só.') on conflict (id) do nothing;
insert into public.config (id) values (1) on conflict (id) do nothing;
insert into public.secoes (id, titulo, descricao, ordem, destaque) values
  ('looks-reels', 'Reels', 'Os looks dos meus Reels, com todos os links', 1, true),
  ('desapega', 'Desapego', 'Peças minhas à venda', 9, false)
on conflict (id) do nothing;

-- DEPOIS DE RODAR: libere o seu e-mail para entrar no painel (troque pelo e-mail do usuário criado em Authentication):
-- insert into public.admins (email) values ('seu-email@exemplo.com');
