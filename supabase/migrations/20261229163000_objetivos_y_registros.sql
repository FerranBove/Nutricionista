-- Fase 2: objetivos por paciente y registro diario.

-- El servidor va en UTC y la persona puede estar en otra zona horaria. Estas dos
-- fechas son los límites de «hoy» en cualquier lugar del mundo: la web compara
-- con la fecha local exacta y la base de datos impide lo que es imposible.
create function privado.hoy_mas_tarde() returns date
language sql stable security invoker set search_path = ''
as $$ select (now() at time zone 'UTC' + interval '14 hours')::date $$;

create function privado.lunes_mas_temprano() returns date
language sql stable security invoker set search_path = ''
as $$ select date_trunc('week', now() at time zone 'UTC' - interval '12 hours')::date $$;

revoke all on function privado.hoy_mas_tarde(), privado.lunes_mas_temprano()
  from public, anon, authenticated, service_role;
grant execute on function privado.hoy_mas_tarde(), privado.lunes_mas_temprano() to authenticated;

create table public.objetivos (
  id uuid primary key default gen_random_uuid(),
  paciente_id uuid not null references public.pacientes (id) on delete cascade,
  tipo_id text not null references public.tipos_registro (id),
  vigente_desde date not null check (extract(isodow from vigente_desde) = 1),
  activo boolean not null default true,
  sentido text not null check (sentido in ('min', 'max')),
  periodo text not null check (periodo in ('dia', 'semana')),
  metrica text not null check (metrica in ('suma', 'dias')),
  valor integer not null check (valor between 0 and 10000),
  umbral_diario integer check (umbral_diario between 1 and 1440),
  created_at timestamptz not null default now(),
  unique (paciente_id, tipo_id, vigente_desde),
  -- Un mínimo de cero no es un objetivo
  check (sentido = 'max' or valor > 0),
  -- Contar días solo tiene sentido en una semana y con un umbral
  check ((metrica = 'dias') = (umbral_diario is not null)),
  check (metrica = 'suma' or (periodo = 'semana' and valor <= 7))
);

create table public.registros_diarios (
  paciente_id uuid not null references public.pacientes (id) on delete cascade,
  fecha date not null check (fecha >= '2020-01-01'),
  tipo_id text not null references public.tipos_registro (id),
  -- Como mucho, los minutos de un día. Sin fila es «sin apuntar»; 0 es cero.
  valor integer not null check (valor between 0 and 1440),
  created_at timestamptz not null default now(),
  primary key (paciente_id, fecha, tipo_id),
  check (tipo_id <> 'fuerza' or valor <= 1)
);

alter table public.objetivos enable row level security;
alter table public.registros_diarios enable row level security;
revoke all on public.objetivos, public.registros_diarios from public, anon, authenticated;

-- Objetivos: el paciente los lee. El nutricionista crea o quita versiones de esta
-- semana en adelante; las anteriores no se pueden tocar.
grant select, delete on public.objetivos to authenticated;
grant insert (paciente_id, tipo_id, vigente_desde, activo, sentido, periodo, metrica, valor, umbral_diario)
  on public.objetivos to authenticated;
create policy "Leer los míos y los de mis pacientes" on public.objetivos
  for select to authenticated
  using (privado.es_mi_ficha(paciente_id) or privado.es_mi_paciente(paciente_id));
create policy "Crear desde esta semana" on public.objetivos
  for insert to authenticated
  with check (privado.es_mi_paciente(paciente_id) and vigente_desde >= (select privado.lunes_mas_temprano()));
create policy "Quitar desde esta semana" on public.objetivos
  for delete to authenticated
  using (privado.es_mi_paciente(paciente_id) and vigente_desde >= (select privado.lunes_mas_temprano()));

-- Registros: los escribe solo el paciente, nunca en el futuro
grant select, insert, update, delete on public.registros_diarios to authenticated;
create policy "Leer los míos y los de mis pacientes" on public.registros_diarios
  for select to authenticated
  using (privado.es_mi_ficha(paciente_id) or privado.es_mi_paciente(paciente_id));
create policy "Apuntar en los míos" on public.registros_diarios
  for insert to authenticated
  with check (privado.es_mi_ficha(paciente_id) and fecha <= (select privado.hoy_mas_tarde()));
create policy "Cambiar los míos" on public.registros_diarios
  for update to authenticated
  using (privado.es_mi_ficha(paciente_id))
  with check (privado.es_mi_ficha(paciente_id) and fecha <= (select privado.hoy_mas_tarde()));
create policy "Quitar los míos" on public.registros_diarios
  for delete to authenticated using (privado.es_mi_ficha(paciente_id));

-- Guarda una versión completa de los objetivos, sustituyendo la de ese mismo lunes.
create function public.guardar_objetivos(p_paciente_id uuid, p_vigente_desde date, p_objetivos jsonb)
returns void
language plpgsql security invoker set search_path = ''
as $$
begin
  if not privado.es_mi_paciente(p_paciente_id) then
    raise exception 'paciente_no_encontrado';
  end if;
  if p_vigente_desde is null or p_vigente_desde < privado.lunes_mas_temprano() then
    raise exception 'semana_pasada';
  end if;
  -- Una versión a medias dejaría tipos con el objetivo de la anterior
  if p_objetivos is null or jsonb_typeof(p_objetivos) <> 'array' or exists (
    select id from public.tipos_registro
    except
    select o ->> 'tipo_id' from jsonb_array_elements(p_objetivos) as o
  ) then
    raise exception 'faltan_datos';
  end if;

  delete from public.objetivos where paciente_id = p_paciente_id and vigente_desde = p_vigente_desde;
  insert into public.objetivos
      (paciente_id, tipo_id, vigente_desde, activo, sentido, periodo, metrica, valor, umbral_diario)
    select p_paciente_id, o.tipo_id, p_vigente_desde, o.activo, o.sentido, o.periodo, o.metrica, o.valor, o.umbral_diario
    from jsonb_to_recordset(p_objetivos) as o (
      tipo_id text, activo boolean, sentido text, periodo text, metrica text, valor integer, umbral_diario integer
    );
end;
$$;
revoke all on function public.guardar_objetivos(uuid, date, jsonb) from public, anon, authenticated, service_role;
grant execute on function public.guardar_objetivos(uuid, date, jsonb) to authenticated;
