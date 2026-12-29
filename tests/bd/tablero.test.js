import { beforeEach, describe, expect, it } from 'vitest';
import {
  FICHA_A, FICHA_B, NUEVO, NUTRI, NUTRI_2, PAC_A, PAC_B, RLS, SIN_PERMISO, prepararBase
} from './personas.js';

const { api, filas, afectadas, real } = prepararBase();

let f;
beforeEach(async () => {
  [f] = await real(`select (now() at time zone 'UTC')::date::text as hoy,
    ((now() at time zone 'UTC')::date + 2)::text as futuro,
    (date_trunc('week', now() at time zone 'UTC')::date - 7)::text as lunes,
    (date_trunc('week', now() at time zone 'UTC')::date + 7)::text as siguiente`);
});
const dia = (lunes, n) => {
  const [a, m, d] = lunes.split('-').map(Number);
  const x = new Date(a, m - 1, d + n);
  return [x.getFullYear(), String(x.getMonth() + 1).padStart(2, '0'), String(x.getDate()).padStart(2, '0')].join('-');
};
const huecos = (lunes, primera = 'pescado_azul') => Array.from({ length: 14 }, (_, i) => ({
  fecha: dia(lunes, Math.floor(i / 2)), momento: i % 2 ? 'cena' : 'comida',
  proteina_id: i === 0 ? primera : null, sugerida_id: null
}));
const guardar = async (usuario, semana, version, lista, comida = null) =>
  (await filas(usuario, 'select guardar_tablero($1, $2, $3::jsonb, $4::jsonb) as v',
    [semana, version, JSON.stringify(lista), comida && JSON.stringify(comida)]))[0].v;
const cuantas = async (tabla) => (await real(`select count(*)::int as n from ${tabla}`))[0].n;

describe('tablero y comidas', () => {
  it('el ejemplo del lunes: tocaba pescado azul, se come huevo, y se deshace', async () => {
    const comida = { fecha: f.lunes, momento: 'comida', proteina_id: 'huevo' };
    expect(await guardar(PAC_A, f.lunes, 0, huecos(f.lunes), comida)).toBe(1);
    expect(await filas(PAC_A, `select h.proteina_id as tocaba, c.proteina_id as comida, c.raciones_verdura as v
      from comidas c join tablero_huecos h using (paciente_id, fecha, momento)`))
      .toEqual([{ tocaba: 'pescado_azul', comida: 'huevo', v: null }]);
    expect(await guardar(PAC_A, f.lunes, 1, huecos(f.lunes), { fecha: f.lunes, momento: 'comida', borrar: true })).toBe(2);
    expect(await cuantas('comidas')).toBe(0);
    expect(await cuantas('tablero_huecos')).toBe(14);
  });
  it('corregir una comida la sustituye, con su detalle', async () => {
    const base = { fecha: f.lunes, momento: 'cena', proteina_id: 'huevo' };
    await guardar(PAC_A, f.lunes, 0, huecos(f.lunes), base);
    await guardar(PAC_A, f.lunes, 1, huecos(f.lunes), {
      ...base, cantidad_proteina: 2, unidad_proteina: 'unidad', verdura_g: 200, raciones_verdura: 1, nota: 'Truita'
    });
    expect(await filas(PAC_A, 'select cantidad_proteina::float as c, raciones_verdura as v, nota from comidas'))
      .toEqual([{ c: 2, v: 1, nota: 'Truita' }]);
  });
  it('un tablero guardado desde otro dispositivo no se pisa', async () => {
    await guardar(PAC_A, f.lunes, 0, huecos(f.lunes));
    await expect(guardar(PAC_A, f.lunes, 0, huecos(f.lunes, 'queso'))).rejects.toThrow('tablero_cambiado');
    await guardar(PAC_A, f.lunes, 1, huecos(f.lunes, 'huevo'));
    await expect(guardar(PAC_A, f.lunes, 1, huecos(f.lunes, 'queso'))).rejects.toThrow('tablero_cambiado');
    expect(await real('select proteina_id from tablero_huecos where proteina_id is not null')).toEqual([{ proteina_id: 'huevo' }]);
  });
  it('se ordena una semana futura, pero no se registran sus comidas', async () => {
    await guardar(PAC_A, f.siguiente, 0, huecos(f.siguiente));
    await expect(guardar(PAC_A, f.siguiente, 1, huecos(f.siguiente),
      { fecha: dia(f.siguiente, 6), momento: 'comida', proteina_id: 'huevo' })).rejects.toThrow(RLS);
    await expect(api(PAC_A, `insert into comidas (paciente_id, fecha, momento) values ('${FICHA_A}', '${f.futuro}', 'cena')`))
      .rejects.toThrow(RLS);
    expect(await real('select version from tablero_semanas')).toEqual([{ version: 1 }]);
  });
  it('solo admite los 14 huecos de esa semana', async () => {
    const lista = huecos(f.lunes);
    const malas = [
      lista.slice(1), [...lista, lista[0]], [...lista.slice(1), lista[1]],
      lista.map((h, i) => (i ? h : { ...h, fecha: dia(f.lunes, 7) })), lista.map((h, i) => (i ? h : { ...h, momento: 'merienda' })),
      {}
    ];
    for (const mala of malas) await expect(guardar(PAC_A, f.lunes, 0, mala)).rejects.toThrow('tablero_no_valido');
    await expect(guardar(PAC_A, f.lunes, 0, lista, { fecha: f.siguiente, momento: 'cena' })).rejects.toThrow('tablero_no_valido');
    await expect(guardar(PAC_A, f.lunes, 0, lista, { momento: 'cena' })).rejects.toThrow('tablero_no_valido');
    await expect(guardar(PAC_A, f.lunes, 0, huecos(f.lunes, 'pasta'))).rejects.toThrow(/check constraint/);
    await expect(guardar(PAC_A, dia(f.lunes, 1), 0, huecos(dia(f.lunes, 1)))).rejects.toThrow(/check constraint/);
    expect(await cuantas('tablero_semanas')).toBe(0);
  });
  it('un paciente no ve ni toca lo de otro', async () => {
    await guardar(PAC_B, f.lunes, 0, huecos(f.lunes), { fecha: f.lunes, momento: 'comida', proteina_id: 'huevo' });
    for (const tabla of ['tablero_semanas', 'tablero_huecos', 'comidas']) {
      expect(await filas(PAC_A, `select 1 from ${tabla}`)).toEqual([]);
      expect(await afectadas(PAC_A, `delete from ${tabla}`)).toBe(0);
    }
    expect(await afectadas(PAC_A, "update comidas set nota = 'x'")).toBe(0);
    await expect(api(PAC_A, `insert into tablero_semanas (paciente_id, semana) values ('${FICHA_B}', '${f.siguiente}')`)).rejects.toThrow(RLS);
    await expect(api(PAC_A, `insert into comidas (paciente_id, fecha, momento) values ('${FICHA_B}', '${f.hoy}', 'cena')`)).rejects.toThrow(RLS);
    await expect(api(PAC_A, 'update comidas set paciente_id = $1', [FICHA_B])).rejects.toThrow(SIN_PERMISO);
  });
  it('el nutricionista lee, pero no escribe; los demás, nada', async () => {
    await guardar(PAC_A, f.lunes, 0, huecos(f.lunes), { fecha: f.lunes, momento: 'comida', proteina_id: 'huevo' });
    for (const tabla of ['tablero_semanas', 'tablero_huecos', 'comidas']) {
      expect(await filas(NUTRI, `select 1 from ${tabla} limit 1`)).toHaveLength(1);
      expect(await filas(NUTRI_2, `select 1 from ${tabla}`)).toEqual([]);
      expect(await afectadas(NUTRI, `delete from ${tabla}`)).toBe(0);
      await expect(api(null, `select 1 from ${tabla}`)).rejects.toThrow(SIN_PERMISO);
    }
    expect(await afectadas(NUTRI, "update comidas set nota = 'x'")).toBe(0);
    await expect(api(NUTRI, `insert into comidas (paciente_id, fecha, momento) values ('${FICHA_A}', '${f.hoy}', 'cena')`)).rejects.toThrow(RLS);
    for (const otro of [NUTRI, NUEVO]) {
      await expect(guardar(otro, f.lunes, 1, huecos(f.lunes))).rejects.toThrow('paciente_no_encontrado');
    }
    await expect(guardar(null, f.lunes, 1, huecos(f.lunes))).rejects.toThrow(SIN_PERMISO);
  });
});
