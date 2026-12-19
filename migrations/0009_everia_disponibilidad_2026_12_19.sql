insert into everia_lot_status (lot_id, vendido, estado)
values ('11-8', true, 'vendido')
on conflict (lot_id) do update
set vendido = excluded.vendido,
    estado = excluded.estado,
    updated_at = now();

update everia_posts
set title = 'El alumbrado de Tauramena ya recorre el parque',
    tag = 'Agenda',
    body = 'Diciembre prendió el casco de Tauramena. Los arcos de luz, el árbol con la fauna llanera, la fuente del parque y el letrero del municipio arman el paseo de esta temporada.

El video es de @nikolv_76 en TikTok.
https://www.tiktok.com/@nikolv_76

Everia está en la vereda El Jagüito, a minutos de este centro. Quien viene por el alumbrado puede, el mismo día, abrir el plano y caminar el lote. La disponibilidad de esta temporada arranca en $20.000.000.',
    media_url = '/everia/clips/alumbrado-tauramena.mp4',
    media_kind = 'video'
where id = 'novedad-luces';
