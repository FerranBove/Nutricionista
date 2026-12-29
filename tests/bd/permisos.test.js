// Comprobaciones generales: valen también para las tablas y funciones futuras.
import { beforeAll, expect, it } from 'vitest';
import { crearBase } from './base.js';

let db;
beforeAll(async () => { db = await crearBase(); }, 60_000);

const TABLAS_SIN_RLS = `
  select c.relname from pg_class c
  where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p') and not c.relrowsecurity`;

const PERMISOS_ANON = `
  select c.relname as objeto from pg_class c
  where c.relnamespace in ('public'::regnamespace, 'privado'::regnamespace)
    and case when c.relkind = 'S' then has_sequence_privilege('anon', c.oid, 'usage, select, update')
      when c.relkind in ('r', 'p', 'v', 'm', 'f') then
        has_table_privilege('anon', c.oid, 'select, insert, update, delete, truncate, references, trigger')
        or has_any_column_privilege('anon', c.oid, 'select, insert, update, references')
      else false end
  union all
  select p.oid::regprocedure::text from pg_proc p
  where p.pronamespace in ('public'::regnamespace, 'privado'::regnamespace)
    and has_function_privilege('anon', p.oid, 'execute')
  union all
  select 'esquema privado' where has_schema_privilege('anon', 'privado', 'usage, create')`;

const filas = async (sql) => (await db.query(sql)).rows;

it('todas las tablas de public tienen RLS', async () => {
  expect(await filas(TABLAS_SIN_RLS)).toEqual([]);
});

it('anon no tiene ningún permiso', async () => {
  expect(await filas(PERMISOS_ANON)).toEqual([]);
});

it('las dos comprobaciones anteriores detectan un descuido', async () => {
  await db.exec(`begin; set local role migrador;
    create table public.descuido (id bigint generated always as identity primary key);
    create function public.descuido_f() returns int language sql as 'select 1';`);
  expect(await filas(TABLAS_SIN_RLS)).toEqual([{ relname: 'descuido' }]);
  expect((await filas(PERMISOS_ANON)).map((f) => f.objeto).sort())
    .toEqual(['descuido', 'descuido_f()', 'descuido_id_seq']);
  await db.exec('rollback');
});

it('authenticated no puede vaciar tablas, y ninguna función queda abierta a public', async () => {
  expect(await filas(`
    select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'
      and has_table_privilege('authenticated', oid, 'truncate, references, trigger')`)).toEqual([]);
  expect(await filas(`
    select p.proname from pg_proc p, aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
    where p.pronamespace in ('public'::regnamespace, 'privado'::regnamespace) and a.grantee = 0`)).toEqual([]);
});

it('todas las funciones tienen el search_path vacío', async () => {
  expect(await filas(`
    select proname from pg_proc
    where pronamespace in ('public'::regnamespace, 'privado'::regnamespace)
      and not coalesce(proconfig, '{}') @> array['search_path=""']`)).toEqual([]);
});

it('solo aceptar_invitacion se salta RLS desde public', async () => {
  expect(await filas(`
    select proname from pg_proc where pronamespace = 'public'::regnamespace and prosecdef`))
    .toEqual([{ proname: 'aceptar_invitacion' }]);
});

it('la tabla comprobacion ya no existe', async () => {
  expect(await filas("select to_regclass('public.comprobacion') as t")).toEqual([{ t: null }]);
});
