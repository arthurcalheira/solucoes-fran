-- RLS ligado sem policies: PostgREST (anon/authenticated) não lê nem escreve nada.
-- O app acessa o banco pelo servidor com o papel postgres, que ignora RLS.
alter table products enable row level security;
alter table product_photos enable row level security;
alter table orders enable row level security;
alter table order_items enable row level security;
alter table extra_payments enable row level security;
alter table settings enable row level security;
