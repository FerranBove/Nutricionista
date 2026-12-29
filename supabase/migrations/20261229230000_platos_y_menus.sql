-- Fase 6: alimentos propios, platos, menús y plato de cada comida.

-- ------------------------------------------------------------ Alimentos propios

-- Sin sesión (migraciones) sale nulo: común. Desde la API, siempre propio.
alter table public.alimentos alter column nutricionista_id set default auth.uid();

grant insert (categoria_id, nombre_ca, nombre_es), update (categoria_id, nombre_ca, nombre_es), delete
  on public.alimentos to authenticated;
create policy "Añadir los propios" on public.alimentos
  for insert to authenticated
  with check (nutricionista_id = (select auth.uid()) and (select privado.es_nutricionista()));
create policy "Cambiar los propios" on public.alimentos
  for update to authenticated
  using (nutricionista_id = (select auth.uid())) with check (nutricionista_id = (select auth.uid()));
create policy "Borrar los propios" on public.alimentos
  for delete to authenticated using (nutricionista_id = (select auth.uid()));

grant insert, delete on public.alimento_alergenos to authenticated;
create policy "Añadir a los propios" on public.alimento_alergenos
  for insert to authenticated with check (
    exists (select 1 from public.alimentos a where a.id = alimento_id and a.nutricionista_id = (select auth.uid()))
  );
create policy "Quitar de los propios" on public.alimento_alergenos
  for delete to authenticated using (
    exists (select 1 from public.alimentos a where a.id = alimento_id and a.nutricionista_id = (select auth.uid()))
  );

-- ---------------------------------------------------------------------- Tablas

create table public.platos (
  id uuid primary key default gen_random_uuid(),
  nutricionista_id uuid not null default auth.uid() references public.perfiles (id),
  nombre_ca text not null check (btrim(nombre_ca) <> ''),
  nombre_es text,
  preparacion_ca text,
  preparacion_es text,
  -- Nulo = plato sin proteína
  proteina_id text references public.categorias_alimento (id)
    check (proteina_id in ('huevo', 'carne_blanca', 'carne_roja', 'pescado_azul', 'pescado_blanco', 'legumbre', 'queso')),
  apto_comida boolean not null,
  apto_cena boolean not null,
  apto_taper boolean not null,
  -- Falso: puede llevar algo que no está en la lista, así que no sirve si hay alergias
  ingredientes_completos boolean not null,
  archivado boolean not null default false,
  created_at timestamptz not null default now(),
  check (apto_comida or apto_cena)
);
create index on public.platos (nutricionista_id);

create table public.plato_alimentos (
  plato_id uuid not null references public.platos (id) on delete cascade,
  alimento_id text not null references public.alimentos (id),
  papel text not null check (papel in ('proteina', 'hidrato', 'verdura', 'otro')),
  opcional boolean not null default false,
  primary key (plato_id, alimento_id)
);
create index on public.plato_alimentos (alimento_id);

create table public.menus (
  id uuid primary key default gen_random_uuid(),
  paciente_id uuid not null references public.pacientes (id) on delete cascade,
  -- La pauta con la que se preparó
  pauta_id uuid references public.pautas (id) on delete set null,
  nombre text not null default '',
  estado text not null default 'borrador' check (estado in ('borrador', 'publicado', 'archivado')),
  vigente_desde date not null check (extract(isodow from vigente_desde) = 1),
  publicado_at timestamptz,
  created_at timestamptz not null default now(),
  check (estado = 'borrador' or publicado_at is not null)
);
create index on public.menus (paciente_id);
create index on public.menus (pauta_id);
-- En cada semana vale el último publicado que ya ha empezado
create unique index menus_uno_por_lunes on public.menus (paciente_id, vigente_desde) where estado = 'publicado';

create table public.menu_huecos (
  menu_id uuid not null references public.menus (id) on delete cascade,
  dia smallint not null check (dia between 1 and 7),
  momento text not null check (momento in ('comida', 'cena')),
  proteina_id text references public.categorias_alimento (id)
    check (proteina_id in ('huevo', 'carne_blanca', 'carne_roja', 'pescado_azul', 'pescado_blanco', 'legumbre', 'queso')),
  -- Un plato en uso no se puede borrar, solo archivar
  plato_id uuid references public.platos (id),
  bloqueado boolean not null default false,
  primary key (menu_id, dia, momento)
);
create index on public.menu_huecos (plato_id);

alter table public.comidas add column plato_id uuid references public.platos (id) on delete set null;
create index on public.comidas (plato_id);

-- ------------------------------------------------------- Funciones para las RLS

create function privado.puedo_leer_menu(p_menu_id uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.menus m join public.pacientes f on f.id = m.paciente_id
    where m.id = p_menu_id and (
      f.nutricionista_id = (select auth.uid())
      or (f.usuario_id = (select auth.uid()) and m.estado in ('publicado', 'archivado'))
    )
  );
$$;

-- Solo los borradores se cambian: lo publicado queda como estaba
create function privado.puedo_cambiar_menu(p_menu_id uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.menus m join public.pacientes f on f.id = m.paciente_id
    where m.id = p_menu_id and m.estado = 'borrador' and f.nutricionista_id = (select auth.uid())
  );
$$;

-- El paciente ve los platos de sus menús publicados o archivados
create function privado.plato_en_mis_menus(p_plato_id uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.menu_huecos h
      join public.menus m on m.id = h.menu_id
      join public.pacientes f on f.id = m.paciente_id
    where h.plato_id = p_plato_id and f.usuario_id = (select auth.uid())
      and m.estado in ('publicado', 'archivado')
  );
$$;

create function privado.es_mi_plato(p_plato_id uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.platos where id = p_plato_id and nutricionista_id = (select auth.uid()));
$$;

-- Última barrera de las alergias: se comprueba al publicar, venga de donde venga
create function privado.validar_publicacion() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_con_alergias boolean;
begin
  -- Lo publicado solo se puede archivar, y nada vuelve atrás.
  -- pauta_id sí puede cambiar: queda a nulo si se borra esa pauta.
  if tg_op = 'INSERT' then
    if new.estado <> 'borrador' then
      raise exception 'menu_no_borrador';
    end if;
    return new;
  end if;
  if old.estado <> 'borrador' and (
    (new.estado <> old.estado and not (old.estado = 'publicado' and new.estado = 'archivado'))
    or (new.paciente_id, new.nombre, new.vigente_desde, new.publicado_at)
      is distinct from (old.paciente_id, old.nombre, old.vigente_desde, old.publicado_at)
  ) then
    raise exception 'menu_no_borrador';
  end if;
  if old.estado = 'borrador' and new.estado = 'archivado' then
    raise exception 'menu_no_borrador';
  end if;
  if new.estado = old.estado or new.estado <> 'publicado' then
    return new;
  end if;
  if (select count(*) from public.menu_huecos where menu_id = new.id) <> 14 then
    raise exception 'menu_incompleto';
  end if;
  if exists (
    select 1 from public.menu_huecos h
      join public.plato_alimentos i on i.plato_id = h.plato_id
    where h.menu_id = new.id and (
      exists (select 1 from public.paciente_alimentos p
        where p.paciente_id = new.paciente_id and p.motivo = 'alergia' and p.alimento_id = i.alimento_id)
      or exists (select 1 from public.paciente_alergenos p
        join public.alimento_alergenos a on a.alergeno_id = p.alergeno_id
        where p.paciente_id = new.paciente_id and a.alimento_id = i.alimento_id)
    )
  ) then
    raise exception 'menu_con_alergenos';
  end if;

  select btrim(f.otras_alergias) <> ''
      or exists (select 1 from public.paciente_alergenos p where p.paciente_id = f.id)
      or exists (select 1 from public.paciente_alimentos p where p.paciente_id = f.id and p.motivo = 'alergia')
    into v_con_alergias from public.pacientes f where f.id = new.paciente_id;
  if v_con_alergias and exists (
    select 1 from public.menu_huecos h join public.platos p on p.id = h.plato_id
    where h.menu_id = new.id
      and (not p.ingredientes_completos or not exists (select 1 from public.plato_alimentos i where i.plato_id = p.id))
  ) then
    raise exception 'plato_incompleto';
  end if;
  return new;
end;
$$;
create trigger validar_publicacion before insert or update on public.menus
  for each row execute function privado.validar_publicacion();

revoke all on function
  privado.puedo_leer_menu(uuid), privado.puedo_cambiar_menu(uuid), privado.plato_en_mis_menus(uuid),
  privado.es_mi_plato(uuid), privado.validar_publicacion()
from public, anon, authenticated, service_role;
grant execute on function
  privado.puedo_leer_menu(uuid), privado.puedo_cambiar_menu(uuid), privado.plato_en_mis_menus(uuid),
  privado.es_mi_plato(uuid)
to authenticated;

-- ------------------------------------------------------------- RLS y permisos

alter table public.platos enable row level security;
alter table public.plato_alimentos enable row level security;
alter table public.menus enable row level security;
alter table public.menu_huecos enable row level security;
revoke all on public.platos, public.plato_alimentos, public.menus, public.menu_huecos
from public, anon, authenticated;

grant select, delete on public.platos to authenticated;
grant insert (nombre_ca, nombre_es, preparacion_ca, preparacion_es, proteina_id, apto_comida, apto_cena,
    apto_taper, ingredientes_completos),
  update (nombre_ca, nombre_es, preparacion_ca, preparacion_es, proteina_id, apto_comida, apto_cena,
    apto_taper, ingredientes_completos, archivado)
  on public.platos to authenticated;
create policy "Leer los míos y los de mis menús" on public.platos
  for select to authenticated
  using (nutricionista_id = (select auth.uid()) or privado.plato_en_mis_menus(id));
create policy "Crear los propios" on public.platos
  for insert to authenticated
  with check (nutricionista_id = (select auth.uid()) and (select privado.es_nutricionista()));
create policy "Cambiar los propios" on public.platos
  for update to authenticated
  using (nutricionista_id = (select auth.uid())) with check (nutricionista_id = (select auth.uid()));
create policy "Borrar los propios" on public.platos
  for delete to authenticated using (nutricionista_id = (select auth.uid()));

grant select, insert, delete on public.plato_alimentos to authenticated;
create policy "Leer con el plato" on public.plato_alimentos
  for select to authenticated
  using (privado.es_mi_plato(plato_id) or privado.plato_en_mis_menus(plato_id));
create policy "Añadir a los propios" on public.plato_alimentos
  for insert to authenticated with check (
    privado.es_mi_plato(plato_id) and exists (select 1 from public.alimentos a where a.id = alimento_id)
  );
create policy "Quitar de los propios" on public.plato_alimentos
  for delete to authenticated using (privado.es_mi_plato(plato_id));

grant select, delete on public.menus to authenticated;
grant insert (paciente_id, pauta_id, nombre, vigente_desde),
  update (pauta_id, nombre, vigente_desde, estado, publicado_at) on public.menus to authenticated;
create policy "El nutricionista todos, el paciente sin borradores" on public.menus
  for select to authenticated using (
    privado.es_mi_paciente(paciente_id)
    or (privado.es_mi_ficha(paciente_id) and estado in ('publicado', 'archivado'))
  );
create policy "Crear borradores para mis pacientes" on public.menus
  for insert to authenticated with check (
    privado.es_mi_paciente(paciente_id) and estado = 'borrador'
    and (pauta_id is null or exists (select 1 from public.pautas p where p.id = pauta_id and p.paciente_id = menus.paciente_id))
  );
create policy "Cambiar los de mis pacientes" on public.menus
  for update to authenticated
  using (privado.es_mi_paciente(paciente_id))
  with check (
    privado.es_mi_paciente(paciente_id)
    and (pauta_id is null or exists (select 1 from public.pautas p where p.id = pauta_id and p.paciente_id = menus.paciente_id))
  );
-- Lo publicado se archiva: el paciente puede haberlo usado
create policy "Borrar borradores" on public.menus
  for delete to authenticated using (privado.es_mi_paciente(paciente_id) and estado = 'borrador');

grant select, delete on public.menu_huecos to authenticated;
grant insert (menu_id, dia, momento, proteina_id, plato_id, bloqueado) on public.menu_huecos to authenticated;
create policy "Leer con el menú" on public.menu_huecos
  for select to authenticated using (privado.puedo_leer_menu(menu_id));
create policy "Añadir a un borrador" on public.menu_huecos
  for insert to authenticated with check (
    privado.puedo_cambiar_menu(menu_id) and (plato_id is null or privado.es_mi_plato(plato_id))
  );
create policy "Quitar de un borrador" on public.menu_huecos
  for delete to authenticated using (privado.puedo_cambiar_menu(menu_id));

-- El plato de una comida debe ser uno que el paciente vea
grant insert (plato_id), update (plato_id) on public.comidas to authenticated;
alter policy "Registrar las mías" on public.comidas with check (
  privado.es_mi_ficha(paciente_id) and fecha <= (select privado.hoy_mas_tarde())
  and (alimento_proteina_id is null or exists (select 1 from public.alimentos a where a.id = alimento_proteina_id))
  and (alimento_hidrato_id is null or exists (select 1 from public.alimentos a where a.id = alimento_hidrato_id))
  and (plato_id is null or privado.plato_en_mis_menus(plato_id))
);
alter policy "Corregir las mías" on public.comidas with check (
  privado.es_mi_ficha(paciente_id) and fecha <= (select privado.hoy_mas_tarde())
  and (alimento_proteina_id is null or exists (select 1 from public.alimentos a where a.id = alimento_proteina_id))
  and (alimento_hidrato_id is null or exists (select 1 from public.alimentos a where a.id = alimento_hidrato_id))
  and (plato_id is null or privado.plato_en_mis_menus(plato_id))
);

-- ----------------------------------------------------------- Funciones de la API

-- Crea (p_id nulo) o cambia un alimento propio con sus alérgenos
create function public.guardar_alimento(
  p_id text, p_categoria_id text, p_nombre_ca text, p_nombre_es text, p_alergenos text[]
) returns text
language plpgsql security invoker set search_path = ''
as $$
declare
  v_id text;
begin
  if p_alergenos is null or array_position(p_alergenos, null) is not null then
    raise exception 'faltan_datos';
  end if;
  if p_id is null then
    insert into public.alimentos (categoria_id, nombre_ca, nombre_es)
      values (p_categoria_id, btrim(p_nombre_ca), nullif(btrim(p_nombre_es), '')) returning id into v_id;
  else
    update public.alimentos set categoria_id = p_categoria_id, nombre_ca = btrim(p_nombre_ca),
        nombre_es = nullif(btrim(p_nombre_es), '')
      where id = p_id and nutricionista_id = (select auth.uid()) returning id into v_id;
    if v_id is null then
      raise exception 'sin_cambios';
    end if;
  end if;
  delete from public.alimento_alergenos where alimento_id = v_id;
  insert into public.alimento_alergenos (alimento_id, alergeno_id) select distinct v_id, a from unnest(p_alergenos) as a;
  return v_id;
end;
$$;

-- Crea (p_id nulo) o cambia un plato entero.
-- p_plato: { nombre_ca, …, ingredientes_completos, alimentos: [{ alimento_id, papel, opcional }] }
create function public.guardar_plato(p_id uuid, p_plato jsonb) returns uuid
language plpgsql security invoker set search_path = ''
as $$
declare
  v_id uuid;
  p record;
begin
  if jsonb_typeof(p_plato -> 'alimentos') is distinct from 'array' then
    raise exception 'faltan_datos';
  end if;
  select btrim(x.nombre_ca) as nombre_ca, nullif(btrim(x.nombre_es), '') as nombre_es,
      nullif(btrim(x.preparacion_ca), '') as preparacion_ca, nullif(btrim(x.preparacion_es), '') as preparacion_es,
      x.proteina_id, x.apto_comida, x.apto_cena, x.apto_taper, x.ingredientes_completos
    into p
    from jsonb_to_record(p_plato) as x (nombre_ca text, nombre_es text, preparacion_ca text, preparacion_es text,
      proteina_id text, apto_comida boolean, apto_cena boolean, apto_taper boolean, ingredientes_completos boolean);
  -- Un plato sin ingredientes no puede decir que están todos
  if p.ingredientes_completos and jsonb_array_length(p_plato -> 'alimentos') = 0 then
    raise exception 'faltan_ingredientes';
  end if;
  if p_id is null then
    insert into public.platos (nombre_ca, nombre_es, preparacion_ca, preparacion_es, proteina_id, apto_comida,
        apto_cena, apto_taper, ingredientes_completos)
      values (p.nombre_ca, p.nombre_es, p.preparacion_ca, p.preparacion_es, p.proteina_id, p.apto_comida,
        p.apto_cena, p.apto_taper, p.ingredientes_completos)
      returning id into v_id;
  else
    update public.platos set nombre_ca = p.nombre_ca, nombre_es = p.nombre_es, preparacion_ca = p.preparacion_ca,
        preparacion_es = p.preparacion_es, proteina_id = p.proteina_id, apto_comida = p.apto_comida,
        apto_cena = p.apto_cena, apto_taper = p.apto_taper, ingredientes_completos = p.ingredientes_completos
      where id = p_id and nutricionista_id = (select auth.uid()) returning id into v_id;
    if v_id is null then
      raise exception 'sin_cambios';
    end if;
  end if;
  delete from public.plato_alimentos where plato_id = v_id;
  insert into public.plato_alimentos (plato_id, alimento_id, papel, opcional)
    select v_id, x.alimento_id, x.papel, coalesce(x.opcional, false)
    from jsonb_to_recordset(p_plato -> 'alimentos') as x (alimento_id text, papel text, opcional boolean);
  return v_id;
end;
$$;

-- Crea (p_id nulo) o sustituye un borrador entero.
-- p_huecos: 14 de { dia, momento, proteina_id, plato_id, bloqueado }
create function public.guardar_menu(
  p_id uuid, p_paciente_id uuid, p_pauta_id uuid, p_nombre text, p_vigente_desde date, p_huecos jsonb
) returns uuid
language plpgsql security invoker set search_path = ''
as $$
declare
  v_id uuid;
begin
  if not privado.es_mi_paciente(p_paciente_id) then
    raise exception 'paciente_no_encontrado';
  end if;
  if jsonb_typeof(p_huecos) is distinct from 'array' or jsonb_array_length(p_huecos) <> 14 then
    raise exception 'faltan_datos';
  end if;
  if p_id is null then
    insert into public.menus (paciente_id, pauta_id, nombre, vigente_desde)
      values (p_paciente_id, p_pauta_id, btrim(p_nombre), p_vigente_desde) returning id into v_id;
  else
    update public.menus set pauta_id = p_pauta_id, nombre = btrim(p_nombre), vigente_desde = p_vigente_desde
      where id = p_id and paciente_id = p_paciente_id and estado = 'borrador' returning id into v_id;
    if v_id is null then
      raise exception 'menu_no_borrador';
    end if;
  end if;
  delete from public.menu_huecos where menu_id = v_id;
  insert into public.menu_huecos (menu_id, dia, momento, proteina_id, plato_id, bloqueado)
    select v_id, x.dia, x.momento, x.proteina_id, x.plato_id, coalesce(x.bloqueado, false)
    from jsonb_to_recordset(p_huecos) as x (dia smallint, momento text, proteina_id text, plato_id uuid, bloqueado boolean);
  return v_id;
end;
$$;

-- Publica un borrador. Si ese lunes ya tenía otro publicado, queda archivado.
create function public.publicar_menu(p_id uuid, p_alergias_revisadas boolean) returns void
language plpgsql security invoker set search_path = ''
as $$
declare
  v_menu record;
begin
  if p_alergias_revisadas is not true then
    raise exception 'falta_revision';
  end if;
  select id, paciente_id, vigente_desde, estado into v_menu from public.menus where id = p_id for update;
  if v_menu.id is null or not privado.es_mi_paciente(v_menu.paciente_id) then
    raise exception 'sin_cambios';
  end if;
  if v_menu.estado <> 'borrador' then
    raise exception 'menu_no_borrador';
  end if;
  if v_menu.vigente_desde < privado.lunes_mas_temprano() then
    raise exception 'semana_pasada';
  end if;
  update public.menus set estado = 'archivado'
    where paciente_id = v_menu.paciente_id and vigente_desde = v_menu.vigente_desde and estado = 'publicado';
  update public.menus set estado = 'publicado', publicado_at = now() where id = p_id;
end;
$$;

-- La misma función de la fase 4, con el plato de la comida
create or replace function public.guardar_tablero(p_semana date, p_version integer, p_huecos jsonb, p_comida jsonb)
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
      unidad_proteina, alimento_hidrato_id, cantidad_hidrato, estado_hidrato, verdura_g, raciones_verdura, nota,
      plato_id)
    select v_paciente, c.fecha, c.momento, c.proteina_id, c.alimento_proteina_id, c.cantidad_proteina,
      c.unidad_proteina, c.alimento_hidrato_id, c.cantidad_hidrato, c.estado_hidrato, c.verdura_g,
      c.raciones_verdura, coalesce(c.nota, ''), c.plato_id
    from jsonb_to_record(p_comida) as c (
      fecha date, momento text, proteina_id text, alimento_proteina_id text, cantidad_proteina numeric,
      unidad_proteina text, alimento_hidrato_id text, cantidad_hidrato numeric, estado_hidrato text,
      verdura_g integer, raciones_verdura smallint, nota text, plato_id uuid)
    on conflict (paciente_id, fecha, momento) do update set
      proteina_id = excluded.proteina_id, alimento_proteina_id = excluded.alimento_proteina_id,
      cantidad_proteina = excluded.cantidad_proteina, unidad_proteina = excluded.unidad_proteina,
      alimento_hidrato_id = excluded.alimento_hidrato_id, cantidad_hidrato = excluded.cantidad_hidrato,
      estado_hidrato = excluded.estado_hidrato, verdura_g = excluded.verdura_g,
      raciones_verdura = excluded.raciones_verdura, nota = excluded.nota,
      plato_id = excluded.plato_id;
  return v_version;
end;
$$;

revoke all on function
  public.guardar_alimento(text, text, text, text, text[]), public.guardar_plato(uuid, jsonb),
  public.guardar_menu(uuid, uuid, uuid, text, date, jsonb), public.publicar_menu(uuid, boolean)
from public, anon, authenticated, service_role;
grant execute on function
  public.guardar_alimento(text, text, text, text, text[]), public.guardar_plato(uuid, jsonb),
  public.guardar_menu(uuid, uuid, uuid, text, date, jsonb), public.publicar_menu(uuid, boolean)
to authenticated;
