-- Salas en curso y documentos de estadísticas. Sin políticas: sólo entra la función del servidor.
create table public.salas (
  codigo text primary key check (codigo ~ '^[A-Z2-9]{6}$'),
  version integer not null default 1,
  doc jsonb not null,
  actualizada timestamptz not null default now()
);
create index salas_actualizada on public.salas (actualizada);
create table public.docs (clave text collate "C" primary key, dato jsonb not null);
alter table public.salas enable row level security;
alter table public.docs enable row level security;
revoke all on public.salas, public.docs from anon, authenticated;
grant all on public.salas, public.docs to service_role;
