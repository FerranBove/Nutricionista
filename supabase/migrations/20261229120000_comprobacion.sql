-- Tabla minima para comprobar que la web llega a la base de datos.
-- Se puede ejecutar mas de una vez sin error.
create table if not exists public.comprobacion (
  id integer primary key,
  mensaje text not null
);

alter table public.comprobacion enable row level security;

revoke all on public.comprobacion from anon, authenticated;
grant select on public.comprobacion to anon, authenticated;

drop policy if exists "Lectura publica" on public.comprobacion;
create policy "Lectura publica" on public.comprobacion
  for select to anon, authenticated using (true);

insert into public.comprobacion (id, mensaje)
values (1, 'Conectado con Supabase')
on conflict (id) do nothing;
