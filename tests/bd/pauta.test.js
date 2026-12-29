import { beforeEach, describe, expect, it } from 'vitest';
import {
  FICHA_A, FICHA_AJENA, NUEVO, NUTRI, NUTRI_2, PAC_A, PAC_B, RLS, SIN_PERMISO, prepararBase
} from './personas.js';

const { api, filas, afectadas, real } = prepararBase();

const PAUTA = {
  verdura_min_g: 150, verdura_max_g: 200, aceite_min_g: 10, aceite_max_g: 15,
  proteinas: [
    { categoria_id: 'huevo', raciones: 4 }, { categoria_id: 'carne_blanca', raciones: 3 },
    { categoria_id: 'pescado_blanco', raciones: 2 }, { categoria_id: 'legumbre', raciones: 2 },
    { categoria_id: 'pescado_azul', raciones: 1 }, { categoria_id: 'carne_roja', raciones: 1 },
    { categoria_id: 'queso', raciones: 1 }
  ],
  cantidades: [
    { momento: 'comida', categoria_id: 'legumbre', cantidad: 80, cantidad_cocido: 200, unidad: 'g' },
    { momento: 'cena', categoria_id: 'huevo', cantidad: 2, unidad: 'unidad' }
  ],
  tomas: [
    { toma: 'desayuno', grupo_ca: 'Làctic', grupo_es: 'Lácteo', texto_ca: 'Iogurt', texto_es: 'Yogur' },
    { toma: 'merienda', grupo_ca: 'Fruita', grupo_es: ' ', texto_ca: 'Una peça', texto_es: '' }
  ],
  consejos: [{ texto_ca: 'Beu aigua', texto_es: null }]
};
const TABLAS = ['pautas', 'pauta_proteinas', 'pauta_cantidades', 'pauta_tomas', 'pauta_consejos'];

let f;
beforeEach(async () => {
  [f] = await real(`select date_trunc('week', now() at time zone 'UTC')::date::text as lunes,
    (date_trunc('week', now() at time zone 'UTC')::date + 7)::text as siguiente,
    (date_trunc('week', now() at time zone 'UTC')::date + 8)::text as martes,
    (date_trunc('week', now() at time zone 'UTC')::date - 14)::text as anterior`);
});

const guardar = (usuario, desde, pauta = PAUTA, ficha = FICHA_A) =>
  api(usuario, 'select guardar_pauta($1, $2, $3::jsonb)', [ficha, desde, JSON.stringify(pauta)]);
const cuantas = async (tabla) => (await real(`select count(*)::int as n from ${tabla}`))[0].n;

describe('pauta', () => {
  it('el nutricionista la guarda entera y el paciente la lee', async () => {
    await guardar(NUTRI, f.lunes);
    expect(await filas(PAC_A, 'select vigente_desde::text as d, verdura_min_g, aceite_max_g from pautas'))
      .toEqual([{ d: f.lunes, verdura_min_g: 150, aceite_max_g: 15 }]);
    expect(await filas(PAC_A, 'select sum(raciones)::int as n from pauta_proteinas')).toEqual([{ n: 14 }]);
    expect(await filas(PAC_A, 'select toma, grupo_es, texto_es, orden from pauta_tomas order by orden')).toEqual([
      { toma: 'desayuno', grupo_es: 'Lácteo', texto_es: 'Yogur', orden: 1 },
      { toma: 'merienda', grupo_es: null, texto_es: null, orden: 2 }
    ]);
    expect(await filas(PAC_A, 'select texto_ca from pauta_consejos')).toEqual([{ texto_ca: 'Beu aigua' }]);
  });
  it('lo que falta queda sin definir: no se copia de la otra comida', async () => {
    await guardar(NUTRI, f.lunes);
    expect(await filas(PAC_A, "select 1 from pauta_cantidades where momento = 'cena' and categoria_id = 'legumbre'"))
      .toEqual([]);
  });
  it('guardar el mismo lunes sustituye esa versión; otro lunes crea otra', async () => {
    await guardar(NUTRI, f.lunes);
    await guardar(NUTRI, f.siguiente);
    await guardar(NUTRI, f.siguiente, { ...PAUTA, verdura_min_g: null, cantidades: [], tomas: [], consejos: [] });
    expect(await real('select vigente_desde::text as d, verdura_min_g as v from pautas order by 1'))
      .toEqual([{ d: f.lunes, v: 150 }, { d: f.siguiente, v: null }]);
    expect([await cuantas('pauta_proteinas'), await cuantas('pauta_cantidades'), await cuantas('pauta_tomas')])
      .toEqual([14, 2, 2]);
  });
  it('más de 14 raciones no se guarda, menos sí', async () => {
    const con = (raciones) => ({ ...PAUTA, proteinas: [{ categoria_id: 'huevo', raciones }, { categoria_id: 'queso', raciones: 1 }] });
    await expect(guardar(NUTRI, f.lunes, con(14))).rejects.toThrow('demasiadas_raciones');
    await guardar(NUTRI, f.lunes, con(3));
    expect(await cuantas('pautas')).toBe(1);
  });
  it('rechaza datos imposibles sin dejar nada a medias', async () => {
    const malas = [
      { ...PAUTA, verdura_min_g: 300 },
      { ...PAUTA, proteinas: [{ categoria_id: 'pasta', raciones: 1 }] },
      { ...PAUTA, cantidades: [{ momento: 'comida', cantidad: 80, unidad: 'g' }] },
      { ...PAUTA, cantidades: [{ momento: 'comida', categoria_id: 'huevo', cantidad: 0, unidad: 'g' }] },
      { ...PAUTA, cantidades: [PAUTA.cantidades[0], PAUTA.cantidades[0]] },
      { ...PAUTA, tomas: [{ toma: 'desayuno', grupo_ca: ' ', texto_ca: 'x' }] }
    ];
    for (const mala of malas) await expect(guardar(NUTRI, f.lunes, mala)).rejects.toThrow(/constraint/);
    await expect(guardar(NUTRI, f.lunes, { ...PAUTA, tomas: undefined })).rejects.toThrow('faltan_datos');
    await expect(guardar(NUTRI, f.martes)).rejects.toThrow(/check constraint/);
    for (const tabla of TABLAS) expect(await cuantas(tabla)).toBe(0);
  });
  it('las semanas pasadas no se tocan, tampoco sus partes', async () => {
    await expect(guardar(NUTRI, f.anterior)).rejects.toThrow('semana_pasada');
    const [{ id }] = await real(`insert into pautas (paciente_id, vigente_desde) values ('${FICHA_A}', '${f.anterior}') returning id`);
    await real(`insert into pauta_proteinas values ('${id}', 'huevo', 4)`);
    await expect(api(NUTRI, `insert into pauta_proteinas values ('${id}', 'queso', 1)`)).rejects.toThrow(RLS);
    await expect(api(NUTRI, `insert into pauta_consejos (pauta_id, texto_ca, orden) values ('${id}', 'x', 1)`)).rejects.toThrow(RLS);
    expect(await afectadas(NUTRI, 'delete from pauta_proteinas')).toBe(0);
    expect(await afectadas(NUTRI, 'update pautas set verdura_min_g = 1')).toBe(0);
    expect(await afectadas(NUTRI, 'delete from pautas')).toBe(0);
    await expect(api(NUTRI, 'update pautas set vigente_desde = $1', [f.lunes])).rejects.toThrow(SIN_PERMISO);
  });
  it('quitar una versión futura borra también sus partes', async () => {
    await guardar(NUTRI, f.siguiente);
    expect(await afectadas(NUTRI, 'delete from pautas')).toBe(1);
    for (const tabla of TABLAS) expect(await cuantas(tabla)).toBe(0);
  });
  it('ni el paciente ni otro nutricionista la cambian, y los demás no la leen', async () => {
    await guardar(NUTRI, f.lunes);
    const [{ id }] = await real('select id from pautas');
    for (const otro of [PAC_A, PAC_B, NUTRI_2, NUEVO]) {
      await expect(guardar(otro, f.lunes)).rejects.toThrow('paciente_no_encontrado');
      await expect(api(otro, `insert into pauta_consejos (pauta_id, texto_ca, orden) values ('${id}', 'x', 9)`)).rejects.toThrow(RLS);
      expect(await afectadas(otro, 'update pautas set verdura_min_g = 1')).toBe(0);
      for (const tabla of TABLAS) {
        expect(await afectadas(otro, `delete from ${tabla}`)).toBe(0);
        if (otro !== PAC_A) expect(await filas(otro, `select 1 from ${tabla}`)).toEqual([]);
      }
    }
    await expect(guardar(NUTRI, f.lunes, PAUTA, FICHA_AJENA)).rejects.toThrow('paciente_no_encontrado');
    await expect(guardar(null, f.lunes)).rejects.toThrow(SIN_PERMISO);
  });
  it('no admite un alimento propio de otro nutricionista', async () => {
    await real(`insert into alimentos (id, categoria_id, nombre_ca, nombre_es, nutricionista_id)
      values ('ajeno', 'hidrato', 'Aliè', 'Ajeno', '${NUTRI_2}')`);
    const con = (alimento_id) => ({ ...PAUTA, cantidades: [{ momento: 'comida', alimento_id, cantidad: 80, unidad: 'g' }] });
    await expect(guardar(NUTRI, f.lunes, con('ajeno'))).rejects.toThrow(RLS);
  });
});
