create type product_status as enum ('draft', 'available', 'reserved', 'sold', 'hidden');
create type order_status as enum (
  'pending_payment', 'paid', 'conflict', 'label_generated',
  'posted', 'delivered', 'expired', 'cancelled', 'refunded'
);

create table products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null check (char_length(title) between 3 and 120),
  brand text not null check (brand in ('farm', 'renner', 'riachuelo', 'cea', 'outras')),
  category text not null check (category in ('vestidos', 'blusas', 'saias', 'calcas', 'shorts', 'macacoes', 'casacos', 'acessorios')),
  size text not null check (size in ('PP', 'P', 'M', 'G', 'GG', '34', '36', '38', '40', '42', '44', '46', 'U')),
  condition text not null check (condition in ('nova_com_etiqueta', 'nova_sem_etiqueta', 'seminova')),
  price_cents integer not null check (price_cents > 0),
  original_price_cents integer check (original_price_cents is null or original_price_cents > price_cents),
  description text not null default '',
  measurements jsonb not null default '{}'::jsonb,
  weight_g integer check (weight_g is null or weight_g > 0),
  height_cm integer check (height_cm is null or height_cm > 0),
  width_cm integer check (width_cm is null or width_cm > 0),
  length_cm integer check (length_cm is null or length_cm > 0),
  status product_status not null default 'draft',
  reserved_until timestamptz,
  reserved_order_id uuid,
  sold_at timestamptz,
  sold_order_id uuid,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index products_status_idx on products (status, published_at desc);

create table product_photos (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products (id) on delete cascade,
  storage_path text not null,
  position smallint not null check (position between 0 and 5),
  unique (product_id, position)
);

create table orders (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  status order_status not null default 'pending_payment',
  customer_name text not null,
  customer_email text not null,
  customer_cpf text not null,
  customer_phone text not null,
  address jsonb not null,
  shipping_service text not null check (shipping_service in ('pac', 'sedex')),
  shipping_service_id integer not null,
  shipping_cents integer not null check (shipping_cents >= 0),
  shipping_days integer,
  packages jsonb not null default '[]'::jsonb,
  subtotal_cents integer not null,
  total_cents integer not null,
  expires_at timestamptz not null,
  mp_preference_id text,
  mp_init_point text,
  mp_payment_id text,
  me_shipment_id text,
  tracking_code text,
  label_url text,
  label_lock_until timestamptz, -- trava curta da geração de etiqueta: uma compra no Melhor Envio por vez
  tracking_emailed_at timestamptz,
  confirmation_emailed_at timestamptz, -- e-mails de pedido pago (compradora e Fran): reivindicado antes de enviar, devolvido se o envio falhar
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  posted_at timestamptz,
  delivered_at timestamptz,
  refunded_at timestamptz
);
create index orders_status_idx on orders (status, created_at desc);
create unique index orders_me_shipment_idx on orders (me_shipment_id) where me_shipment_id is not null;

create table order_items (
  order_id uuid not null references orders (id) on delete cascade,
  product_id uuid not null references products (id),
  price_cents integer not null,
  title text not null,
  primary key (order_id, product_id)
);

-- Pagamento aprovado a mais num pedido que já tinha outro (a compradora pagou duas vezes, por exemplo Pix e cartão).
-- Uma linha por pagamento: o aviso à Fran sai uma vez e o estorno é manual, no painel do Mercado Pago.
create table extra_payments (
  payment_id text primary key,
  order_id uuid not null references orders (id),
  created_at timestamptz not null default now()
);

create table settings (
  id smallint primary key default 1 check (id = 1),
  origin jsonb not null default '{}'::jsonb,
  category_defaults jsonb not null default '{
    "vestidos":   {"weightG": 400, "heightCm": 10, "widthCm": 20, "lengthCm": 30},
    "blusas":     {"weightG": 200, "heightCm": 10, "widthCm": 20, "lengthCm": 30},
    "saias":      {"weightG": 250, "heightCm": 10, "widthCm": 20, "lengthCm": 30},
    "calcas":     {"weightG": 500, "heightCm": 10, "widthCm": 20, "lengthCm": 30},
    "shorts":     {"weightG": 200, "heightCm": 10, "widthCm": 20, "lengthCm": 30},
    "macacoes":   {"weightG": 450, "heightCm": 10, "widthCm": 20, "lengthCm": 30},
    "casacos":    {"weightG": 700, "heightCm": 10, "widthCm": 20, "lengthCm": 30},
    "acessorios": {"weightG": 150, "heightCm": 10, "widthCm": 20, "lengthCm": 30}
  }'::jsonb,
  me_access_token text,
  me_refresh_token text,
  me_token_expires_at timestamptz,
  updated_at timestamptz not null default now()
);
insert into settings (id) values (1);

-- Peça pode ser pega por um pedido: disponível, reserva vencida, ou reservada pelo próprio pedido.
create function product_is_claimable(p products, p_order_id uuid) returns boolean
language sql stable as $$
  select p.status = 'available'
      or (p.status = 'reserved' and (p.reserved_until < now() or coalesce(p.reserved_order_id = p_order_id, false)))
$$;

create function new_order_code() returns text
language plpgsql as $$
declare
  alphabet constant text := '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  c text;
begin
  loop
    c := 'DF-';
    for i in 1..6 loop
      c := c || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from orders where code = c);
  end loop;
  return c;
end $$;

-- Reserva atômica + criação do pedido. Subtotal vem dos preços do banco.
create function place_order(p_product_ids uuid[], p_customer jsonb, p_shipping jsonb, p_reserve_minutes integer)
returns jsonb language plpgsql as $$
declare
  v_ids uuid[] := array(select distinct unnest(p_product_ids));
  v_order_id uuid := gen_random_uuid();
  v_taken uuid[];
  v_subtotal integer;
  v_shipping integer := (p_shipping ->> 'cents')::integer;
  v_code text;
  v_expires timestamptz := now() + make_interval(mins => p_reserve_minutes);
begin
  if coalesce(array_length(v_ids, 1), 0) = 0 then
    raise exception 'empty_cart';
  end if;

  -- No máximo dois pedidos aguardando pagamento por e-mail ou CPF: quem reserva peças e não paga não segura a vitrine inteira.
  if (
    select count(*) from orders
     where status = 'pending_payment' and expires_at > now()
       and (customer_email = p_customer ->> 'email' or customer_cpf = p_customer ->> 'cpf')
  ) >= 2 then
    return jsonb_build_object('ok', false, 'reason', 'too_many_pending');
  end if;

  perform 1 from products where id = any(v_ids) order by id for update;

  select coalesce(array_agg(x), '{}') into v_taken
  from unnest(v_ids) as x
  where not exists (
    select 1 from products p where p.id = x and product_is_claimable(p, null::uuid)
  );
  if coalesce(array_length(v_taken, 1), 0) > 0 then
    return jsonb_build_object('ok', false, 'taken', to_jsonb(v_taken));
  end if;

  select sum(price_cents)::integer into v_subtotal from products where id = any(v_ids);
  v_code := new_order_code();

  insert into orders (
    id, code, customer_name, customer_email, customer_cpf, customer_phone, address,
    shipping_service, shipping_service_id, shipping_cents, shipping_days, packages,
    subtotal_cents, total_cents, expires_at
  ) values (
    v_order_id, v_code, p_customer ->> 'name', p_customer ->> 'email', p_customer ->> 'cpf',
    p_customer ->> 'phone', p_customer -> 'address',
    p_shipping ->> 'service', (p_shipping ->> 'service_id')::integer, v_shipping,
    (p_shipping ->> 'days')::integer, coalesce(p_shipping -> 'packages', '[]'::jsonb),
    v_subtotal, v_subtotal + v_shipping, v_expires
  );

  insert into order_items (order_id, product_id, price_cents, title)
  select v_order_id, id, price_cents, title from products where id = any(v_ids);

  update products
     set status = 'reserved', reserved_until = v_expires, reserved_order_id = v_order_id, updated_at = now()
   where id = any(v_ids);

  return jsonb_build_object(
    'ok', true, 'order_id', v_order_id, 'code', v_code,
    'subtotal_cents', v_subtotal, 'total_cents', v_subtotal + v_shipping, 'expires_at', v_expires
  );
end $$;

-- Aplica pagamento confirmado pela API do Mercado Pago. Idempotente.
-- Status diferente de 'approved' não muda nada: no Checkout Pro a compradora pode tentar outro cartão,
-- e a reserva vence sozinha em 30 min.
-- Outro pagamento aprovado num pedido que já foi resolvido (pago, em conflito, enviado...) é pagamento a mais:
-- vai para extra_payments e a resposta traz 'extra': true uma única vez por pagamento, para a Fran estornar à mão.
create function apply_payment(p_order_id uuid, p_payment_id text, p_status text)
returns jsonb language plpgsql as $$
declare
  v_order orders;
  v_blocked integer;
  v_inserted integer;
begin
  select * into v_order from orders where id = p_order_id for update;
  if not found then
    return jsonb_build_object('status', null, 'changed', false);
  end if;
  if p_status is distinct from 'approved' then
    return jsonb_build_object('status', v_order.status, 'changed', false);
  end if;
  if v_order.status not in ('pending_payment', 'expired') then
    if p_payment_id is distinct from v_order.mp_payment_id then
      insert into extra_payments (payment_id, order_id) values (p_payment_id, p_order_id) on conflict do nothing;
      get diagnostics v_inserted = row_count;
      if v_inserted > 0 then
        return jsonb_build_object('status', v_order.status, 'changed', false, 'extra', true);
      end if;
    end if;
    return jsonb_build_object('status', v_order.status, 'changed', false);
  end if;

  perform 1 from products
   where id in (select product_id from order_items where order_id = p_order_id)
   order by id for update;

  select count(*) into v_blocked
    from order_items oi join products p on p.id = oi.product_id
   where oi.order_id = p_order_id and not product_is_claimable(p, p_order_id);

  if v_blocked > 0 then
    update products
       set status = 'available', reserved_until = null, reserved_order_id = null, updated_at = now()
     where reserved_order_id = p_order_id and status = 'reserved';
    update orders set status = 'conflict', mp_payment_id = p_payment_id, paid_at = now() where id = p_order_id;
    return jsonb_build_object('status', 'conflict', 'changed', true);
  end if;

  update products
     set status = 'sold', sold_at = now(), sold_order_id = p_order_id,
         reserved_until = null, reserved_order_id = null, updated_at = now()
   where id in (select product_id from order_items where order_id = p_order_id);
  update orders set status = 'paid', mp_payment_id = p_payment_id, paid_at = now() where id = p_order_id;
  return jsonb_build_object('status', 'paid', 'changed', true);
end $$;

create function cancel_order(p_order_id uuid) returns void
language plpgsql as $$
begin
  update orders set status = 'cancelled' where id = p_order_id and status = 'pending_payment';
  update products
     set status = 'available', reserved_until = null, reserved_order_id = null, updated_at = now()
   where reserved_order_id = p_order_id and status = 'reserved';
end $$;

create function expire_stale_orders() returns integer
language plpgsql as $$
declare
  n integer;
begin
  update orders set status = 'expired' where status = 'pending_payment' and expires_at < now();
  get diagnostics n = row_count;
  update products
     set status = 'available', reserved_until = null, reserved_order_id = null, updated_at = now()
   where status = 'reserved' and reserved_until < now();
  return n;
end $$;

create function mark_sold_offline(p_product_id uuid) returns boolean
language plpgsql as $$
begin
  update products
     set status = 'sold', sold_at = now(), sold_order_id = null,
         reserved_until = null, reserved_order_id = null, updated_at = now()
   where id = p_product_id
     and (status in ('available', 'draft', 'hidden') or (status = 'reserved' and reserved_until < now()));
  return found;
end $$;

-- O que a vitrine enxerga: publicadas, disponíveis/reservadas, e vendidas nos últimos 7 dias.
create view storefront_products as
select
  p.*,
  case when p.status = 'reserved' and p.reserved_until < now() then 'available' else p.status::text end as display_status,
  (select ph.storage_path from product_photos ph where ph.product_id = p.id order by ph.position limit 1) as cover_path
from products p
where p.published_at is not null
  and (p.status in ('available', 'reserved') or (p.status = 'sold' and p.sold_at > now() - interval '7 days'));
