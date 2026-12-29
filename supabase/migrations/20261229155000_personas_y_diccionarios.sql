-- Fase 1: personas, invitaciones y diccionarios.
-- Supabase puede dar permisos por defecto a anon y authenticated sobre todo lo
-- que se crea en public. Por eso cada tabla y cada función los retira primero
-- y concede después solo lo necesario.

-- ---------------------------------------------------------------- Diccionarios

create table public.categorias_alimento (
  id text primary key,
  nombre_ca text not null,
  nombre_es text,
  grupo text not null check (grupo in ('proteina', 'hidrato', 'verdura', 'fruta', 'lacteo', 'grasa', 'otro')),
  orden smallint not null,
  created_at timestamptz not null default now()
);

create table public.alergenos (
  id text primary key,
  nombre_ca text not null,
  nombre_es text,
  created_at timestamptz not null default now()
);

create table public.tipos_registro (
  id text primary key,
  nombre_ca text not null,
  nombre_es text,
  descripcion_ca text,
  descripcion_es text,
  unidad text not null check (unidad in ('veces', 'minutos', 'si_no')),
  orden smallint not null,
  created_at timestamptz not null default now()
);

-- -------------------------------------------------------------------- Personas

create table public.perfiles (
  id uuid primary key references auth.users (id) on delete cascade,
  rol text not null check (rol in ('nutricionista', 'paciente')),
  nombre text not null check (btrim(nombre) <> '' and char_length(nombre) <= 100),
  idioma text not null default 'ca' check (idioma in ('ca', 'es')),
  created_at timestamptz not null default now()
);

create table public.pacientes (
  id uuid primary key default gen_random_uuid(),
  -- Sin cascada: borrar la cuenta del nutricionista no debe borrar pacientes
  nutricionista_id uuid not null default auth.uid() references public.perfiles (id),
  usuario_id uuid unique references public.perfiles (id) on delete set null,
  nombre text not null check (btrim(nombre) <> '' and char_length(nombre) <= 100),
  apellidos text not null default '',
  fecha_nacimiento date,
  altura_cm numeric(4, 1) check (altura_cm between 30 and 260),
  telefono text not null default '',
  trabajo text not null default '',
  deporte text not null default '',
  -- 1 = lunes, 7 = domingo
  dias_taper smallint[] not null default '{}' check (dias_taper <@ array[1, 2, 3, 4, 5, 6, 7]::smallint[]),
  -- Lo que no está en el diccionario: el generador de menús no puede comprobarlo
  otras_alergias text not null default '',
  archivado boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.pacientes (nutricionista_id);

create table public.notas_privadas (
  paciente_id uuid primary key references public.pacientes (id) on delete cascade,
  texto text not null default '',
  created_at timestamptz not null default now()
);

create table public.invitaciones (
  id uuid primary key default gen_random_uuid(),
  paciente_id uuid not null references public.pacientes (id) on delete cascade,
  -- SHA-256 en hexadecimal; el token original no se guarda en ningún sitio
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  caduca_at timestamptz not null default now() + interval '7 days',
  usada_at timestamptz,
  anulada_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.invitaciones (paciente_id);
-- Como mucho una invitación pendiente por paciente
create unique index invitaciones_una_pendiente on public.invitaciones (paciente_id)
  where usada_at is null and anulada_at is null;

create table public.alimentos (
  id text primary key default gen_random_uuid()::text,
  categoria_id text not null references public.categorias_alimento (id),
  nombre_ca text not null check (btrim(nombre_ca) <> ''),
  nombre_es text,
  -- Nulo = común a todos
  nutricionista_id uuid references public.perfiles (id),
  created_at timestamptz not null default now()
);
create index on public.alimentos (categoria_id);
create index on public.alimentos (nutricionista_id);

create table public.alimento_alergenos (
  alimento_id text not null references public.alimentos (id) on delete cascade,
  alergeno_id text not null references public.alergenos (id),
  primary key (alimento_id, alergeno_id)
);

create table public.paciente_alergenos (
  paciente_id uuid not null references public.pacientes (id) on delete cascade,
  alergeno_id text not null references public.alergenos (id),
  primary key (paciente_id, alergeno_id)
);

create table public.paciente_alimentos (
  paciente_id uuid not null references public.pacientes (id) on delete cascade,
  alimento_id text not null references public.alimentos (id),
  motivo text not null check (motivo in ('alergia', 'no_gusta')),
  primary key (paciente_id, alimento_id)
);

-- ------------------------------------------------------- Funciones para las RLS
-- En un esquema que la API no expone. Son security definer para poder mirar
-- pacientes y perfiles sin que sus propias políticas se llamen en círculo.

create schema privado;
revoke all on schema privado from public, anon, authenticated;
grant usage on schema privado to authenticated;

create function privado.es_nutricionista() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.perfiles
    where id = (select auth.uid()) and rol = 'nutricionista'
  );
$$;

create function privado.tiene_perfil() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.perfiles where id = (select auth.uid()));
$$;

-- Nutricionista del paciente que ha iniciado sesión; nulo si no tiene ficha
create function privado.mi_nutricionista() returns uuid
language sql stable security definer set search_path = ''
as $$
  select nutricionista_id from public.pacientes where usuario_id = (select auth.uid());
$$;

create function privado.es_mi_ficha(p_paciente_id uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.pacientes
    where id = p_paciente_id and usuario_id = (select auth.uid())
  );
$$;

create function privado.es_mi_paciente(p_paciente_id uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.pacientes
    where id = p_paciente_id and nutricionista_id = (select auth.uid())
  );
$$;

revoke all on all functions in schema privado from public, anon, authenticated, service_role;
grant execute on all functions in schema privado to authenticated;

-- ------------------------------------------------------------- RLS y permisos

alter table public.categorias_alimento enable row level security;
alter table public.alergenos enable row level security;
alter table public.tipos_registro enable row level security;
alter table public.alimentos enable row level security;
alter table public.alimento_alergenos enable row level security;
alter table public.perfiles enable row level security;
alter table public.pacientes enable row level security;
alter table public.notas_privadas enable row level security;
alter table public.invitaciones enable row level security;
alter table public.paciente_alergenos enable row level security;
alter table public.paciente_alimentos enable row level security;

revoke all on
  public.categorias_alimento, public.alergenos, public.tipos_registro,
  public.alimentos, public.alimento_alergenos,
  public.perfiles, public.pacientes, public.notas_privadas, public.invitaciones,
  public.paciente_alergenos, public.paciente_alimentos
from public, anon, authenticated;

-- Diccionarios: solo lectura, y solo para quien tiene perfil. Registrarse sin
-- invitación no da acceso a nada. Los alimentos propios se escribirán desde la
-- pantalla Alimentos (fase 6), que añadirá sus permisos.
grant select on
  public.categorias_alimento, public.alergenos, public.tipos_registro,
  public.alimentos, public.alimento_alergenos
to authenticated;

create policy "Leer con perfil" on public.categorias_alimento
  for select to authenticated using ((select privado.tiene_perfil()));
create policy "Leer con perfil" on public.alergenos
  for select to authenticated using ((select privado.tiene_perfil()));
create policy "Leer con perfil" on public.tipos_registro
  for select to authenticated using ((select privado.tiene_perfil()));
create policy "Leer los comunes y los de mi nutricionista" on public.alimentos
  for select to authenticated using (
    (nutricionista_id is null and (select privado.tiene_perfil()))
    or nutricionista_id = (select auth.uid())
    or nutricionista_id = (select privado.mi_nutricionista())
  );
-- La subconsulta pasa por la política de alimentos
create policy "Leer los de alimentos visibles" on public.alimento_alergenos
  for select to authenticated using (
    exists (select 1 from public.alimentos a where a.id = alimento_id)
  );

-- Perfiles: nadie cambia su rol ni crea su perfil directamente
grant select on public.perfiles to authenticated;
grant update (nombre, idioma) on public.perfiles to authenticated;
create policy "Leer el mío" on public.perfiles
  for select to authenticated using (id = (select auth.uid()));
create policy "Cambiar el mío" on public.perfiles
  for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Pacientes: nutricionista_id y usuario_id no se pueden escribir desde la API.
-- El primero sale de auth.uid(); el segundo lo pone aceptar_invitacion.
grant select, delete on public.pacientes to authenticated;
grant insert (nombre, apellidos, fecha_nacimiento, altura_cm, telefono, trabajo, deporte,
  dias_taper, otras_alergias) on public.pacientes to authenticated;
grant update (nombre, apellidos, fecha_nacimiento, altura_cm, telefono, trabajo, deporte,
  dias_taper, otras_alergias, archivado) on public.pacientes to authenticated;
create policy "Leer mi ficha y mis pacientes" on public.pacientes
  for select to authenticated
  using (nutricionista_id = (select auth.uid()) or usuario_id = (select auth.uid()));
create policy "Alta por un nutricionista" on public.pacientes
  for insert to authenticated
  with check (nutricionista_id = (select auth.uid()) and (select privado.es_nutricionista()));
create policy "Cambiar mis pacientes" on public.pacientes
  for update to authenticated
  using (nutricionista_id = (select auth.uid()))
  with check (nutricionista_id = (select auth.uid()));
create policy "Borrar mis pacientes" on public.pacientes
  for delete to authenticated using (nutricionista_id = (select auth.uid()));

-- Notas privadas: el paciente no tiene ninguna política
grant select on public.notas_privadas to authenticated;
grant insert (paciente_id, texto), update (texto) on public.notas_privadas to authenticated;
create policy "Leer las de mis pacientes" on public.notas_privadas
  for select to authenticated using (privado.es_mi_paciente(paciente_id));
create policy "Crear las de mis pacientes" on public.notas_privadas
  for insert to authenticated with check (privado.es_mi_paciente(paciente_id));
create policy "Cambiar las de mis pacientes" on public.notas_privadas
  for update to authenticated
  using (privado.es_mi_paciente(paciente_id)) with check (privado.es_mi_paciente(paciente_id));

-- Invitaciones: el hash no se puede leer y la caducidad no se puede elegir.
-- Lo único que se puede cambiar es anular una que no se haya usado.
grant select (id, paciente_id, caduca_at, usada_at, anulada_at, created_at)
  on public.invitaciones to authenticated;
grant insert (paciente_id, token_hash), update (anulada_at) on public.invitaciones to authenticated;
create policy "Leer las de mis pacientes" on public.invitaciones
  for select to authenticated using (privado.es_mi_paciente(paciente_id));
create policy "Crear para mis pacientes" on public.invitaciones
  for insert to authenticated with check (privado.es_mi_paciente(paciente_id));
create policy "Anular las pendientes" on public.invitaciones
  for update to authenticated
  using (privado.es_mi_paciente(paciente_id) and usada_at is null)
  with check (privado.es_mi_paciente(paciente_id) and anulada_at is not null);

-- Alergias y gustos: el paciente los lee, el nutricionista los gestiona
grant select, insert, delete on public.paciente_alergenos, public.paciente_alimentos to authenticated;
create policy "Leer los míos y los de mis pacientes" on public.paciente_alergenos
  for select to authenticated
  using (privado.es_mi_ficha(paciente_id) or privado.es_mi_paciente(paciente_id));
create policy "Añadir a mis pacientes" on public.paciente_alergenos
  for insert to authenticated with check (privado.es_mi_paciente(paciente_id));
create policy "Quitar a mis pacientes" on public.paciente_alergenos
  for delete to authenticated using (privado.es_mi_paciente(paciente_id));
create policy "Leer los míos y los de mis pacientes" on public.paciente_alimentos
  for select to authenticated
  using (privado.es_mi_ficha(paciente_id) or privado.es_mi_paciente(paciente_id));
-- La subconsulta evita enlazar un alimento propio de otro nutricionista
create policy "Añadir a mis pacientes" on public.paciente_alimentos
  for insert to authenticated with check (
    privado.es_mi_paciente(paciente_id)
    and exists (select 1 from public.alimentos a where a.id = alimento_id)
  );
create policy "Quitar a mis pacientes" on public.paciente_alimentos
  for delete to authenticated using (privado.es_mi_paciente(paciente_id));

-- ----------------------------------------------------------- Funciones de la API

-- Crea (p_id nulo) o modifica una ficha entera: datos, alergias, gustos y notas.
-- Ningún parámetro tiene valor por defecto y las listas no admiten nulos: un
-- olvido en la web debe dar error, no borrar alergias.
create function public.guardar_ficha(
  p_id uuid,
  p_nombre text,
  p_apellidos text,
  p_fecha_nacimiento date,
  p_altura_cm numeric,
  p_telefono text,
  p_trabajo text,
  p_deporte text,
  p_dias_taper smallint[],
  p_otras_alergias text,
  p_alergenos text[],
  p_alimentos_alergia text[],
  p_alimentos_no_gusta text[],
  p_notas_privadas text
) returns uuid
language plpgsql security invoker set search_path = ''
as $$
declare
  v_id uuid;
begin
  if p_otras_alergias is null or p_alergenos is null
    or p_alimentos_alergia is null or p_alimentos_no_gusta is null
    or p_notas_privadas is null then
    raise exception 'faltan_datos';
  end if;

  if p_id is null then
    -- nutricionista_id toma auth.uid() por defecto; la política exige el rol
    insert into public.pacientes (
      nombre, apellidos, fecha_nacimiento, altura_cm, telefono, trabajo, deporte,
      dias_taper, otras_alergias
    ) values (
      btrim(p_nombre), btrim(p_apellidos), p_fecha_nacimiento, p_altura_cm, btrim(p_telefono),
      btrim(p_trabajo), btrim(p_deporte), p_dias_taper, btrim(p_otras_alergias)
    )
    returning id into v_id;
  else
    update public.pacientes set
      nombre = btrim(p_nombre),
      apellidos = btrim(p_apellidos),
      fecha_nacimiento = p_fecha_nacimiento,
      altura_cm = p_altura_cm,
      telefono = btrim(p_telefono),
      trabajo = btrim(p_trabajo),
      deporte = btrim(p_deporte),
      dias_taper = p_dias_taper,
      otras_alergias = btrim(p_otras_alergias)
    where id = p_id and nutricionista_id = (select auth.uid())
    returning id into v_id;
    if v_id is null then
      raise exception 'paciente_no_encontrado';
    end if;
  end if;

  delete from public.paciente_alergenos where paciente_id = v_id;
  insert into public.paciente_alergenos (paciente_id, alergeno_id)
    select distinct v_id, a from unnest(p_alergenos) as a;

  -- Un alimento en las dos listas da error de clave repetida, a propósito
  delete from public.paciente_alimentos where paciente_id = v_id;
  insert into public.paciente_alimentos (paciente_id, alimento_id, motivo)
    select distinct v_id, a, 'alergia' from unnest(p_alimentos_alergia) as a
    union all
    select distinct v_id, a, 'no_gusta' from unnest(p_alimentos_no_gusta) as a;

  insert into public.notas_privadas (paciente_id, texto) values (v_id, p_notas_privadas)
    on conflict (paciente_id) do update set texto = excluded.texto;

  return v_id;
end;
$$;

-- Anula la invitación pendiente, si la hay, y crea otra. Recibe solo el hash.
create function public.crear_invitacion(p_paciente_id uuid, p_token_hash text)
returns timestamptz
language plpgsql security invoker set search_path = ''
as $$
declare
  v_caduca timestamptz;
begin
  if not exists (
    select 1 from public.pacientes
    where id = p_paciente_id and nutricionista_id = (select auth.uid()) and usuario_id is null
  ) then
    raise exception 'paciente_no_invitable';
  end if;

  update public.invitaciones set anulada_at = now()
    where paciente_id = p_paciente_id and usada_at is null and anulada_at is null;
  insert into public.invitaciones (paciente_id, token_hash)
    values (p_paciente_id, p_token_hash)
    returning caduca_at into v_caduca;
  return v_caduca;
end;
$$;

-- Enlaza la ficha invitada con la cuenta que ha iniciado sesión.
-- Es security definer porque nadie tiene permiso para crear perfiles ni para
-- escribir pacientes.usuario_id. Todos los fallos dan el mismo error, para no
-- revelar si un token existe.
create function public.aceptar_invitacion(p_token text) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_usuario uuid := auth.uid();
  v_invitacion uuid;
  v_paciente uuid;
  v_nombre text;
  v_rol text;
begin
  if v_usuario is null then
    raise exception 'invitacion_no_valida';
  end if;

  -- «for update»: si llegan dos usos a la vez, el segundo espera, vuelve a
  -- comprobar las condiciones y ya no encuentra la fila.
  select i.id, i.paciente_id into v_invitacion, v_paciente
    from public.invitaciones i
    where i.token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex')
      and i.usada_at is null and i.anulada_at is null and i.caduca_at > now()
    for update;
  if not found then
    raise exception 'invitacion_no_valida';
  end if;

  select p.nombre into v_nombre
    from public.pacientes p
    where p.id = v_paciente and p.usuario_id is null
    for update;
  if not found then
    raise exception 'invitacion_no_valida';
  end if;

  -- Una cuenta que ya es paciente conserva su perfil; el rol nunca se toca.
  -- El bloqueo evita que una misma cuenta acepte dos invitaciones a la vez.
  insert into public.perfiles (id, rol, nombre) values (v_usuario, 'paciente', v_nombre)
    on conflict (id) do nothing;
  select rol into v_rol from public.perfiles where id = v_usuario for update;
  if v_rol is distinct from 'paciente'
    or exists (select 1 from public.pacientes where usuario_id = v_usuario) then
    raise exception 'invitacion_no_valida';
  end if;

  update public.pacientes set usuario_id = v_usuario where id = v_paciente;
  update public.invitaciones set usada_at = now() where id = v_invitacion;
end;
$$;

revoke all on function
  public.guardar_ficha(uuid, text, text, date, numeric, text, text, text, smallint[], text, text[], text[], text[], text),
  public.crear_invitacion(uuid, text),
  public.aceptar_invitacion(text)
from public, anon, authenticated, service_role;
grant execute on function
  public.guardar_ficha(uuid, text, text, date, numeric, text, text, text, smallint[], text, text[], text[], text[], text),
  public.crear_invitacion(uuid, text),
  public.aceptar_invitacion(text)
to authenticated;
