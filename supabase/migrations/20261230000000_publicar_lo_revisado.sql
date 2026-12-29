-- Publicar un menú exige que lo guardado sea exactamente lo que se ha revisado, y solo
-- se puede hacer desde publicar_menu. Ninguna web publicada usa todavía la versión anterior.

drop function public.publicar_menu(uuid, boolean);

-- p_revisado: lo que el nutricionista tenía delante al confirmar
-- { otras_alergias, alergenos: [id], alergias: [alimento_id], huecos: [{ dia, momento, proteina_id, plato_id }] }
create function public.publicar_menu(p_id uuid, p_revisado jsonb) returns void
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
  if v_menu.estado <> 'borrador' then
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

  update public.menus set estado = 'archivado'
    where paciente_id = v_menu.paciente_id and vigente_desde = v_menu.vigente_desde and estado = 'publicado';
  -- Se lo dice al disparador. Vale solo en esta transacción y desde la API no se puede poner.
  perform set_config('privado.publicando', p_id::text, true);
  update public.menus set estado = 'publicado', publicado_at = now() where id = p_id;
  perform set_config('privado.publicando', '', true);
end;
$$;
revoke all on function public.publicar_menu(uuid, jsonb) from public, anon, authenticated, service_role;
grant execute on function public.publicar_menu(uuid, jsonb) to authenticated;

-- La misma función, con la semana y la revisión al final
create or replace function privado.validar_publicacion() returns trigger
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
  if new.vigente_desde < privado.lunes_mas_temprano() then
    raise exception 'semana_pasada';
  end if;
  if current_setting('privado.publicando', true) is distinct from new.id::text then
    raise exception 'falta_revision';
  end if;
  return new;
end;
$$;
