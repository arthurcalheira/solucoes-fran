-- Dados de exemplo do banco local (npm run db:dev). Só roda na criação de .devdb/.
-- As fotos são marcadores gerados em public/dev-fotos/seed/ (não são peças reais).

insert into products
  (slug, title, brand, category, size, condition, price_cents, original_price_cents,
   description, measurements, status, reserved_until, sold_at, published_at)
values
  ('vestido-midi-estampa-tucanos', 'Vestido midi estampa tucanos', 'farm', 'vestidos', 'M', 'seminova', 18990, 49800,
   'Viscose leve, alças reguláveis e forro só no busto. Usei duas vezes, sem marcas de uso.',
   '{"busto": 92, "cintura": 76, "comprimento": 118}', 'available', null, null, now() - interval '1 hours'),
  ('blusa-cropped-de-linho-off-white', 'Blusa cropped de linho off-white', 'renner', 'blusas', 'P', 'nova_com_etiqueta', 5990, 11990,
   'Linho com viscose, botões de madrepérola. Nunca usada, ainda com a etiqueta.',
   '{"busto": 88, "comprimento": 44}', 'available', null, null, now() - interval '3 hours'),
  ('saia-midi-plissada-verde-musgo', 'Saia midi plissada verde-musgo', 'riachuelo', 'saias', '38', 'seminova', 6990, null,
   'Plissado fino com elástico na cintura. Cai bem do 36 ao 40.',
   '{"cintura": 70, "comprimento": 78}', 'reserved', now() + interval '20 minutes', null, now() - interval '5 hours'),
  ('calca-wide-leg-de-alfaiataria', 'Calça wide leg de alfaiataria', 'cea', 'calcas', '40', 'nova_sem_etiqueta', 8990, 15999,
   'Cintura alta, bolsos faca e barra italiana. Comprei no tamanho errado e nunca usei.',
   '{"cintura": 74, "comprimento": 108}', 'available', null, null, now() - interval '8 hours'),
  ('short-jeans-cintura-alta', 'Short jeans cintura alta', 'renner', 'shorts', '36', 'seminova', 4990, null,
   'Jeans sem elastano, barra desfiada de fábrica.',
   '{"cintura": 66, "comprimento": 34}', 'available', null, null, now() - interval '12 hours'),
  ('macacao-longo-floral-com-amarracao', 'Macacão longo floral com amarração nas costas', 'farm', 'macacoes', 'G', 'seminova', 22990, 59800,
   'Estampa exclusiva, pantalona, decote nas costas com amarração. Usado em uma festa.',
   '{"busto": 100, "cintura": 84, "comprimento": 142}', 'available', null, null, now() - interval '18 hours'),
  ('jaqueta-jeans-oversized', 'Jaqueta jeans oversized', 'cea', 'casacos', 'M', 'seminova', 9990, null,
   'Lavagem média, modelagem ampla. Leve desgaste natural nos punhos.',
   '{"busto": 112, "comprimento": 62}', 'available', null, null, now() - interval '26 hours'),
  ('bolsa-de-palha-com-alca-de-couro', 'Bolsa de palha com alça de couro', 'outras', 'acessorios', 'U', 'nova_sem_etiqueta', 7990, 13990,
   'Palha natural trançada à mão, forro de algodão com fecho de ímã.',
   '{}', 'available', null, null, now() - interval '30 hours'),
  ('vestido-curto-bordado', 'Vestido curto bordado', 'farm', 'vestidos', 'P', 'nova_com_etiqueta', 25990, 54800,
   'Algodão com bordado inglês e mangas bufantes. Com etiqueta.',
   '{"busto": 86, "cintura": 70, "comprimento": 84}', 'sold', null, now() - interval '1 day', now() - interval '36 hours'),
  ('blusa-de-trico-listrada', 'Blusa de tricô listrada', 'riachuelo', 'blusas', 'GG', 'seminova', 5490, null,
   'Tricô macio, não pinica. Listras em cru e marinho.',
   '{"busto": 116, "comprimento": 60}', 'available', null, null, now() - interval '48 hours'),
  ('saia-longa-estampada-com-fenda', 'Saia longa estampada com fenda', 'farm', 'saias', 'PP', 'seminova', 15990, 39800,
   'Viscose fluida, fenda lateral e zíper invisível.',
   '{"cintura": 62, "comprimento": 98}', 'available', null, null, now() - interval '60 hours'),
  ('kimono-estampado-de-viscose', 'Kimono estampado de viscose', 'outras', 'casacos', 'U', 'seminova', 8490, null,
   'Comprado em viagem, sem etiqueta de marca. Veste do P ao G.',
   '{"comprimento": 90}', 'available', null, null, now() - interval '72 hours');

insert into product_photos (product_id, storage_path, position)
select p.id, v.path, v.pos
from (values
  ('vestido-midi-estampa-tucanos', 'seed/1.webp', 0),
  ('vestido-midi-estampa-tucanos', 'seed/13.webp', 1),
  ('vestido-midi-estampa-tucanos', 'seed/14.webp', 2),
  ('blusa-cropped-de-linho-off-white', 'seed/2.webp', 0),
  ('saia-midi-plissada-verde-musgo', 'seed/3.webp', 0),
  ('calca-wide-leg-de-alfaiataria', 'seed/4.webp', 0),
  ('short-jeans-cintura-alta', 'seed/5.webp', 0),
  ('macacao-longo-floral-com-amarracao', 'seed/6.webp', 0),
  ('macacao-longo-floral-com-amarracao', 'seed/15.webp', 1),
  ('jaqueta-jeans-oversized', 'seed/7.webp', 0),
  ('bolsa-de-palha-com-alca-de-couro', 'seed/8.webp', 0),
  ('vestido-curto-bordado', 'seed/9.webp', 0),
  ('vestido-curto-bordado', 'seed/16.webp', 1),
  ('blusa-de-trico-listrada', 'seed/10.webp', 0),
  ('saia-longa-estampada-com-fenda', 'seed/11.webp', 0),
  ('kimono-estampado-de-viscose', 'seed/12.webp', 0)
) as v(slug, path, pos)
join products p on p.slug = v.slug;

update settings
   set origin = '{
     "name": "Fran (desenvolvimento)",
     "cpf": "52998224725",
     "phone": "11987654321",
     "email": "dev@example.com",
     "address": {
       "cep": "01310100", "street": "Avenida Paulista", "number": "1000", "complement": "",
       "district": "Bela Vista", "city": "São Paulo", "state": "SP"
     }
   }'::jsonb
 where id = 1;
