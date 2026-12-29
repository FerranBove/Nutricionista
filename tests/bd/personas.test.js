import { createHash } from 'node:crypto';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { crearToken, hashToken } from '../../src/dominio/enlaces.js';
import { aFormulario, aParametros, formularioVacio } from '../../src/dominio/pacientes.js';
import { como, crearBase } from './base.js';

const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const NUTRI = uuid(1);
const NUTRI_2 = uuid(2);
const PAC_A = uuid(11);
const PAC_B = uuid(12);
const NUEVO = uuid(21); // cuenta registrada, sin perfil
const FICHA_A = uuid(101);
const FICHA_B = uuid(102);
const FICHA_LIBRE = uuid(103); // de NUTRI, sin cuenta enlazada
const FICHA_AJENA = uuid(104); // de NUTRI_2, sin cuenta enlazada

const hash = (token) => createHash('sha256').update(token).digest('hex');
const NO_VALIDA = /^invitacion_no_valida$/;
const SIN_PERMISO = /permission denied/;
const RLS = /row-level security/;

let db;
beforeAll(async () => {
  db = await crearBase();
  await db.exec(`
    insert into auth.users (id, email) values
      ('${NUTRI}', 'n1@example.com'), ('${NUTRI_2}', 'n2@example.com'),
      ('${PAC_A}', 'a@example.com'), ('${PAC_B}', 'b@example.com'), ('${NUEVO}', 'nuevo@example.com');
    insert into perfiles (id, rol, nombre) values
      ('${NUTRI}', 'nutricionista', 'Nutri 1'), ('${NUTRI_2}', 'nutricionista', 'Nutri 2'),
      ('${PAC_A}', 'paciente', 'A'), ('${PAC_B}', 'paciente', 'B');
    insert into pacientes (id, nutricionista_id, usuario_id, nombre) values
      ('${FICHA_A}', '${NUTRI}', '${PAC_A}', 'A'), ('${FICHA_B}', '${NUTRI}', '${PAC_B}', 'B'),
      ('${FICHA_LIBRE}', '${NUTRI}', null, 'Lliure'), ('${FICHA_AJENA}', '${NUTRI_2}', null, 'Aliena');
    insert into notas_privadas (paciente_id, texto) values ('${FICHA_A}', 'secreto'), ('${FICHA_AJENA}', 'ajeno');
    insert into paciente_alergenos values ('${FICHA_A}', 'gluten'), ('${FICHA_B}', 'soja'), ('${FICHA_AJENA}', 'leche');
    insert into paciente_alimentos values ('${FICHA_A}', 'pollo', 'no_gusta'), ('${FICHA_B}', 'kiwi', 'alergia');
    insert into alimentos (id, categoria_id, nombre_ca, nutricionista_id) values
      ('propio_1', 'otro', 'Propi 1', '${NUTRI}'), ('propio_2', 'otro', 'Propi 2', '${NUTRI_2}');
    insert into alimento_alergenos values ('propio_2', 'soja');
  `);
}, 60_000);

// Cada test parte de los mismos datos
beforeEach(() => db.exec('begin'));
afterEach(() => db.exec('rollback'));

const api = (usuario, sql, parametros) => como(db, usuario, sql, parametros);
const filas = async (usuario, sql, p) => (await api(usuario, sql, p)).rows;
const real = async (sql, p) => (await db.query(sql, p)).rows; // sin RLS

const FICHA = {
  p_id: null, p_nombre: 'Prova', p_apellidos: 'Fictícia', p_fecha_nacimiento: '1990-05-01', p_altura_cm: 170.5,
  p_telefono: '', p_trabajo: '', p_deporte: '', p_dias_taper: [1, 3], p_otras_alergias: '',
  p_alergenos: [], p_alimentos_alergia: [], p_alimentos_no_gusta: [], p_notas_privadas: ''
};
async function guardar(usuario, cambios) {
  const datos = { ...FICHA, ...cambios };
  const claves = Object.keys(datos);
  const sql = `select guardar_ficha(${claves.map((k, i) => `${k} => $${i + 1}`).join(', ')}) as id`;
  return (await filas(usuario, sql, Object.values(datos)))[0].id;
}
const invitar = (usuario, ficha, token) =>
  api(usuario, 'select crear_invitacion($1, $2)', [ficha, hash(token)]);
const aceptar = (usuario, token) => api(usuario, 'select aceptar_invitacion($1)', [token]);

describe('sin sesión o sin invitación', () => {
  const TABLAS = [
    'perfiles', 'pacientes', 'notas_privadas', 'paciente_alergenos', 'paciente_alimentos',
    'categorias_alimento', 'alergenos', 'alimentos', 'alimento_alergenos', 'tipos_registro'
  ];
  it.each([...TABLAS, 'invitaciones'])('anon no lee %s', async (tabla) => {
    await expect(api(null, `select 1 from ${tabla}`)).rejects.toThrow(SIN_PERMISO);
  });
  it('anon no ejecuta funciones', async () => {
    await expect(aceptar(null, 'x')).rejects.toThrow(SIN_PERMISO);
    await expect(guardar(null, {})).rejects.toThrow(SIN_PERMISO);
    await expect(invitar(null, FICHA_LIBRE, 'x')).rejects.toThrow(SIN_PERMISO);
  });
  it.each(TABLAS)('una cuenta sin perfil no ve nada en %s', async (tabla) => {
    expect(await filas(NUEVO, `select * from ${tabla}`)).toEqual([]);
  });
  it('una cuenta sin perfil no puede crearse uno ni dar de alta pacientes', async () => {
    await expect(api(NUEVO, `insert into perfiles (id, rol, nombre) values ('${NUEVO}', 'nutricionista', 'X')`))
      .rejects.toThrow(SIN_PERMISO);
    await expect(guardar(NUEVO, {})).rejects.toThrow();
    await expect(api(NUEVO, "insert into pacientes (nombre) values ('X')")).rejects.toThrow(RLS);
  });
});

describe('paciente', () => {
  it('lee solo su ficha, su perfil, sus alergias y sus gustos', async () => {
    expect(await filas(PAC_A, 'select id from pacientes')).toEqual([{ id: FICHA_A }]);
    expect(await filas(PAC_A, 'select id from perfiles')).toEqual([{ id: PAC_A }]);
    expect(await filas(PAC_A, 'select alergeno_id from paciente_alergenos')).toEqual([{ alergeno_id: 'gluten' }]);
    expect(await filas(PAC_A, 'select alimento_id from paciente_alimentos')).toEqual([{ alimento_id: 'pollo' }]);
  });
  it('no ve notas privadas ni invitaciones', async () => {
    await invitar(NUTRI, FICHA_LIBRE, 'x');
    expect(await filas(PAC_A, 'select * from notas_privadas')).toEqual([]);
    expect(await filas(PAC_A, 'select id from invitaciones')).toEqual([]);
  });
  it('cambia su nombre y su idioma, pero no su rol ni el perfil de otro', async () => {
    expect((await api(PAC_A, "update perfiles set idioma = 'es', nombre = 'Nou'")).afectadas).toBe(1);
    expect(await real('select idioma from perfiles where id = $1', [PAC_B])).toEqual([{ idioma: 'ca' }]);
    await expect(api(PAC_A, "update perfiles set rol = 'nutricionista'")).rejects.toThrow(SIN_PERMISO);
  });
  it('no modifica ni borra ninguna ficha, ni la suya', async () => {
    expect((await api(PAC_A, "update pacientes set otras_alergias = 'cap'")).afectadas).toBe(0);
    expect((await api(PAC_A, 'delete from pacientes')).afectadas).toBe(0);
    await expect(guardar(PAC_A, { p_id: FICHA_A })).rejects.toThrow('paciente_no_encontrado');
    await expect(guardar(PAC_A, { p_id: FICHA_B })).rejects.toThrow('paciente_no_encontrado');
  });
  it('no toca alergias, gustos ni notas', async () => {
    expect((await api(PAC_A, 'delete from paciente_alergenos')).afectadas).toBe(0);
    expect((await api(PAC_A, 'delete from paciente_alimentos')).afectadas).toBe(0);
    for (const ficha of [FICHA_A, FICHA_B]) {
      await expect(api(PAC_A, `insert into paciente_alergenos values ('${ficha}', 'apio')`)).rejects.toThrow(RLS);
      await expect(api(PAC_A, `insert into paciente_alimentos values ('${ficha}', 'pera', 'alergia')`))
        .rejects.toThrow(RLS);
    }
    await expect(api(PAC_A, `insert into notas_privadas (paciente_id, texto) values ('${FICHA_B}', 'x')`))
      .rejects.toThrow(RLS);
  });
  it('no da de alta pacientes ni invita', async () => {
    await expect(guardar(PAC_A, {})).rejects.toThrow(RLS);
    await expect(invitar(PAC_A, FICHA_A, 'x')).rejects.toThrow('paciente_no_invitable');
    await expect(api(PAC_A, 'insert into invitaciones (paciente_id, token_hash) values ($1, $2)', [FICHA_LIBRE, hash('x')]))
      .rejects.toThrow(RLS);
  });
  it('lee los alimentos comunes y los de su nutricionista, no los de otro', async () => {
    const ids = (await filas(PAC_A, 'select id from alimentos')).map((f) => f.id);
    expect(ids).toEqual(expect.arrayContaining(['pollo', 'propio_1']));
    expect(ids).not.toContain('propio_2');
    expect(await filas(PAC_A, "select * from alimento_alergenos where alimento_id = 'propio_2'")).toEqual([]);
    // Desde la fase 6 hay permiso para los propios: RLS deja sin efecto lo demás
    expect((await api(PAC_A, "update alimentos set nombre_ca = 'X'")).afectadas).toBe(0);
    expect(await real("select 1 from alimentos where nombre_ca = 'X'")).toEqual([]);
    await expect(api(PAC_A, "insert into alimentos (categoria_id, nombre_ca) values ('otro', 'X')")).rejects.toThrow(RLS);
  });
});

describe('nutricionista', () => {
  it('ve solo lo de sus pacientes', async () => {
    expect((await filas(NUTRI, 'select id from pacientes order by id')).map((f) => f.id))
      .toEqual([FICHA_A, FICHA_B, FICHA_LIBRE]);
    expect(await filas(NUTRI, 'select texto from notas_privadas')).toEqual([{ texto: 'secreto' }]);
    expect(await filas(NUTRI_2, 'select alergeno_id from paciente_alergenos')).toEqual([{ alergeno_id: 'leche' }]);
  });
  it('no toca los pacientes de otro', async () => {
    await expect(guardar(NUTRI, { p_id: FICHA_AJENA })).rejects.toThrow('paciente_no_encontrado');
    expect((await api(NUTRI, 'delete from pacientes where id = $1', [FICHA_AJENA])).afectadas).toBe(0);
    expect((await api(NUTRI, "update notas_privadas set texto = 'x' where paciente_id = $1", [FICHA_AJENA])).afectadas).toBe(0);
    await expect(api(NUTRI, `insert into paciente_alergenos values ('${FICHA_AJENA}', 'apio')`)).rejects.toThrow(RLS);
    await expect(invitar(NUTRI, FICHA_AJENA, 'x')).rejects.toThrow('paciente_no_invitable');
  });
  it('no asigna a mano el nutricionista ni la cuenta de una ficha', async () => {
    await expect(api(NUTRI, `insert into pacientes (nombre, nutricionista_id) values ('X', '${NUTRI_2}')`))
      .rejects.toThrow(SIN_PERMISO);
    await expect(api(NUTRI, `update pacientes set nutricionista_id = '${NUTRI_2}'`)).rejects.toThrow(SIN_PERMISO);
    await expect(api(NUTRI, `update pacientes set usuario_id = '${NUEVO}'`)).rejects.toThrow(SIN_PERMISO);
  });
  it('archiva sin quitar el acceso al paciente', async () => {
    await api(NUTRI, 'update pacientes set archivado = true where id = $1', [FICHA_A]);
    expect(await filas(PAC_A, 'select archivado from pacientes')).toEqual([{ archivado: true }]);
  });
  it('al borrar un paciente se van sus datos, y la cuenta queda sin ficha', async () => {
    expect((await api(NUTRI, 'delete from pacientes where id = $1', [FICHA_A])).afectadas).toBe(1);
    for (const tabla of ['notas_privadas', 'paciente_alergenos', 'paciente_alimentos', 'invitaciones']) {
      expect(await real(`select 1 from ${tabla} where paciente_id = $1`, [FICHA_A]), tabla).toEqual([]);
    }
    expect(await filas(PAC_A, 'select id from pacientes')).toEqual([]);
    expect(await filas(PAC_A, 'select rol from perfiles')).toEqual([{ rol: 'paciente' }]);
  });
});

describe('guardar_ficha', () => {
  it('crea la ficha completa con el nutricionista de la sesión', async () => {
    const id = await guardar(NUTRI, {
      p_nombre: '  Prova ', p_otras_alergias: 'Àcid benzoic', p_alergenos: ['gluten', 'gluten', 'leche'],
      p_alimentos_alergia: ['kiwi'], p_alimentos_no_gusta: ['pollo', 'propio_1'], p_notas_privadas: 'nota'
    });
    expect(await real('select nutricionista_id, usuario_id, nombre, otras_alergias, dias_taper from pacientes where id = $1', [id]))
      .toEqual([{
        nutricionista_id: NUTRI, usuario_id: null, nombre: 'Prova', otras_alergias: 'Àcid benzoic', dias_taper: [1, 3]
      }]);
    expect(await real('select alergeno_id from paciente_alergenos where paciente_id = $1 order by 1', [id]))
      .toEqual([{ alergeno_id: 'gluten' }, { alergeno_id: 'leche' }]);
    expect(await real('select alimento_id, motivo from paciente_alimentos where paciente_id = $1 order by 1', [id])).toEqual([
      { alimento_id: 'kiwi', motivo: 'alergia' },
      { alimento_id: 'pollo', motivo: 'no_gusta' },
      { alimento_id: 'propio_1', motivo: 'no_gusta' }
    ]);
    expect(await real('select texto from notas_privadas where paciente_id = $1', [id])).toEqual([{ texto: 'nota' }]);
  });
  it('al modificar sustituye las listas y conserva la cuenta enlazada', async () => {
    expect(await guardar(NUTRI, { p_id: FICHA_A, p_alergenos: ['apio'], p_notas_privadas: 'nueva' })).toBe(FICHA_A);
    expect(await real('select alergeno_id from paciente_alergenos where paciente_id = $1', [FICHA_A]))
      .toEqual([{ alergeno_id: 'apio' }]);
    expect(await real('select usuario_id from pacientes where id = $1', [FICHA_A])).toEqual([{ usuario_id: PAC_A }]);
    expect(await real('select texto from notas_privadas where paciente_id = $1', [FICHA_A])).toEqual([{ texto: 'nueva' }]);
  });
  it.each(['p_otras_alergias', 'p_alergenos', 'p_alimentos_alergia', 'p_alimentos_no_gusta', 'p_notas_privadas'])(
    'si falta %s da error y no borra nada', async (campo) => {
      await expect(guardar(NUTRI, { p_id: FICHA_A, [campo]: null })).rejects.toThrow('faltan_datos');
      expect(await real('select alergeno_id from paciente_alergenos where paciente_id = $1', [FICHA_A]))
        .toEqual([{ alergeno_id: 'gluten' }]);
    });
  it('si algo falla no guarda nada a medias', async () => {
    await expect(guardar(NUTRI, { p_id: FICHA_A, p_nombre: 'Canviat', p_alergenos: ['no_existe'] })).rejects.toThrow();
    expect(await real('select nombre from pacientes where id = $1', [FICHA_A])).toEqual([{ nombre: 'A' }]);
  });
  it('rechaza datos incorrectos', async () => {
    await expect(guardar(NUTRI, { p_nombre: '  ' })).rejects.toThrow();
    await expect(guardar(NUTRI, { p_dias_taper: [8] })).rejects.toThrow();
    await expect(guardar(NUTRI, { p_altura_cm: 1.7 })).rejects.toThrow();
    await expect(guardar(NUTRI, { p_alimentos_alergia: ['kiwi'], p_alimentos_no_gusta: ['kiwi'] })).rejects.toThrow(/duplicate/);
    await expect(guardar(NUTRI, { p_alimentos_alergia: ['propio_2'] })).rejects.toThrow(RLS);
  });
});

describe('la web encaja con las funciones SQL', () => {
  it('los parámetros del formulario son los de guardar_ficha', async () => {
    const id = await guardar(NUTRI, aParametros(null, { ...formularioVacio(), nombre: 'Web', alergenos: ['apio'] }));
    const [fila] = await real('select * from pacientes where id = $1', [id]);
    const f = aFormulario({ ...fila, paciente_alergenos: [], paciente_alimentos: [], notas_privadas: { texto: 'n' } });
    expect(f).toMatchObject({ nombre: 'Web', notas_privadas: 'n', altura_cm: '' });
    expect(await guardar(NUTRI, aParametros(id, f))).toBe(id);
  });
  it('el hash que calcula el navegador es el que comprueba la base de datos', async () => {
    const token = crearToken();
    await api(NUTRI, 'select crear_invitacion($1, $2)', [FICHA_LIBRE, await hashToken(token)]);
    await aceptar(NUEVO, token);
    expect(await filas(NUEVO, 'select id from pacientes')).toEqual([{ id: FICHA_LIBRE }]);
  });
});

describe('invitaciones', () => {
  it('una cuenta nueva acepta y pasa a ver su ficha', async () => {
    await invitar(NUTRI, FICHA_LIBRE, 'token');
    await aceptar(NUEVO, 'token');
    expect(await filas(NUEVO, 'select id from pacientes')).toEqual([{ id: FICHA_LIBRE }]);
    expect(await filas(NUEVO, 'select rol, nombre from perfiles')).toEqual([{ rol: 'paciente', nombre: 'Lliure' }]);
    expect(await real('select usada_at is not null as usada from invitaciones')).toEqual([{ usada: true }]);
  });
  it('sirve para una cuenta que ya es paciente pero no tiene ficha, y conserva su perfil', async () => {
    await api(PAC_A, "update perfiles set nombre = 'Meu', idioma = 'es'");
    await api(NUTRI, 'delete from pacientes where id = $1', [FICHA_A]);
    await invitar(NUTRI, FICHA_LIBRE, 'token');
    await aceptar(PAC_A, 'token');
    expect(await filas(PAC_A, 'select id from pacientes')).toEqual([{ id: FICHA_LIBRE }]);
    expect(await filas(PAC_A, 'select nombre, idioma, rol from perfiles'))
      .toEqual([{ nombre: 'Meu', idioma: 'es', rol: 'paciente' }]);
  });

  const FALLOS = {
    'token desconocido': async () => aceptar(NUEVO, 'otro'),
    'token nulo': async () => aceptar(NUEVO, null),
    'el hash en lugar del token': async () => aceptar(NUEVO, hash('token')),
    usada: async () => {
      await aceptar(NUEVO, 'token');
      return aceptar(NUEVO, 'token');
    },
    'usada por otra cuenta': async () => {
      await aceptar(NUEVO, 'token');
      await db.query('delete from pacientes where id = $1', [FICHA_A]);
      return aceptar(PAC_A, 'token');
    },
    'usada, y después se borró la cuenta que la usó': async () => {
      await aceptar(NUEVO, 'token');
      await db.query('delete from auth.users where id = $1', [NUEVO]);
      expect(await real('select usuario_id from pacientes where id = $1', [FICHA_LIBRE])).toEqual([{ usuario_id: null }]);
      await db.query('delete from pacientes where id = $1', [FICHA_A]);
      return aceptar(PAC_A, 'token');
    },
    anulada: async () => {
      await api(NUTRI, 'update invitaciones set anulada_at = now()');
      return aceptar(NUEVO, 'token');
    },
    'sustituida por otra': async () => {
      await invitar(NUTRI, FICHA_LIBRE, 'token 2');
      return aceptar(NUEVO, 'token');
    },
    caducada: async () => {
      await db.exec("update invitaciones set caduca_at = now() - interval '1 second'");
      return aceptar(NUEVO, 'token');
    },
    'ficha ya enlazada': async () => {
      await db.query('delete from pacientes where id = $1', [FICHA_A]);
      await db.query('update pacientes set usuario_id = $1 where id = $2', [PAC_A, FICHA_LIBRE]);
      return aceptar(NUEVO, 'token');
    },
    'paciente que ya tiene ficha': async () => aceptar(PAC_A, 'token'),
    nutricionista: async () => aceptar(NUTRI_2, 'token'),
    'sesión sin usuario': async () => {
      // Rol authenticated, pero sin auth.uid()
      await db.exec('savepoint s; set local role authenticated');
      try {
        await db.query("select aceptar_invitacion('token')");
      } finally {
        await db.exec('rollback to savepoint s');
      }
    }
  };
  it.each(Object.entries(FALLOS))('mismo error genérico: %s', async (_, intento) => {
    await invitar(NUTRI, FICHA_LIBRE, 'token');
    const error = await intento().then(() => null, (e) => e);
    expect(error?.message).toMatch(NO_VALIDA);
    expect(error.code).toBe('P0001');
    expect(error.detail ?? null).toBeNull();
    expect(await real("select id from perfiles where rol = 'nutricionista' order by id"))
      .toEqual([{ id: NUTRI }, { id: NUTRI_2 }]);
  });
  it('un intento fallido no crea perfil ni gasta la invitación', async () => {
    await invitar(NUTRI, FICHA_LIBRE, 'token');
    await expect(aceptar(NUEVO, 'otro')).rejects.toThrow(NO_VALIDA);
    await expect(aceptar(NUTRI, 'token')).rejects.toThrow(NO_VALIDA);
    expect(await filas(NUEVO, 'select 1 from perfiles')).toEqual([]);
    await aceptar(NUEVO, 'token');
  });
  it('caduca a los 7 días, y nadie puede leer el hash ni elegir la caducidad', async () => {
    await invitar(NUTRI, FICHA_LIBRE, 'token');
    expect(await filas(NUTRI, "select caduca_at - created_at = interval '7 days' as ok from invitaciones"))
      .toEqual([{ ok: true }]);
    await expect(api(NUTRI, 'select token_hash from invitaciones')).rejects.toThrow(SIN_PERMISO);
    await expect(api(NUTRI, "update invitaciones set caduca_at = 'infinity'")).rejects.toThrow(SIN_PERMISO);
  });
  it('no se puede reactivar una anulada ni invitar a quien ya tiene cuenta', async () => {
    await invitar(NUTRI, FICHA_LIBRE, 'token');
    await api(NUTRI, 'update invitaciones set anulada_at = now()');
    await expect(api(NUTRI, 'update invitaciones set anulada_at = null')).rejects.toThrow(RLS);
    await expect(invitar(NUTRI, FICHA_A, 'x')).rejects.toThrow('paciente_no_invitable');
  });
});
