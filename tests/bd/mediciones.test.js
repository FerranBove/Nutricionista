import { beforeEach, expect, it } from 'vitest';
import {
  FICHA_A, FICHA_AJENA, FICHA_B, NUEVO, NUTRI, NUTRI_2, PAC_A, PAC_B, RLS, SIN_PERMISO, prepararBase
} from './personas.js';

const { api, filas, afectadas, real } = prepararBase();
let f;
beforeEach(async () => {
  [f] = await real(`select (now() at time zone 'UTC')::date::text as hoy, ((now() at time zone 'UTC')::date + 2)::text as futuro`);
});
const medir = (usuario, ficha, fecha, peso = 70.5, extra = {}) =>
  api(usuario, `insert into mediciones (paciente_id, fecha, peso_kg, cintura_max_cm, cintura_min_cm) values ($1, $2, $3, $4, $5)`,
    [ficha, fecha, peso, extra.max ?? null, extra.min ?? null]);

it('el nutricionista mide, corrige y borra; el paciente solo lo lee', async () => {
  await medir(NUTRI, FICHA_A, f.hoy);
  expect(await afectadas(NUTRI, 'update mediciones set peso_kg = 71')).toBe(1);
  expect(await filas(PAC_A, 'select peso_kg::float as p from mediciones')).toEqual([{ p: 71 }]);
  await expect(medir(PAC_A, FICHA_A, '2026-01-01')).rejects.toThrow(RLS);
  expect(await afectadas(PAC_A, 'update mediciones set peso_kg = 60')).toBe(0);
  expect(await afectadas(PAC_A, 'delete from mediciones')).toBe(0);
  expect(await afectadas(NUTRI, 'delete from mediciones')).toBe(1);
});
it('nadie más las ve ni las toca', async () => {
  await medir(NUTRI, FICHA_A, f.hoy);
  for (const otro of [PAC_B, NUTRI_2, NUEVO]) {
    expect(await filas(otro, 'select 1 from mediciones')).toEqual([]);
    expect(await afectadas(otro, 'update mediciones set peso_kg = 60')).toBe(0);
    expect(await afectadas(otro, 'delete from mediciones')).toBe(0);
    await expect(medir(otro, FICHA_A, '2026-01-01')).rejects.toThrow(RLS);
  }
  await expect(medir(NUTRI, FICHA_AJENA, f.hoy)).rejects.toThrow(RLS);
  await expect(api(NUTRI, 'update mediciones set paciente_id = $1', [FICHA_B])).rejects.toThrow(SIN_PERMISO);
  await expect(api(null, 'select 1 from mediciones')).rejects.toThrow(SIN_PERMISO);
});
it('una por día, no futura y con algún valor posible', async () => {
  await medir(NUTRI, FICHA_A, f.hoy);
  await expect(medir(NUTRI, FICHA_A, f.hoy)).rejects.toThrow(/duplicate key/);
  await expect(medir(NUTRI, FICHA_A, f.futuro)).rejects.toThrow(RLS);
  await expect(api(NUTRI, 'update mediciones set fecha = $1', [f.futuro])).rejects.toThrow(RLS);
  await expect(medir(NUTRI, FICHA_A, '2026-01-01', null)).rejects.toThrow(/check constraint/);
  await expect(medir(NUTRI, FICHA_A, '2026-01-01', 0)).rejects.toThrow(/check constraint/);
  await expect(medir(NUTRI, FICHA_A, '2026-01-01', 70, { max: 80, min: 90 })).rejects.toThrow(/check constraint/);
});
