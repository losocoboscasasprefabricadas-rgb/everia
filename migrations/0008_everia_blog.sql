alter table everia_lot_status add column if not exists estado text;
alter table everia_lot_status add column if not exists precio integer;

create table if not exists everia_admin_session (
  id text primary key,
  device text not null default '',
  created_at timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  revoked boolean not null default false
);

create table if not exists everia_posts (
  id text primary key,
  category text not null,
  tag text not null default '',
  title text not null,
  body text not null,
  media_url text not null default '',
  media_kind text not null default '',
  created_at timestamptz not null default now(),
  views integer not null default 0,
  likes integer not null default 0,
  shares integer not null default 0
);

insert into everia_posts (id, category, tag, title, body, media_url, media_kind, created_at, views, likes, shares) values
(
  'avance-porteria',
  'avances',
  'Amenidades',
  'La portería ya se lee desde la vía',
  'El acceso de Everia toma forma en la vereda El Jagüito. La portería ordena la entrada del loteo y es el primer punto que ve quien agenda visita. El control queda en el proyecto, no en una calle abierta, y se suma a la red de vías que ya se recorre en el plano.',
  '/everia/amenidades/porteria.jpg',
  'image',
  '2026-11-18 15:00:00+00',
  186,
  24,
  6
),
(
  'avance-vias',
  'avances',
  'Vías',
  'Las vías internas siguen abiertas sobre el loteo',
  'El trazado de las vías de 12 metros se camina hoy en tierra, con el ancho que queda escrito en la parcelación. No es un render: es el corredor por donde el tour baja a la calle. Quien separe un lote puede ubicar la manzana y medir la distancia real hasta la portería.',
  '/everia/clips/predio.mp4',
  'video',
  '2026-11-20 18:30:00+00',
  142,
  17,
  4
),
(
  'avance-zona-social',
  'avances',
  'Entregas',
  'Salón, piscina y zona verde ya tienen sitio en el plano',
  'El 40% del globo queda en cesión de zona verde y equipamiento. Piscina, salón social, senderos y zona de fogata no son un anexo: están dibujados en el mismo plano de los lotes. La casa modelo se anunciará en su pestaña cuando esté lista para visita.',
  '/everia/amenidades/salon.jpg',
  'image',
  '2026-11-22 14:10:00+00',
  98,
  11,
  3
),
(
  'novedad-arca',
  'novedades',
  'Arca de Noé',
  'El Arca de Noé queda a minutos de la portería',
  'Everia está en la vereda El Jagüito, en el mismo corredor del Parque Tierra de Dios, conocido como el Arca de Noé. La visita al terreno y la visita al parque se hacen el mismo día. Sirve como referencia para quien busca qué hacer en Tauramena y todavía no ubica el loteo.',
  '/everia/arca.jpg',
  'image',
  '2026-11-12 12:00:00+00',
  240,
  31,
  9
),
(
  'novedad-piramides',
  'novedades',
  'Pirámides',
  'Pirámides, miradores y el corredor de El Jagüito',
  'Tauramena dejó de explicarse solo por el petróleo. En el piedemonte se recorren las pirámides, los miradores y los parques de la vereda. Everia se ofrece dentro de ese mapa: lote con escritura al porcentaje, junto a un destino que el fin de semana ya recibe visitantes.',
  '/everia/clips/piramides.mp4',
  'video',
  '2026-11-14 16:20:00+00',
  121,
  14,
  5
),
(
  'novedad-luces',
  'novedades',
  'Agenda',
  'El alumbrado de Tauramena ya recorre el parque',
  'Diciembre prendió el casco de Tauramena. Los arcos de luz, el árbol con la fauna llanera, la fuente del parque y el letrero del municipio arman el paseo de esta temporada.

El video es de @nikolv_76 en TikTok.
https://www.tiktok.com/@nikolv_76

Everia está en la vereda El Jagüito, a minutos de este centro. Quien viene por el alumbrado puede, el mismo día, abrir el plano y caminar el lote. La disponibilidad de esta temporada arranca en $20.000.000.',
  '/everia/clips/alumbrado-tauramena.mp4',
  'video',
  '2026-12-08 13:00:00+00',
  76,
  9,
  2
)
on conflict (id) do nothing;
