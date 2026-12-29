-- Corregir un menú publicado, para arreglar errores sin tener que hacer otro.
-- Solo desde corregir_menu, que vuelve a pasar todas las comprobaciones de alergias.

-- Los huecos se cambian en un borrador o durante una corrección. La marca vale solo en
-- esa transacción y desde la API no se puede poner.
create or replace function privado.puedo_cambiar_menu(p_menu_id uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.menus m join public.pacientes f on f.id = m.paciente_id
    where m.id = p_menu_id and f.nutricionista_id = (select auth.uid())
      and (m.estado = 'borrador'
        or (m.estado = 'publicado' and current_setting('privado.corrigiendo', true) = m.id::text))
  );
$$;

-- El paciente también ve los platos que ya apuntó, aunque una corrección los quite del menú:
-- si no, perdería el nombre y no podría corregir esa comida.
create or replace function privado.plato_en_mis_menus(p_plato_id uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.menu_huecos h
      join public.menus m on m.id = h.menu_id
      join public.pacientes f on f.id = m.paciente_id
    where h.plato_id = p_plato_id and f.usuario_id = (select auth.uid())
      and m.estado in ('publicado', 'archivado')
  ) or exists (
    select 1 from public.comidas c join public.pacientes f on f.id = c.paciente_id
    where c.plato_id = p_plato_id and f.usuario_id = (select auth.uid())
  );
$$;

-- La misma función, que ahora también vigila las correcciones
create or replace function privado.validar_publicacion() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_con_alergias boolean;
  v_corrige boolean;
begin
  -- Nada vuelve atrás. pauta_id sí puede cambiar: queda a nulo si se borra esa pauta.
  if tg_op = 'INSERT' then
    if new.estado <> 'borrador' then
      raise exception 'menu_no_borrador';
    end if;
    return new;
  end if;
  v_corrige := old.estado = 'publicado' and new.estado = 'publicado'
    and coalesce(current_setting('privado.corrigiendo', true) = old.id::text, false);
  -- En una corrección cambian el nombre y los huecos, nunca la semana
  if old.estado <> 'borrador' and (
    (new.estado <> old.estado and not (old.estado = 'publicado' and new.estado = 'archivado'))
    or (new.paciente_id, new.vigente_desde, new.publicado_at)
      is distinct from (old.paciente_id, old.vigente_desde, old.publicado_at)
    or (new.nombre <> old.nombre and not v_corrige)
  ) then
    raise exception 'menu_no_borrador';
  end if;
  if old.estado = 'borrador' and new.estado = 'archivado' then
    raise exception 'menu_no_borrador';
  end if;
  if new.estado <> 'publicado' or (new.estado = old.estado and not v_corrige) then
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
  if new.vigente_desde < privado.lunes_mas_temprano() then
    raise exception 'semana_pasada';
  end if;
  if current_setting('privado.publicando', true) is distinct from new.id::text then
    raise exception 'falta_revision';
  end if;
  return new;
end;
$$;

-- p_huecos: 14 de { dia, momento, proteina_id, plato_id, bloqueado }
-- p_revisado: las alergias que el nutricionista tenía delante al confirmar y el menú tal como lo abrió,
-- para no pisar lo corregido en otro dispositivo
-- { otras_alergias, alergenos: [id], alergias: [alimento_id],
--   antes: { nombre, huecos: [{ dia, momento, proteina_id, plato_id }] } }
create function public.corregir_menu(p_id uuid, p_nombre text, p_huecos jsonb, p_revisado jsonb) returns void
language plpgsql security invoker set search_path = ''
as $$
declare
  v_menu record;
begin
  if jsonb_typeof(p_revisado -> 'otras_alergias') is distinct from 'string'
    or jsonb_typeof(p_revisado -> 'alergenos') is distinct from 'array'
    or jsonb_typeof(p_revisado -> 'alergias') is distinct from 'array'
    or jsonb_typeof(p_revisado -> 'antes' -> 'nombre') is distinct from 'string'
    or jsonb_typeof(p_revisado -> 'antes' -> 'huecos') is distinct from 'array' then
    raise exception 'falta_revision';
  end if;
  if p_nombre is null or jsonb_typeof(p_huecos) is distinct from 'array' or jsonb_array_length(p_huecos) <> 14 then
    raise exception 'faltan_datos';
  end if;
  select id, paciente_id, estado, nombre into v_menu from public.menus where id = p_id for update;
  if v_menu.id is null or not privado.es_mi_paciente(v_menu.paciente_id) then
    raise exception 'sin_cambios';
  end if;
  if v_menu.estado <> 'publicado' then
    raise exception 'menu_no_publicado';
  end if;
  if not exists (select 1 from public.pacientes f
      where f.id = v_menu.paciente_id and btrim(f.otras_alergias) = btrim(p_revisado ->> 'otras_alergias'))
    or (select coalesce(array_agg(a.alergeno_id order by a.alergeno_id), '{}') from public.paciente_alergenos a
        where a.paciente_id = v_menu.paciente_id)
      is distinct from (select coalesce(array_agg(distinct x order by x), '{}') from jsonb_array_elements_text(p_revisado -> 'alergenos') as x)
    or (select coalesce(array_agg(a.alimento_id order by a.alimento_id), '{}') from public.paciente_alimentos a
        where a.paciente_id = v_menu.paciente_id and a.motivo = 'alergia')
      is distinct from (select coalesce(array_agg(distinct x order by x), '{}') from jsonb_array_elements_text(p_revisado -> 'alergias') as x)
    or v_menu.nombre <> p_revisado -> 'antes' ->> 'nombre'
    or exists (
      (select h.dia, h.momento, h.proteina_id, h.plato_id from public.menu_huecos h where h.menu_id = p_id)
      except
      (select x.dia, x.momento, x.proteina_id, x.plato_id
        from jsonb_to_recordset(p_revisado -> 'antes' -> 'huecos') as x (dia smallint, momento text, proteina_id text, plato_id uuid))
    )
  then
    raise exception 'revision_anticuada';
  end if;

  perform set_config('privado.corrigiendo', p_id::text, true);
  delete from public.menu_huecos where menu_id = p_id;
  insert into public.menu_huecos (menu_id, dia, momento, proteina_id, plato_id, bloqueado)
    select p_id, x.dia, x.momento, x.proteina_id, x.plato_id, coalesce(x.bloqueado, false)
    from jsonb_to_recordset(p_huecos) as x (dia smallint, momento text, proteina_id text, plato_id uuid, bloqueado boolean);
  -- Al final: el disparador comprueba los huecos nuevos
  update public.menus set nombre = btrim(p_nombre) where id = p_id;
  perform set_config('privado.corrigiendo', '', true);
end;
$$;
revoke all on function public.corregir_menu(uuid, text, jsonb, jsonb) from public, anon, authenticated, service_role;
grant execute on function public.corregir_menu(uuid, text, jsonb, jsonb) to authenticated;
