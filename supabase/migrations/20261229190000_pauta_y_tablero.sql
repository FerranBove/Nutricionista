-- Fase 4: pauta, tablero semanal de proteínas y comidas.

-- ----------------------------------------------------------------------- Pauta

create table public.pautas (
  id uuid primary key default gen_random_uuid(),
  paciente_id uuid not null references public.pacientes (id) on delete cascade,
  vigente_desde date not null check (extract(isodow from vigente_desde) = 1),
  verdura_min_g integer check (verdura_min_g between 1 and 5000),
  verdura_max_g integer check (verdura_max_g between 1 and 5000),
  aceite_min_g integer check (aceite_min_g between 1 and 1000),
  aceite_max_g integer check (aceite_max_g between 1 and 1000),
  created_at timestamptz not null default now(),
  unique (paciente_id, vigente_desde),
  check (verdura_min_g <= verdura_max_g),
  check (aceite_min_g <= aceite_max_g)
);

create table public.pauta_proteinas (
  pauta_id uuid not null references public.pautas (id) on delete cascade,
  categoria_id text not null references public.categorias_alimento (id)
    check (categoria_id in ('huevo', 'carne_blanca', 'carne_roja', 'pescado_azul', 'pescado_blanco', 'legumbre', 'queso')),
  raciones smallint not null check (raciones between 0 and 14),
  primary key (pauta_id, categoria_id)
);

-- Sin fila es «sin definir»: nunca se copia de la otra comida
create table public.pauta_cantidades (
  id uuid primary key default gen_random_uuid(),
  pauta_id uuid not null references public.pautas (id) on delete cascade,
  momento text not null check (momento in ('comida', 'cena')),
  categoria_id text references public.categorias_alimento (id),
  alimento_id text references public.alimentos (id),
  cantidad numeric(6, 1) not null check (cantidad > 0),
  cantidad_cocido numeric(6, 1) check (cantidad_cocido > 0),
  unidad text not null check (unidad in ('g', 'ml', 'unidad')),
  created_at timestamptz not null default now(),
  check (num_nonnulls(categoria_id, alimento_id) = 1),
  unique nulls not distinct (pauta_id, momento, categoria_id, alimento_id)
);

create table public.pauta_tomas (
  id uuid primary key default gen_random_uuid(),
  pauta_id uuid not null references public.pautas (id) on delete cascade,
  toma text not null check (toma in ('desayuno', 'merienda')),
  grupo_ca text not null check (btrim(grupo_ca) <> ''),
  grupo_es text,
  texto_ca text not null check (btrim(texto_ca) <> ''),
  texto_es text,
  orden smallint not null,
  created_at timestamptz not null default now()
);
create index on public.pauta_tomas (pauta_id);

create table public.pauta_consejos (
  id uuid primary key default gen_random_uuid(),
  pauta_id uuid not null references public.pautas (id) on delete cascade,
  texto_ca text not null check (btrim(texto_ca) <> ''),
  texto_es text,
  orden smallint not null,
  created_at timestamptz not null default now()
);
create index on public.pauta_consejos (pauta_id);

-- --------------------------------------------------------- Tablero y comidas

-- Una fila por semana iniciada. La versión cambia con cada guardado: así, dos
-- dispositivos abiertos a la vez no se pisan el tablero sin darse cuenta.
create table public.tablero_semanas (
  paciente_id uuid not null references public.pacientes (id) on delete cascade,
  semana date not null check (extract(isodow from semana) = 1 and semana >= '2020-01-06'),
  version integer not null default 1,
  created_at timestamptz not null default now(),
  primary key (paciente_id, semana)
);

-- La tarjeta de cada hueco. Si la comida ya se ha registrado, es la que tocaba:
-- hace falta para poder deshacer.
create table public.tablero_huecos (
  paciente_id uuid not null references public.pacientes (id) on delete cascade,
  fecha date not null check (fecha >= '2020-01-06'),
  momento text not null check (momento in ('comida', 'cena')),
  proteina_id text references public.categorias_alimento (id)
    check (proteina_id in ('huevo', 'carne_blanca', 'carne_roja', 'pescado_azul', 'pescado_blanco', 'legumbre', 'queso')),
  -- Propuesta para un hueco que ha quedado libre
  sugerida_id text references public.categorias_alimento (id)
    check (sugerida_id in ('huevo', 'carne_blanca', 'carne_roja', 'pescado_azul', 'pescado_blanco', 'legumbre', 'queso')),
  primary key (paciente_id, fecha, momento)
);

create table public.comidas (
  id uuid primary key default gen_random_uuid(),
  paciente_id uuid not null references public.pacientes (id) on delete cascade,
  fecha date not null check (fecha >= '2020-01-06'),
  momento text not null check (momento in ('comida', 'cena')),
  -- Nulo = comida sin proteína
  proteina_id text references public.categorias_alimento (id)
    check (proteina_id in ('huevo', 'carne_blanca', 'carne_roja', 'pescado_azul', 'pescado_blanco', 'legumbre', 'queso')),
  alimento_proteina_id text references public.alimentos (id),
  cantidad_proteina numeric(6, 1) check (cantidad_proteina > 0),
  unidad_proteina text check (unidad_proteina in ('g', 'ml', 'unidad')),
  alimento_hidrato_id text references public.alimentos (id),
  cantidad_hidrato numeric(6, 1) check (cantidad_hidrato > 0),
  estado_hidrato text check (estado_hidrato in ('crudo', 'cocido')),
  verdura_g integer check (verdura_g between 0 and 5000),
  -- Nulo = sin detalle; no suma nada al contador de verdura
  raciones_verdura smallint check (raciones_verdura between 0 and 20),
  nota text not null default '' check (char_length(nota) <= 2000),
  created_at timestamptz not null default now(),
  unique (paciente_id, fecha, momento),
  check ((cantidad_proteina is null) = (unidad_proteina is null)),
  check ((cantidad_hidrato is null) = (estado_hidrato is null))
);

-- ------------------------------------------------------- Funciones para las RLS

create function privado.puedo_leer_pauta(p_pauta_id uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.pautas p join public.pacientes f on f.id = p.paciente_id
    where p.id = p_pauta_id and (select auth.uid()) in (f.usuario_id, f.nutricionista_id)
  );
$$;

-- Solo el nutricionista, y solo de esta semana en adelante
create function privado.puedo_cambiar_pauta(p_pauta_id uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.pautas p join public.pacientes f on f.id = p.paciente_id
    where p.id = p_pauta_id and f.nutricionista_id = (select auth.uid())
      and p.vigente_desde >= privado.lunes_mas_temprano()
  );
$$;
revoke all on function privado.puedo_leer_pauta(uuid), privado.puedo_cambiar_pauta(uuid)
  from public, anon, authenticated, service_role;
grant execute on function privado.puedo_leer_pauta(uuid), privado.puedo_cambiar_pauta(uuid) to authenticated;

-- ------------------------------------------------------------- RLS y permisos

alter table public.pautas enable row level security;
alter table public.pauta_proteinas enable row level security;
alter table public.pauta_cantidades enable row level security;
alter table public.pauta_tomas enable row level security;
alter table public.pauta_consejos enable row level security;
alter table public.tablero_semanas enable row level security;
alter table public.tablero_huecos enable row level security;
alter table public.comidas enable row level security;
revoke all on
  public.pautas, public.pauta_proteinas, public.pauta_cantidades, public.pauta_tomas, public.pauta_consejos,
  public.tablero_semanas, public.tablero_huecos, public.comidas
from public, anon, authenticated;

grant select, delete on public.pautas to authenticated;
grant insert (paciente_id, vigente_desde, verdura_min_g, verdura_max_g, aceite_min_g, aceite_max_g),
  update (verdura_min_g, verdura_max_g, aceite_min_g, aceite_max_g) on public.pautas to authenticated;
create policy "Leer las mías y las de mis pacientes" on public.pautas
  for select to authenticated
  using (privado.es_mi_ficha(paciente_id) or privado.es_mi_paciente(paciente_id));
create policy "Crear desde esta semana" on public.pautas
  for insert to authenticated
  with check (privado.es_mi_paciente(paciente_id) and vigente_desde >= (select privado.lunes_mas_temprano()));
create policy "Cambiar desde esta semana" on public.pautas
  for update to authenticated
  using (privado.es_mi_paciente(paciente_id) and vigente_desde >= (select privado.lunes_mas_temprano()))
  with check (privado.es_mi_paciente(paciente_id) and vigente_desde >= (select privado.lunes_mas_temprano()));
create policy "Quitar desde esta semana" on public.pautas
  for delete to authenticated
  using (privado.es_mi_paciente(paciente_id) and vigente_desde >= (select privado.lunes_mas_temprano()));

grant select, delete on public.pauta_proteinas, public.pauta_cantidades, public.pauta_tomas, public.pauta_consejos
  to authenticated;
grant insert on public.pauta_proteinas to authenticated;
grant insert (pauta_id, momento, categoria_id, alimento_id, cantidad, cantidad_cocido, unidad)
  on public.pauta_cantidades to authenticated;
grant insert (pauta_id, toma, grupo_ca, grupo_es, texto_ca, texto_es, orden) on public.pauta_tomas to authenticated;
grant insert (pauta_id, texto_ca, texto_es, orden) on public.pauta_consejos to authenticated;

create policy "Leer con la pauta" on public.pauta_proteinas
  for select to authenticated using (privado.puedo_leer_pauta(pauta_id));
create policy "Añadir a la pauta" on public.pauta_proteinas
  for insert to authenticated with check (privado.puedo_cambiar_pauta(pauta_id));
create policy "Quitar de la pauta" on public.pauta_proteinas
  for delete to authenticated using (privado.puedo_cambiar_pauta(pauta_id));
create policy "Leer con la pauta" on public.pauta_cantidades
  for select to authenticated using (privado.puedo_leer_pauta(pauta_id));
create policy "Añadir a la pauta" on public.pauta_cantidades
  for insert to authenticated with check (
    privado.puedo_cambiar_pauta(pauta_id)
    and (alimento_id is null or exists (select 1 from public.alimentos a where a.id = alimento_id))
  );
create policy "Quitar de la pauta" on public.pauta_cantidades
  for delete to authenticated using (privado.puedo_cambiar_pauta(pauta_id));
create policy "Leer con la pauta" on public.pauta_tomas
  for select to authenticated using (privado.puedo_leer_pauta(pauta_id));
create policy "Añadir a la pauta" on public.pauta_tomas
  for insert to authenticated with check (privado.puedo_cambiar_pauta(pauta_id));
create policy "Quitar de la pauta" on public.pauta_tomas
  for delete to authenticated using (privado.puedo_cambiar_pauta(pauta_id));
create policy "Leer con la pauta" on public.pauta_consejos
  for select to authenticated using (privado.puedo_leer_pauta(pauta_id));
create policy "Añadir a la pauta" on public.pauta_consejos
  for insert to authenticated with check (privado.puedo_cambiar_pauta(pauta_id));
create policy "Quitar de la pauta" on public.pauta_consejos
  for delete to authenticated using (privado.puedo_cambiar_pauta(pauta_id));

-- Tablero y comidas: los escribe el paciente, el nutricionista solo los lee
grant select, delete on public.tablero_semanas, public.tablero_huecos, public.comidas to authenticated;
grant insert (paciente_id, semana), update (version) on public.tablero_semanas to authenticated;
grant insert, update (proteina_id, sugerida_id) on public.tablero_huecos to authenticated;
grant insert (paciente_id, fecha, momento, proteina_id, alimento_proteina_id, cantidad_proteina, unidad_proteina,
    alimento_hidrato_id, cantidad_hidrato, estado_hidrato, verdura_g, raciones_verdura, nota),
  update (proteina_id, alimento_proteina_id, cantidad_proteina, unidad_proteina,
    alimento_hidrato_id, cantidad_hidrato, estado_hidrato, verdura_g, raciones_verdura, nota)
  on public.comidas to authenticated;

create policy "Leer los míos y los de mis pacientes" on public.tablero_semanas
  for select to authenticated
  using (privado.es_mi_ficha(paciente_id) or privado.es_mi_paciente(paciente_id));
create policy "Iniciar las mías" on public.tablero_semanas
  for insert to authenticated with check (privado.es_mi_ficha(paciente_id));
create policy "Cambiar las mías" on public.tablero_semanas
  for update to authenticated
  using (privado.es_mi_ficha(paciente_id)) with check (privado.es_mi_ficha(paciente_id));
create policy "Quitar las mías" on public.tablero_semanas
  for delete to authenticated using (privado.es_mi_ficha(paciente_id));

create policy "Leer los míos y los de mis pacientes" on public.tablero_huecos
  for select to authenticated
  using (privado.es_mi_ficha(paciente_id) or privado.es_mi_paciente(paciente_id));
create policy "Colocar en el mío" on public.tablero_huecos
  for insert to authenticated with check (privado.es_mi_ficha(paciente_id));
create policy "Mover en el mío" on public.tablero_huecos
  for update to authenticated
  using (privado.es_mi_ficha(paciente_id)) with check (privado.es_mi_ficha(paciente_id));
create policy "Quitar del mío" on public.tablero_huecos
  for delete to authenticated using (privado.es_mi_ficha(paciente_id));

create policy "Leer las mías y las de mis pacientes" on public.comidas
  for select to authenticated
  using (privado.es_mi_ficha(paciente_id) or privado.es_mi_paciente(paciente_id));
create policy "Registrar las mías" on public.comidas
  for insert to authenticated with check (
    privado.es_mi_ficha(paciente_id) and fecha <= (select privado.hoy_mas_tarde())
    and (alimento_proteina_id is null or exists (select 1 from public.alimentos a where a.id = alimento_proteina_id))
    and (alimento_hidrato_id is null or exists (select 1 from public.alimentos a where a.id = alimento_hidrato_id))
  );
create policy "Corregir las mías" on public.comidas
  for update to authenticated
  using (privado.es_mi_ficha(paciente_id))
  with check (
    privado.es_mi_ficha(paciente_id) and fecha <= (select privado.hoy_mas_tarde())
    and (alimento_proteina_id is null or exists (select 1 from public.alimentos a where a.id = alimento_proteina_id))
    and (alimento_hidrato_id is null or exists (select 1 from public.alimentos a where a.id = alimento_hidrato_id))
  );
create policy "Deshacer las mías" on public.comidas
  for delete to authenticated using (privado.es_mi_ficha(paciente_id));

-- ----------------------------------------------------------- Funciones de la API

-- Guarda una pauta entera, sustituyendo la de ese mismo lunes si ya existe.
create function public.guardar_pauta(p_paciente_id uuid, p_vigente_desde date, p_pauta jsonb) returns uuid
language plpgsql security invoker set search_path = ''
as $$
declare
  v_id uuid;
  v_lista text;
begin
  if not privado.es_mi_paciente(p_paciente_id) then
    raise exception 'paciente_no_encontrado';
  end if;
  if p_vigente_desde is null or p_vigente_desde < privado.lunes_mas_temprano() then
    raise exception 'semana_pasada';
  end if;
  foreach v_lista in array array['proteinas', 'cantidades', 'tomas', 'consejos'] loop
    if jsonb_typeof(p_pauta -> v_lista) is distinct from 'array' then
      raise exception 'faltan_datos';
    end if;
  end loop;
  if (select sum((x ->> 'raciones')::integer) from jsonb_array_elements(p_pauta -> 'proteinas') as x) > 14 then
    raise exception 'demasiadas_raciones';
  end if;

  insert into public.pautas (paciente_id, vigente_desde, verdura_min_g, verdura_max_g, aceite_min_g, aceite_max_g)
    values (p_paciente_id, p_vigente_desde,
      (p_pauta ->> 'verdura_min_g')::integer, (p_pauta ->> 'verdura_max_g')::integer,
      (p_pauta ->> 'aceite_min_g')::integer, (p_pauta ->> 'aceite_max_g')::integer)
    on conflict (paciente_id, vigente_desde) do update set
      verdura_min_g = excluded.verdura_min_g, verdura_max_g = excluded.verdura_max_g,
      aceite_min_g = excluded.aceite_min_g, aceite_max_g = excluded.aceite_max_g
    returning id into v_id;

  delete from public.pauta_proteinas where pauta_id = v_id;
  delete from public.pauta_cantidades where pauta_id = v_id;
  delete from public.pauta_tomas where pauta_id = v_id;
  delete from public.pauta_consejos where pauta_id = v_id;

  insert into public.pauta_proteinas (pauta_id, categoria_id, raciones)
    select v_id, x.categoria_id, x.raciones
    from jsonb_to_recordset(p_pauta -> 'proteinas') as x (categoria_id text, raciones smallint);
  insert into public.pauta_cantidades (pauta_id, momento, categoria_id, alimento_id, cantidad, cantidad_cocido, unidad)
    select v_id, x.momento, x.categoria_id, x.alimento_id, x.cantidad, x.cantidad_cocido, x.unidad
    from jsonb_to_recordset(p_pauta -> 'cantidades') as x (
      momento text, categoria_id text, alimento_id text, cantidad numeric, cantidad_cocido numeric, unidad text);
  insert into public.pauta_tomas (pauta_id, toma, grupo_ca, grupo_es, texto_ca, texto_es, orden)
    select v_id, x ->> 'toma', x ->> 'grupo_ca', nullif(btrim(x ->> 'grupo_es'), ''),
      x ->> 'texto_ca', nullif(btrim(x ->> 'texto_es'), ''), n
    from jsonb_array_elements(p_pauta -> 'tomas') with ordinality as t (x, n);
  insert into public.pauta_consejos (pauta_id, texto_ca, texto_es, orden)
    select v_id, x ->> 'texto_ca', nullif(btrim(x ->> 'texto_es'), ''), n
    from jsonb_array_elements(p_pauta -> 'consejos') with ordinality as t (x, n);
  return v_id;
end;
$$;

-- Guarda los 14 huecos de una semana del paciente que ha iniciado sesión y, si se
-- indica, registra o deshace una comida, todo a la vez. La recolocación viene
-- calculada de la web (src/dominio/tablero.js).
-- p_version: la que tenía la web, 0 si la semana no estaba iniciada.
-- p_comida: nulo, { fecha, momento, borrar: true } o la comida entera.
create function public.guardar_tablero(p_semana date, p_version integer, p_huecos jsonb, p_comida jsonb)
returns integer
language plpgsql security invoker set search_path = ''
as $$
declare
  v_paciente uuid;
  v_version integer;
begin
  select id into v_paciente from public.pacientes where usuario_id = (select auth.uid());
  if v_paciente is null then
    raise exception 'paciente_no_encontrado';
  end if;

  -- Los 14 huecos de esa semana, ni uno más ni uno menos
  if p_semana is null or p_version is null or jsonb_typeof(p_huecos) is distinct from 'array'
    or jsonb_array_length(p_huecos) <> 14
    or (select count(distinct (x ->> 'fecha', x ->> 'momento')) from jsonb_array_elements(p_huecos) as x
        where (x ->> 'fecha')::date between p_semana and p_semana + 6 and x ->> 'momento' in ('comida', 'cena')) <> 14
    or (p_comida is not null and jsonb_typeof(p_comida) <> 'null'
        and ((p_comida ->> 'fecha')::date between p_semana and p_semana + 6) is not true) then
    raise exception 'tablero_no_valido';
  end if;

  if p_version = 0 then
    insert into public.tablero_semanas (paciente_id, semana) values (v_paciente, p_semana)
      on conflict do nothing returning version into v_version;
  else
    update public.tablero_semanas set version = version + 1
      where paciente_id = v_paciente and semana = p_semana and version = p_version
      returning version into v_version;
  end if;
  if v_version is null then
    raise exception 'tablero_cambiado';
  end if;

  insert into public.tablero_huecos (paciente_id, fecha, momento, proteina_id, sugerida_id)
    select v_paciente, x.fecha, x.momento, x.proteina_id, x.sugerida_id
    from jsonb_to_recordset(p_huecos) as x (fecha date, momento text, proteina_id text, sugerida_id text)
    on conflict (paciente_id, fecha, momento)
      do update set proteina_id = excluded.proteina_id, sugerida_id = excluded.sugerida_id;

  if p_comida is null or jsonb_typeof(p_comida) = 'null' then
    return v_version;
  end if;
  if (p_comida ->> 'borrar')::boolean then
    delete from public.comidas
      where paciente_id = v_paciente and fecha = (p_comida ->> 'fecha')::date and momento = p_comida ->> 'momento';
    return v_version;
  end if;
  insert into public.comidas (paciente_id, fecha, momento, proteina_id, alimento_proteina_id, cantidad_proteina,
      unidad_proteina, alimento_hidrato_id, cantidad_hidrato, estado_hidrato, verdura_g, raciones_verdura, nota)
    select v_paciente, c.fecha, c.momento, c.proteina_id, c.alimento_proteina_id, c.cantidad_proteina,
      c.unidad_proteina, c.alimento_hidrato_id, c.cantidad_hidrato, c.estado_hidrato, c.verdura_g,
      c.raciones_verdura, coalesce(c.nota, '')
    from jsonb_to_record(p_comida) as c (
      fecha date, momento text, proteina_id text, alimento_proteina_id text, cantidad_proteina numeric,
      unidad_proteina text, alimento_hidrato_id text, cantidad_hidrato numeric, estado_hidrato text,
      verdura_g integer, raciones_verdura smallint, nota text)
    on conflict (paciente_id, fecha, momento) do update set
      proteina_id = excluded.proteina_id, alimento_proteina_id = excluded.alimento_proteina_id,
      cantidad_proteina = excluded.cantidad_proteina, unidad_proteina = excluded.unidad_proteina,
      alimento_hidrato_id = excluded.alimento_hidrato_id, cantidad_hidrato = excluded.cantidad_hidrato,
      estado_hidrato = excluded.estado_hidrato, verdura_g = excluded.verdura_g,
      raciones_verdura = excluded.raciones_verdura, nota = excluded.nota;
  return v_version;
end;
$$;

revoke all on function
  public.guardar_pauta(uuid, date, jsonb), public.guardar_tablero(date, integer, jsonb, jsonb)
from public, anon, authenticated, service_role;
grant execute on function
  public.guardar_pauta(uuid, date, jsonb), public.guardar_tablero(date, integer, jsonb, jsonb)
to authenticated;
