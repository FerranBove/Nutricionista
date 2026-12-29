import { beforeEach, describe, expect, it } from 'vitest';
import { PLANTILLA_OBJETIVOS } from '../../src/dominio/objetivos.js';
import {
  FICHA_A, FICHA_AJENA, FICHA_B, NUEVO, NUTRI, NUTRI_2, PAC_A, PAC_B, RLS, SIN_PERMISO, prepararBase
} from './personas.js';

const { api, filas, afectadas, real } = prepararBase();

let f; // fechas de la base de datos
beforeEach(async () => {
  [f] = await real(`select
    (now() at time zone 'UTC')::date::text as hoy,
    ((now() at time zone 'UTC')::date - 400)::text as pasado,
    ((now() at time zone 'UTC')::date + 2)::text as futuro,
    date_trunc('week', now() at time zone 'UTC')::date::text as lunes,
    (date_trunc('week', now() at time zone 'UTC')::date + 7)::text as siguiente,
    (date_trunc('week', now() at time zone 'UTC')::date - 14)::text as anterior`);
});

const guardar = (usuario, ficha, desde, objetivos = PLANTILLA_OBJETIVOS) =>
  api(usuario, 'select guardar_objetivos($1, $2, $3::jsonb)', [ficha, desde, JSON.stringify(objetivos)]);
const apuntar = (usuario, ficha, fecha, tipo, valor) =>
  api(usuario, `insert into registros_diarios (paciente_id, fecha, tipo_id, valor) values ($1, $2, $3, $4)
    on conflict (paciente_id, fecha, tipo_id) do update set valor = excluded.valor`, [ficha, fecha, tipo, valor]);

describe('objetivos', () => {
  it('el nutricionista guarda la plantilla y el paciente la lee', async () => {
    await guardar(NUTRI, FICHA_A, f.lunes);
    const leidos = await filas(PAC_A, `select tipo_id, activo, sentido, periodo, metrica, valor, umbral_diario
      from objetivos order by array_position($1::text[], tipo_id)`, [PLANTILLA_OBJETIVOS.map((o) => o.tipo_id)]);
    expect(leidos).toEqual(PLANTILLA_OBJETIVOS);
  });
  it('guardar otra vez el mismo lunes sustituye esa versión y conserva las demás', async () => {
    await guardar(NUTRI, FICHA_A, f.lunes);
    await guardar(NUTRI, FICHA_A, f.siguiente);
    await guardar(NUTRI, FICHA_A, f.siguiente, PLANTILLA_OBJETIVOS.map((o) => ({ ...o, activo: false })));
    expect(await real('select vigente_desde::text as d, activo, count(*)::int as n from objetivos group by 1, 2 order by 1'))
      .toEqual([{ d: f.lunes, activo: true, n: 9 }, { d: f.siguiente, activo: false, n: 9 }]);
  });
  it('no se pueden crear ni quitar versiones de semanas pasadas', async () => {
    await expect(guardar(NUTRI, FICHA_A, f.anterior)).rejects.toThrow('semana_pasada');
    const insertar = `insert into objetivos (paciente_id, tipo_id, vigente_desde, sentido, periodo, metrica, valor)
      values ('${FICHA_A}', 'fruta', '${f.anterior}', 'min', 'dia', 'suma', 1)`;
    await expect(api(NUTRI, insertar)).rejects.toThrow(RLS);
    await real(insertar);
    expect(await afectadas(NUTRI, 'delete from objetivos')).toBe(0);
    await expect(api(NUTRI, 'update objetivos set valor = 5')).rejects.toThrow(SIN_PERMISO);
  });
  it('solo empiezan en lunes y no se guardan a medias', async () => {
    const [{ martes }] = await real('select ($1::date + 1)::text as martes', [f.siguiente]);
    await expect(guardar(NUTRI, FICHA_A, martes)).rejects.toThrow(/check constraint/);
    await expect(guardar(NUTRI, FICHA_A, f.lunes, PLANTILLA_OBJETIVOS.slice(1))).rejects.toThrow('faltan_datos');
    await expect(guardar(NUTRI, FICHA_A, f.lunes, [...PLANTILLA_OBJETIVOS, PLANTILLA_OBJETIVOS[0]])).rejects.toThrow(/duplicate/);
    await guardar(NUTRI, FICHA_A, f.lunes);
    const malos = PLANTILLA_OBJETIVOS.map((o) => (o.tipo_id === 'cardio' ? { ...o, umbral_diario: null } : o));
    await expect(guardar(NUTRI, FICHA_A, f.lunes, malos)).rejects.toThrow(/check constraint/);
    expect(await real('select count(*)::int as n from objetivos')).toEqual([{ n: 9 }]);
  });
  it('ni el paciente ni otro nutricionista los cambian', async () => {
    await guardar(NUTRI, FICHA_A, f.lunes);
    for (const otro of [PAC_A, PAC_B, NUTRI_2, NUEVO]) {
      await expect(guardar(otro, FICHA_A, f.lunes)).rejects.toThrow('paciente_no_encontrado');
      expect(await afectadas(otro, 'delete from objetivos')).toBe(0);
      if (otro !== PAC_A) expect(await filas(otro, 'select 1 from objetivos')).toEqual([]);
    }
    await expect(guardar(NUTRI, FICHA_AJENA, f.lunes)).rejects.toThrow('paciente_no_encontrado');
    await expect(guardar(null, FICHA_A, f.lunes)).rejects.toThrow(SIN_PERMISO);
  });
});

describe('registros diarios', () => {
  it('el paciente apunta, corrige y vacía, hoy y en el pasado', async () => {
    await apuntar(PAC_A, FICHA_A, f.hoy, 'fruta', 1);
    await apuntar(PAC_A, FICHA_A, f.hoy, 'fruta', 0);
    await apuntar(PAC_A, FICHA_A, f.pasado, 'cardio', 45);
    expect(await filas(PAC_A, 'select tipo_id, valor from registros_diarios order by fecha desc'))
      .toEqual([{ tipo_id: 'fruta', valor: 0 }, { tipo_id: 'cardio', valor: 45 }]);
    expect(await afectadas(PAC_A, "delete from registros_diarios where tipo_id = 'cardio'")).toBe(1);
  });
  it('no se apunta en el futuro, ni moviendo un registro', async () => {
    await expect(apuntar(PAC_A, FICHA_A, f.futuro, 'fruta', 1)).rejects.toThrow(RLS);
    await apuntar(PAC_A, FICHA_A, f.hoy, 'fruta', 1);
    await expect(api(PAC_A, 'update registros_diarios set fecha = $1', [f.futuro])).rejects.toThrow(RLS);
  });
  it('rechaza valores imposibles', async () => {
    await expect(apuntar(PAC_A, FICHA_A, f.hoy, 'fruta', -1)).rejects.toThrow(/check constraint/);
    await expect(apuntar(PAC_A, FICHA_A, f.hoy, 'cardio', 1441)).rejects.toThrow(/check constraint/);
    await expect(apuntar(PAC_A, FICHA_A, f.hoy, 'fuerza', 2)).rejects.toThrow(/check constraint/);
    await expect(apuntar(PAC_A, FICHA_A, f.hoy, 'inventado', 1)).rejects.toThrow(/foreign key/);
  });
  it('un paciente no lee ni escribe lo de otro', async () => {
    await apuntar(PAC_B, FICHA_B, f.hoy, 'fruta', 1);
    expect(await filas(PAC_A, 'select 1 from registros_diarios')).toEqual([]);
    await expect(apuntar(PAC_A, FICHA_B, f.hoy, 'verdura', 1)).rejects.toThrow(RLS);
    expect(await afectadas(PAC_A, 'update registros_diarios set valor = 9')).toBe(0);
    expect(await afectadas(PAC_A, 'delete from registros_diarios')).toBe(0);
    await apuntar(PAC_A, FICHA_A, f.hoy, 'fruta', 1);
    await expect(api(PAC_A, 'update registros_diarios set paciente_id = $1', [FICHA_B])).rejects.toThrow(RLS);
  });
  it('el nutricionista los lee, pero no los modifica; otro no los ve', async () => {
    await apuntar(PAC_A, FICHA_A, f.hoy, 'fruta', 1);
    expect(await filas(NUTRI, 'select valor from registros_diarios')).toEqual([{ valor: 1 }]);
    await expect(apuntar(NUTRI, FICHA_A, f.hoy, 'verdura', 1)).rejects.toThrow(RLS);
    expect(await afectadas(NUTRI, 'update registros_diarios set valor = 9')).toBe(0);
    expect(await afectadas(NUTRI, 'delete from registros_diarios')).toBe(0);
    expect(await filas(NUTRI_2, 'select 1 from registros_diarios')).toEqual([]);
    await expect(api(null, 'select 1 from registros_diarios')).rejects.toThrow(SIN_PERMISO);
  });
});
