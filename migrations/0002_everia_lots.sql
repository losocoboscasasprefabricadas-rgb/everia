create table if not exists everia_lot_status (
  lot_id text primary key,
  vendido boolean not null,
  updated_at timestamptz not null default now()
);
