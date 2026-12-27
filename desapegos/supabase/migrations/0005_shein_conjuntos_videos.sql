-- Marca Shein, categoria Conjuntos e tabela de vídeos das peças

alter table products drop constraint products_brand_check;
alter table products add constraint products_brand_check
  check (brand in ('farm', 'dressto', 'renner', 'riachuelo', 'cea', 'shein', 'outras'));

alter table products drop constraint products_category_check;
alter table products add constraint products_category_check
  check (category in ('vestidos', 'conjuntos', 'blusas', 'saias', 'calcas', 'shorts', 'macacoes', 'casacos', 'acessorios'));

alter table settings alter column category_defaults set default '{
  "vestidos":   {"weightG": 400, "heightCm": 10, "widthCm": 20, "lengthCm": 30},
  "conjuntos":  {"weightG": 450, "heightCm": 10, "widthCm": 20, "lengthCm": 30},
  "blusas":     {"weightG": 200, "heightCm": 10, "widthCm": 20, "lengthCm": 30},
  "saias":      {"weightG": 250, "heightCm": 10, "widthCm": 20, "lengthCm": 30},
  "calcas":     {"weightG": 500, "heightCm": 10, "widthCm": 20, "lengthCm": 30},
  "shorts":     {"weightG": 200, "heightCm": 10, "widthCm": 20, "lengthCm": 30},
  "macacoes":   {"weightG": 450, "heightCm": 10, "widthCm": 20, "lengthCm": 30},
  "casacos":    {"weightG": 700, "heightCm": 10, "widthCm": 20, "lengthCm": 30},
  "acessorios": {"weightG": 150, "heightCm": 10, "widthCm": 20, "lengthCm": 30}
}'::jsonb;

update settings
   set category_defaults = coalesce(category_defaults, '{}'::jsonb) || '{"conjuntos": {"weightG": 450, "heightCm": 10, "widthCm": 20, "lengthCm": 30}}'::jsonb
 where not (coalesce(category_defaults, '{}'::jsonb) ? 'conjuntos');

create table if not exists product_videos (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products (id) on delete cascade,
  storage_path text not null,
  position smallint not null check (position between 0 and 1),
  unique (product_id, position)
);

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on table product_videos from anon, authenticated';
  end if;
end $$;
