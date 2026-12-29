-- Fase 7: notas del paciente para la consulta.
create table public.notas_consulta (
  id uuid primary key default gen_random_uuid(),
  paciente_id uuid not null references public.pacientes (id) on delete cascade,
  texto text not null check (texto ~ '\S' and char_length(texto) <= 1000),
  tratada boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.notas_consulta (paciente_id);
alter table public.notas_consulta enable row level security;
revoke all on public.notas_consulta from public, anon, authenticated;

-- El paciente añade y borra; el nutricionista solo marca. El texto no lo cambia nadie.
grant select, delete on public.notas_consulta to authenticated;
grant insert (paciente_id, texto), update (tratada) on public.notas_consulta to authenticated;
create policy "Leer las mías y las de mis pacientes" on public.notas_consulta
  for select to authenticated
  using (privado.es_mi_ficha(paciente_id) or privado.es_mi_paciente(paciente_id));
create policy "Escribir las mías" on public.notas_consulta
  for insert to authenticated with check (privado.es_mi_ficha(paciente_id));
create policy "Marcar las de mis pacientes" on public.notas_consulta
  for update to authenticated
  using (privado.es_mi_paciente(paciente_id)) with check (privado.es_mi_paciente(paciente_id));
create policy "Borrar las mías" on public.notas_consulta
  for delete to authenticated using (privado.es_mi_ficha(paciente_id));
