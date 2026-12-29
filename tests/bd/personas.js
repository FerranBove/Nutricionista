// Dos nutricionistas y tres pacientes de partida para los tests de cada fase.
import { afterEach, beforeAll, beforeEach } from 'vitest';
import { como, crearBase } from './base.js';

const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
export const NUTRI = uuid(1);
export const NUTRI_2 = uuid(2);
export const PAC_A = uuid(11);
export const PAC_B = uuid(12);
export const NUEVO = uuid(21); // cuenta registrada, sin perfil
export const FICHA_A = uuid(101);
export const FICHA_B = uuid(102);
export const FICHA_AJENA = uuid(104); // de NUTRI_2, sin cuenta enlazada

export const SIN_PERMISO = /permission denied/;
export const RLS = /row-level security/;

const PERSONAS = `
  insert into auth.users (id, email) values
    ('${NUTRI}', 'n1@example.com'), ('${NUTRI_2}', 'n2@example.com'),
    ('${PAC_A}', 'a@example.com'), ('${PAC_B}', 'b@example.com'), ('${NUEVO}', 'nuevo@example.com');
  insert into perfiles (id, rol, nombre) values
    ('${NUTRI}', 'nutricionista', 'Nutri 1'), ('${NUTRI_2}', 'nutricionista', 'Nutri 2'),
    ('${PAC_A}', 'paciente', 'A'), ('${PAC_B}', 'paciente', 'B');
  insert into pacientes (id, nutricionista_id, usuario_id, nombre) values
    ('${FICHA_A}', '${NUTRI}', '${PAC_A}', 'A'), ('${FICHA_B}', '${NUTRI}', '${PAC_B}', 'B'),
    ('${FICHA_AJENA}', '${NUTRI_2}', null, 'Aliena');`;

// Cada test parte de los mismos datos: se deshace todo al acabar
export function prepararBase(sqlExtra = '') {
  let db;
  beforeAll(async () => {
    db = await crearBase();
    await db.exec(PERSONAS + sqlExtra);
  }, 60_000);
  beforeEach(() => db.exec('begin'));
  afterEach(() => db.exec('rollback'));

  const api = (usuario, sql, p) => como(db, usuario, sql, p);
  return {
    api, // con el rol y la sesión de esa persona
    filas: async (usuario, sql, p) => (await api(usuario, sql, p)).rows,
    afectadas: async (usuario, sql, p) => (await api(usuario, sql, p)).afectadas,
    real: async (sql, p) => (await db.query(sql, p)).rows // sin RLS
  };
}

// Fechas relativas al reloj de la base de datos, como texto
export const LUNES_ACTUAL = "date_trunc('week', now())::date";
