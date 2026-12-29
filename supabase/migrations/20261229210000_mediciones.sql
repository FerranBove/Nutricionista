-- Fase 5: peso y medidas. Los escribe solo el nutricionista; el paciente los lee.
create table public.mediciones (
  id uuid primary key default gen_random_uuid(),
  paciente_id uuid not null references public.pacientes (id) on delete cascade,
  fecha date not null check (fecha >= '2000-01-01'),
  peso_kg numeric(5, 2) check (peso_kg between 1 and 500),
  cintura_max_cm numeric(5, 1) check (cintura_max_cm between 10 and 400),
  cintura_min_cm numeric(5, 1) check (cintura_min_cm between 10 and 400),
  cadera_cm numeric(5, 1) check (cadera_cm between 10 and 400),
  created_at timestamptz not null default now(),
  unique (paciente_id, fecha),
  check (num_nonnulls(peso_kg, cintura_max_cm, cintura_min_cm, cadera_cm) > 0),
  check (cintura_min_cm <= cintura_max_cm)
);

alter table public.mediciones enable row level security;
revoke all on public.mediciones from public, anon, authenticated;
grant select, delete on public.mediciones to authenticated;
grant insert (paciente_id, fecha, peso_kg, cintura_max_cm, cintura_min_cm, cadera_cm),
  update (fecha, peso_kg, cintura_max_cm, cintura_min_cm, cadera_cm)
  on public.mediciones to authenticated;

create policy "Leer las mías y las de mis pacientes" on public.mediciones
  for select to authenticated
  using (privado.es_mi_ficha(paciente_id) or privado.es_mi_paciente(paciente_id));
create policy "Añadir a mis pacientes" on public.mediciones
  for insert to authenticated
  with check (privado.es_mi_paciente(paciente_id) and fecha <= (select privado.hoy_mas_tarde()));
create policy "Corregir las de mis pacientes" on public.mediciones
  for update to authenticated
  using (privado.es_mi_paciente(paciente_id))
  with check (privado.es_mi_paciente(paciente_id) and fecha <= (select privado.hoy_mas_tarde()));
create policy "Borrar las de mis pacientes" on public.mediciones
  for delete to authenticated using (privado.es_mi_paciente(paciente_id));
