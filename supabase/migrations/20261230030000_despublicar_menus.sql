-- Un menú está publicado o sin publicar ('borrador'). Se puede despublicar, volver a publicar
-- y eliminar en cualquier momento. Ya no se archiva.
-- No se toca ningún dato: los que quedaran como 'archivado' valen como sin publicar. El estado se
-- admite todavía porque la web anterior lo usa.

-- El paciente solo ve lo publicado
create or replace function privado.puedo_leer_menu(p_menu_id uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.menus m join public.pacientes f on f.id = m.paciente_id
    where m.id = p_menu_id and (
      f.nutricionista_id = (select auth.uid())
      or (f.usuario_id = (select auth.uid()) and m.estado = 'publicado')
    )
  );
$$;
alter policy "El nutricionista todos, el paciente sin borradores" on public.menus using (
  privado.es_mi_paciente(paciente_id)
  or (privado.es_mi_ficha(paciente_id) and estado = 'publicado')
);

-- Y los platos de lo publicado, además de los que ya apuntó
create or replace function privado.plato_en_mis_menus(p_plato_id uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.menu_huecos h
      join public.menus m on m.id = h.menu_id
      join public.pacientes f on f.id = m.paciente_id
    where h.plato_id = p_plato_id and f.usuario_id = (select auth.uid())
      and m.estado = 'publicado'
  ) or exists (
    select 1 from public.comidas c join public.pacientes f on f.id = c.paciente_id
    where c.plato_id = p_plato_id and f.usuario_id = (select auth.uid())
  );
$$;

-- Los huecos se cambian si no está publicado, o durante una corrección
create or replace function privado.puedo_cambiar_menu(p_menu_id uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.menus m join public.pacientes f on f.id = m.paciente_id
    where m.id = p_menu_id and f.nutricionista_id = (select auth.uid())
      and (m.estado <> 'publicado'
        or (m.estado = 'publicado' and current_setting('privado.corrigiendo', true) = m.id::text))
  );
$$;

-- Las comidas que el paciente apuntó no dependen del menú: se quedan
drop policy "Borrar borradores" on public.menus;
create policy "Borrar los de mis pacientes" on public.menus
  for delete to authenticated using (privado.es_mi_paciente(paciente_id));

-- Las mismas comprobaciones de alergias; cambia qué pasos se permiten entre estados
create or replace function privado.validar_publicacion() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_con_alergias boolean;
  v_corrige boolean;
begin
  -- pauta_id puede cambiar siempre: queda a nulo si se borra esa pauta.
  if tg_op = 'INSERT' then
    if new.estado <> 'borrador' then
      raise exception 'menu_no_borrador';
    end if;
    return new;
  end if;
  v_corrige := old.estado = 'publicado' and new.estado = 'publicado'
    and coalesce(current_setting('privado.corrigiendo', true) = old.id::text, false);
  -- Con lo publicado solo se puede despublicar, o corregir el nombre y los huecos, nunca la semana
  if old.estado = 'publicado' and (
    (new.paciente_id, new.vigente_desde, new.publicado_at)
      is distinct from (old.paciente_id, old.vigente_desde, old.publicado_at)
    or (new.nombre <> old.nombre and not v_corrige)
  ) then
    raise exception 'menu_no_borrador';
  end if;
  if old.estado = 'borrador' and new.estado = 'archivado' then
    raise exception 'menu_no_borrador';
  end if;
  if new.estado <> 'publicado' then
    -- publicado_at recuerda que ya se publicó para esa semana. No se puede poner a mano.
    new.publicado_at := case when new.vigente_desde = old.vigente_desde then old.publicado_at end;
    return new;
  end if;
  if new.estado = old.estado and not v_corrige then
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
  if v_corrige then
    return new;
  end if;
  -- Uno que ya se publicó para esa semana se puede volver a publicar, aunque haya pasado
  if new.vigente_desde < privado.lunes_mas_temprano()
    and (old.publicado_at is null or new.vigente_desde <> old.vigente_desde) then
    raise exception 'semana_pasada';
  end if;
  if current_setting('privado.publicando', true) is distinct from new.id::text then
    raise exception 'falta_revision';
  end if;
  return new;
end;
$$;

-- Igual que antes, pero el que hubiera publicado para ese lunes queda sin publicar
create or replace function public.publicar_menu(p_id uuid, p_revisado jsonb) returns void
language plpgsql security invoker set search_path = ''
as $$
declare
  v_menu record;
begin
  if jsonb_typeof(p_revisado -> 'otras_alergias') is distinct from 'string'
    or jsonb_typeof(p_revisado -> 'alergenos') is distinct from 'array'
    or jsonb_typeof(p_revisado -> 'alergias') is distinct from 'array'
    or jsonb_typeof(p_revisado -> 'huecos') is distinct from 'array' then
    raise exception 'falta_revision';
  end if;
  select id, paciente_id, vigente_desde, estado into v_menu from public.menus where id = p_id for update;
  if v_menu.id is null or not privado.es_mi_paciente(v_menu.paciente_id) then
    raise exception 'sin_cambios';
  end if;
  if v_menu.estado = 'publicado' then
    raise exception 'menu_no_borrador';
  end if;

  -- El texto libre no se puede comparar con los ingredientes: al menos, que sea el que se leyó
  if not exists (select 1 from public.pacientes f
      where f.id = v_menu.paciente_id and btrim(f.otras_alergias) = btrim(p_revisado ->> 'otras_alergias'))
    or (select coalesce(array_agg(a.alergeno_id order by a.alergeno_id), '{}') from public.paciente_alergenos a
        where a.paciente_id = v_menu.paciente_id)
      is distinct from (select coalesce(array_agg(distinct x order by x), '{}') from jsonb_array_elements_text(p_revisado -> 'alergenos') as x)
    or (select coalesce(array_agg(a.alimento_id order by a.alimento_id), '{}') from public.paciente_alimentos a
        where a.paciente_id = v_menu.paciente_id and a.motivo = 'alergia')
      is distinct from (select coalesce(array_agg(distinct x order by x), '{}') from jsonb_array_elements_text(p_revisado -> 'alergias') as x)
    or exists (
      (select h.dia, h.momento, h.proteina_id, h.plato_id from public.menu_huecos h where h.menu_id = p_id)
      except
      (select x.dia, x.momento, x.proteina_id, x.plato_id
        from jsonb_to_recordset(p_revisado -> 'huecos') as x (dia smallint, momento text, proteina_id text, plato_id uuid))
    ) then
    raise exception 'revision_anticuada';
  end if;

  update public.menus set estado = 'borrador'
    where paciente_id = v_menu.paciente_id and vigente_desde = v_menu.vigente_desde and estado = 'publicado';
  -- Se lo dice al disparador. Vale solo en esta transacción y desde la API no se puede poner.
  perform set_config('privado.publicando', p_id::text, true);
  update public.menus set estado = 'publicado', publicado_at = now() where id = p_id;
  perform set_config('privado.publicando', '', true);
end;
$$;

-- Igual que antes, y sirve para cualquiera que no esté publicado
create or replace function public.guardar_menu(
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
    update public.menus set estado = 'borrador', pauta_id = p_pauta_id, nombre = btrim(p_nombre), vigente_desde = p_vigente_desde
      where id = p_id and paciente_id = p_paciente_id and estado <> 'publicado' returning id into v_id;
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
