import { expect, it } from 'vitest';
import { FICHA_A, FICHA_B, NUEVO, NUTRI, NUTRI_2, PAC_A, PAC_B, RLS, SIN_PERMISO, prepararBase } from './personas.js';

const { api, filas, afectadas, real } = prepararBase();
const escribir = (usuario, ficha = FICHA_A, texto = 'Puc menjar kiwi?') =>
  api(usuario, 'insert into notas_consulta (paciente_id, texto) values ($1, $2)', [ficha, texto]);

it('el paciente escribe y borra las suyas; no las marca ni cambia el texto', async () => {
  await escribir(PAC_A);
  expect(await filas(PAC_A, 'select texto, tratada from notas_consulta')).toEqual([{ texto: 'Puc menjar kiwi?', tratada: false }]);
  expect(await afectadas(PAC_A, 'update notas_consulta set tratada = true')).toBe(0);
  await expect(api(PAC_A, "update notas_consulta set texto = 'x'")).rejects.toThrow(SIN_PERMISO);
  await expect(api(PAC_A, 'insert into notas_consulta (paciente_id, texto, tratada) values ($1, $2, true)', [FICHA_A, 'x'])).rejects.toThrow(SIN_PERMISO);
  await expect(escribir(PAC_A, FICHA_B)).rejects.toThrow(RLS);
  expect(await afectadas(PAC_A, 'delete from notas_consulta')).toBe(1);
});
it('el nutricionista las lee y las marca; no escribe, cambia ni borra', async () => {
  await escribir(PAC_A);
  expect(await afectadas(NUTRI, 'update notas_consulta set tratada = true')).toBe(1);
  expect(await filas(NUTRI, 'select tratada from notas_consulta')).toEqual([{ tratada: true }]);
  await expect(escribir(NUTRI)).rejects.toThrow(RLS);
  await expect(api(NUTRI, "update notas_consulta set texto = 'x'")).rejects.toThrow(SIN_PERMISO);
  expect(await afectadas(NUTRI, 'delete from notas_consulta')).toBe(0);
});
it('nadie más las ve ni las toca', async () => {
  await escribir(PAC_A);
  for (const otro of [PAC_B, NUTRI_2, NUEVO]) {
    expect(await filas(otro, 'select 1 from notas_consulta')).toEqual([]);
    expect(await afectadas(otro, 'update notas_consulta set tratada = true')).toBe(0);
    expect(await afectadas(otro, 'delete from notas_consulta')).toBe(0);
    await expect(escribir(otro)).rejects.toThrow(RLS);
  }
  for (const sql of ['select 1 from notas_consulta', 'delete from notas_consulta']) await expect(api(null, sql)).rejects.toThrow(SIN_PERMISO);
  await expect(escribir(null)).rejects.toThrow(SIN_PERMISO);
});
it('no admite notas vacías ni larguísimas, y se borran con la ficha', async () => {
  for (const vacia of ['', '  ', '\n\t\n']) await expect(escribir(PAC_A, FICHA_A, vacia)).rejects.toThrow(/check constraint/);
  await expect(escribir(PAC_A, FICHA_A, 'x'.repeat(1001))).rejects.toThrow(/check constraint/);
  await escribir(PAC_A);
  expect(await afectadas(NUTRI, `delete from pacientes where id = '${FICHA_A}'`)).toBe(1);
  expect(await real('select 1 from notas_consulta')).toEqual([]);
});
it('nadie reasigna una nota ni cambia su fecha', async () => {
  await escribir(PAC_A);
  for (const usuario of [PAC_A, NUTRI, NUTRI_2]) {
    for (const cambio of [`paciente_id = '${FICHA_B}'`, 'created_at = now()', 'id = gen_random_uuid()', "tratada = true, texto = 'z'"]) {
      await expect(api(usuario, `update notas_consulta set ${cambio}`)).rejects.toThrow(SIN_PERMISO);
    }
  }
  await expect(api(PAC_A, "insert into notas_consulta (paciente_id, texto, created_at) values ($1, 'x', now())", [FICHA_A])).rejects.toThrow(SIN_PERMISO);
});
it('con la ficha archivada sigue igual; sin cuenta enlazada deja de verlas', async () => {
  await escribir(PAC_A);
  await api(NUTRI, `update pacientes set archivado = true where id = '${FICHA_A}'`);
  await escribir(PAC_A);
  expect(await afectadas(NUTRI, 'update notas_consulta set tratada = true')).toBe(2);
  await real(`update pacientes set usuario_id = null where id = '${FICHA_A}'`);
  expect(await filas(PAC_A, 'select 1 from notas_consulta')).toEqual([]);
});
