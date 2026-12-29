// PostgreSQL en memoria que imita lo que Supabase trae de serie: roles, auth.users,
// auth.uid() y permisos por defecto. Encima se aplican las migraciones reales.
import { readdirSync, readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const MIGRACIONES = 'supabase/migrations';

// «migrador» hace de rol postgres de Supabase: se salta RLS, pero no es superusuario.
const SUPABASE = `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  create role migrador nologin bypassrls;

  create schema auth;
  create table auth.users (id uuid primary key default gen_random_uuid(), email text unique);
  create function auth.uid() returns uuid language sql stable as $$
    select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid
  $$;
  grant usage on schema auth to anon, authenticated, service_role, migrador;
  grant all on auth.users to migrador;

  grant usage on schema public to anon, authenticated, service_role;
  grant all on schema public to migrador;
  do $$ begin execute format('grant create on database %I to migrador', current_database()); end $$;

  alter default privileges for role migrador in schema public
    grant all on tables to anon, authenticated, service_role;
  alter default privileges for role migrador in schema public
    grant all on functions to anon, authenticated, service_role;
  alter default privileges for role migrador in schema public
    grant all on sequences to anon, authenticated, service_role;
`;

export async function crearBase() {
  const db = new PGlite();
  await db.exec(SUPABASE);
  await db.exec('set role migrador');
  for (const archivo of readdirSync(MIGRACIONES).filter((f) => f.endsWith('.sql')).sort()) {
    await db.exec(readFileSync(`${MIGRACIONES}/${archivo}`, 'utf8'));
  }
  await db.exec('reset role');
  return db;
}

// Ejecuta una consulta con el rol y la sesión que usaría la API. Necesita una
// transacción abierta; si la consulta falla, deshace solo esa consulta.
export async function como(db, usuario, sql, parametros = []) {
  await db.exec('savepoint peticion');
  try {
    await db.query("select set_config('request.jwt.claims', $1, true)", [
      usuario ? JSON.stringify({ sub: usuario }) : ''
    ]);
    await db.exec(`set local role ${usuario ? 'authenticated' : 'anon'}`);
    const { rows, affectedRows } = await db.query(sql, parametros);
    await db.exec("reset role; select set_config('request.jwt.claims', '', true); release savepoint peticion");
    return { rows, afectadas: affectedRows };
  } catch (error) {
    await db.exec('rollback to savepoint peticion');
    throw error;
  }
}
