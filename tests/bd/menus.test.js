import { beforeEach, describe, expect, it } from 'vitest';
import {
  FICHA_A, FICHA_AJENA, FICHA_B, NUEVO, NUTRI, NUTRI_2, PAC_A, PAC_B, RLS, SIN_PERMISO, prepararBase
} from './personas.js';

const { api, filas, afectadas, real } = prepararBase();
let f;
beforeEach(async () => {
  [f] = await real(`select (now() at time zone 'UTC')::date::text as hoy, date_trunc('week', now() at time zone 'UTC')::date::text as lunes,
    (date_trunc('week', now() at time zone 'UTC')::date + 7)::text as siguiente,
    (date_trunc('week', now() at time zone 'UTC')::date - 14)::text as anterior`);
});

const PLATO = {
  nombre_ca: 'Fideuà', nombre_es: ' ', preparacion_ca: null, preparacion_es: null, proteina_id: 'pescado_blanco',
  apto_comida: true, apto_cena: false, apto_taper: true, ingredientes_completos: true,
  alimentos: [{ alimento_id: 'gamba', papel: 'proteina' }, { alimento_id: 'fideos', papel: 'hidrato' }, { alimento_id: 'ajo', papel: 'verdura', opcional: true }]
};
const plato = async (usuario = NUTRI, cambios = {}, id = null) =>
  (await filas(usuario, 'select guardar_plato($1, $2::jsonb) as id', [id, JSON.stringify({ ...PLATO, ...cambios })]))[0].id;
const huecos = (plato_id = null) => Array.from({ length: 14 }, (_, i) => ({
  dia: Math.floor(i / 2) + 1, momento: i % 2 ? 'cena' : 'comida', proteina_id: i ? null : 'pescado_blanco', plato_id: i ? null : plato_id
}));
const menu = async (usuario = NUTRI, { id = null, ficha = FICHA_A, desde = f.lunes, lista = huecos(), pauta = null } = {}) =>
  (await filas(usuario, 'select guardar_menu($1, $2, $3, $4, $5, $6::jsonb) as id', [id, ficha, pauta, ' Menú ', desde, JSON.stringify(lista)]))[0].id;
// Lo que tendría delante quien revisa: lo que hay ahora mismo en la base de datos
async function revision(id) {
  const [r] = await real(`select f.otras_alergias,
      (select coalesce(jsonb_agg(alergeno_id), '[]') from paciente_alergenos where paciente_id = f.id) as alergenos,
      (select coalesce(jsonb_agg(alimento_id), '[]') from paciente_alimentos where paciente_id = f.id and motivo = 'alergia') as alergias,
      (select jsonb_agg(to_jsonb(h)) from menu_huecos h where h.menu_id = m.id) as huecos,
      (select jsonb_build_object('nombre', m.nombre, 'huecos', jsonb_agg(to_jsonb(h))) from menu_huecos h where h.menu_id = m.id) as antes
    from menus m join pacientes f on f.id = m.paciente_id where m.id = '${id}'`);
  return r;
}
const publicar = async (usuario, id, revisado) =>
  api(usuario, 'select publicar_menu($1, $2::jsonb)', [id, JSON.stringify(revisado === undefined ? await revision(id) : revisado)]);
const estados = async () => (await real('select estado from menus order by created_at, estado')).map((m) => m.estado).sort();

describe('alimentos propios', () => {
  const guardar = async (usuario, id = null, alergenos = ['gluten'], nombre = 'Seitan') =>
    (await filas(usuario, 'select guardar_alimento($1, $2, $3, $4, $5) as id', [id, 'legumbre', nombre, '', alergenos]))[0].id;
  it('el nutricionista los crea, cambia y borra; su paciente los lee y el resto no', async () => {
    const id = await guardar(NUTRI);
    await guardar(NUTRI, id, ['soja'], 'Seitan fumat');
    const leer = `select nombre_ca, nombre_es, (select array_agg(alergeno_id) from alimento_alergenos where alimento_id = a.id) as al from alimentos a where id = '${id}'`;
    expect(await filas(PAC_A, leer)).toEqual([{ nombre_ca: 'Seitan fumat', nombre_es: null, al: ['soja'] }]);
    expect(await filas(NUTRI_2, leer)).toEqual([]);
    expect(await afectadas(NUTRI, `delete from alimentos where id = '${id}'`)).toBe(1);
  });
  it('nadie toca los comunes ni los de otro', async () => {
    const id = await guardar(NUTRI);
    for (const cual of ['ajo', id]) {
      await expect(guardar(NUTRI_2, cual)).rejects.toThrow('sin_cambios');
      expect(await afectadas(NUTRI_2, `delete from alimentos where id = '${cual}'`)).toBe(0);
      expect(await afectadas(NUTRI_2, `delete from alimento_alergenos where alimento_id = '${cual}'`)).toBe(0);
      await expect(api(NUTRI_2, `insert into alimento_alergenos values ('${cual}', 'leche')`)).rejects.toThrow(RLS);
    }
    await expect(guardar(NUTRI, 'ajo')).rejects.toThrow('sin_cambios');
    for (const otro of [PAC_A, NUEVO]) await expect(guardar(otro)).rejects.toThrow(RLS);
    await expect(api(NUTRI, "insert into alimentos (categoria_id, nombre_ca, nutricionista_id) values ('otro', 'x', null)")).rejects.toThrow(SIN_PERMISO);
    await expect(guardar(NUTRI, null, null)).rejects.toThrow('faltan_datos');
    await expect(guardar(null)).rejects.toThrow(SIN_PERMISO);
  });
  it('uno en uso no se puede borrar', async () => {
    const id = await guardar(NUTRI);
    await plato(NUTRI, { alimentos: [{ alimento_id: id, papel: 'otro' }] });
    await expect(api(NUTRI, `delete from alimentos where id = '${id}'`)).rejects.toThrow(/foreign key/);
  });
});

describe('platos', () => {
  it('se guardan enteros y son solo de su nutricionista', async () => {
    const id = await plato();
    await plato(NUTRI, { nombre_ca: 'Fideuà 2', alimentos: PLATO.alimentos.slice(0, 1) }, id);
    expect(await filas(NUTRI, 'select nombre_ca, nombre_es from platos')).toEqual([{ nombre_ca: 'Fideuà 2', nombre_es: null }]);
    expect(await filas(NUTRI, 'select alimento_id from plato_alimentos')).toEqual([{ alimento_id: 'gamba' }]);
    for (const otro of [NUTRI_2, PAC_A, NUEVO]) {
      for (const tabla of ['platos', 'plato_alimentos']) {
        expect(await filas(otro, `select 1 from ${tabla}`)).toEqual([]);
        expect(await afectadas(otro, `delete from ${tabla}`)).toBe(0);
      }
      await expect(plato(otro, {}, id)).rejects.toThrow('sin_cambios');
      await expect(api(otro, `insert into plato_alimentos values ('${id}', 'leche_semidesnatada', 'otro')`)).rejects.toThrow(RLS);
    }
    for (const otro of [PAC_A, NUEVO]) await expect(plato(otro)).rejects.toThrow(RLS);
    await expect(plato(null)).rejects.toThrow(SIN_PERMISO);
  });
  it('rechaza platos imposibles sin dejar nada a medias', async () => {
    await expect(plato(NUTRI, { apto_comida: false })).rejects.toThrow(/check constraint/);
    await expect(plato(NUTRI, { proteina_id: 'fruta' })).rejects.toThrow(/check constraint/);
    await expect(plato(NUTRI, { alimentos: [] })).rejects.toThrow('faltan_ingredientes');
    await expect(plato(NUTRI, { alimentos: [PLATO.alimentos[0], PLATO.alimentos[0]] })).rejects.toThrow(/duplicate key/);
    await expect(plato(NUTRI, { alimentos: undefined })).rejects.toThrow('faltan_datos');
    expect(await real('select 1 from platos')).toEqual([]);
  });
});

describe('menús', () => {
  it('el paciente no ve borradores, y sí lo publicado con sus platos', async () => {
    const p = await plato();
    await plato(NUTRI, { nombre_ca: 'Un altre' });
    const id = await menu(NUTRI, { lista: huecos(p) });
    for (const tabla of ['menus', 'menu_huecos', 'platos', 'plato_alimentos']) expect(await filas(PAC_A, `select 1 from ${tabla}`)).toEqual([]);
    await publicar(NUTRI, id);
    expect(await filas(PAC_A, 'select nombre, estado from menus')).toEqual([{ nombre: 'Menú', estado: 'publicado' }]);
    expect(await filas(PAC_A, 'select 1 from menu_huecos')).toHaveLength(14);
    expect(await filas(PAC_A, 'select nombre_ca from platos')).toEqual([{ nombre_ca: 'Fideuà' }]);
    expect(await filas(PAC_A, 'select 1 from plato_alimentos')).toHaveLength(3);
    for (const otro of [PAC_B, NUTRI_2, NUEVO]) {
      for (const tabla of ['menus', 'menu_huecos', 'platos', 'plato_alimentos']) expect(await filas(otro, `select 1 from ${tabla}`)).toEqual([]);
    }
    await expect(api(NUTRI, `delete from platos where id = '${p}'`)).rejects.toThrow(/foreign key/);
  });
  it('solo el nutricionista los escribe', async () => {
    const id = await menu();
    for (const otro of [PAC_A, PAC_B, NUTRI_2, NUEVO]) {
      await expect(menu(otro)).rejects.toThrow('paciente_no_encontrado');
      await expect(publicar(otro, id)).rejects.toThrow('sin_cambios');
      for (const tabla of ['menus', 'menu_huecos']) expect(await afectadas(otro, `delete from ${tabla}`)).toBe(0);
      expect(await afectadas(otro, "update menus set nombre = 'x'")).toBe(0);
      await expect(api(otro, `insert into menu_huecos (menu_id, dia, momento) values ('${id}', 1, 'cena')`)).rejects.toThrow(/row-level|duplicate/);
    }
    await publicar(NUTRI, id);
    expect(await afectadas(PAC_A, "update menus set nombre = 'x'")).toBe(0);
    await expect(menu(NUTRI, { ficha: FICHA_AJENA })).rejects.toThrow('paciente_no_encontrado');
    await expect(menu(null)).rejects.toThrow(SIN_PERMISO);
  });
  it('no admite platos de otro ni pautas de otro paciente', async () => {
    const ajeno = await plato(NUTRI_2);
    await expect(menu(NUTRI, { lista: huecos(ajeno) })).rejects.toThrow(RLS);
    const [{ id: pauta }] = await real(`insert into pautas (paciente_id, vigente_desde) values ('${FICHA_B}', '${f.lunes}') returning id`);
    await expect(menu(NUTRI, { pauta })).rejects.toThrow(RLS);
    expect(await estados()).toEqual([]);
  });
  it('publicar exige la revisión, los 14 huecos y una semana que no haya pasado', async () => {
    const id = await menu();
    for (const nada of [false, null, {}, { ...await revision(id), huecos: null }]) await expect(publicar(NUTRI, id, nada)).rejects.toThrow('falta_revision');
    await expect(menu(NUTRI, { lista: huecos().slice(1) })).rejects.toThrow('faltan_datos');
    await expect(publicar(NUTRI, await menu(NUTRI, { desde: f.anterior }))).rejects.toThrow('semana_pasada');
    await real(`delete from menu_huecos where menu_id = '${id}' and dia = 1`);
    await expect(publicar(NUTRI, id)).rejects.toThrow('menu_incompleto');
  });
  it('no se publica si las alergias o el menú ya no son los que se revisaron', async () => {
    const id = await menu();
    const antes = await revision(id);
    const cambia = async (sql) => {
      await real('savepoint s');
      await real(sql);
      await expect(publicar(NUTRI, id, antes)).rejects.toThrow('revision_anticuada');
      await real('rollback to savepoint s');
    };
    await cambia(`update pacientes set otras_alergias = 'Làtex' where id = '${FICHA_A}'`);
    await cambia(`insert into paciente_alergenos values ('${FICHA_A}', 'soja')`);
    await cambia(`insert into paciente_alimentos values ('${FICHA_A}', 'ajo', 'alergia')`);
    await cambia(`update menu_huecos set proteina_id = 'huevo' where menu_id = '${id}' and dia = 3 and momento = 'cena'`);
    await real(`insert into paciente_alimentos values ('${FICHA_A}', 'ajo', 'no_gusta')`); // no es una alergia
    await publicar(NUTRI, id, antes);
    expect(await estados()).toEqual(['publicado']);
  });
  it('no se puede publicar cambiando el estado a mano, ni en semanas pasadas', async () => {
    await menu();
    await expect(api(NUTRI, "update menus set estado = 'publicado', publicado_at = now()")).rejects.toThrow('falta_revision');
    await expect(api(NUTRI, `update menus set estado = 'publicado', publicado_at = now(), vigente_desde = '${f.anterior}'`)).rejects.toThrow('semana_pasada');
    expect(await estados()).toEqual(['borrador']);
  });
  it('otro menú para el mismo lunes despublica el anterior; para otro lunes, no', async () => {
    await publicar(NUTRI, await menu());
    await publicar(NUTRI, await menu(NUTRI, { desde: f.siguiente }));
    expect(await estados()).toEqual(['publicado', 'publicado']);
    await publicar(NUTRI, await menu());
    expect(await estados()).toEqual(['borrador', 'publicado', 'publicado']);
    expect(await filas(PAC_A, 'select 1 from menus')).toHaveLength(2);
  });
  it('lo publicado no se cambia a mano', async () => {
    const id = await menu();
    await publicar(NUTRI, id);
    await expect(menu(NUTRI, { id })).rejects.toThrow('menu_no_borrador');
    await expect(publicar(NUTRI, id)).rejects.toThrow('menu_no_borrador');
    expect(await afectadas(NUTRI, 'delete from menu_huecos')).toBe(0);
    await expect(api(NUTRI, `insert into menu_huecos (menu_id, dia, momento) values ('${id}', 1, 'cena')`)).rejects.toThrow(RLS);
    for (const cambio of ["nombre = 'x'", "estado = 'borrador', nombre = 'x'", `estado = 'borrador', vigente_desde = '${f.siguiente}'`, "estado = 'borrador', publicado_at = null"]) {
      await expect(api(NUTRI, `update menus set ${cambio}`)).rejects.toThrow('menu_no_borrador');
    }
    expect(await estados()).toEqual(['publicado']);
  });
  const despublicar = (usuario = NUTRI) => afectadas(usuario, "update menus set estado = 'borrador' where estado = 'publicado'");
  const empezoHaceSemanas = async () => {
    await real('alter table menus disable trigger validar_publicacion');
    await real(`update menus set vigente_desde = '${f.anterior}'`);
    await real('alter table menus enable trigger validar_publicacion');
  };
  it('al despublicar, el paciente deja de verlo; se puede cambiar y volver a publicar', async () => {
    const p = await plato();
    const id = await menu(NUTRI, { lista: huecos(p) });
    await publicar(NUTRI, id);
    for (const otro of [PAC_A, PAC_B, NUTRI_2, NUEVO]) expect(await despublicar(otro)).toBe(0);
    expect(await despublicar()).toBe(1);
    for (const tabla of ['menus', 'menu_huecos', 'platos', 'plato_alimentos']) expect(await filas(PAC_A, `select 1 from ${tabla}`)).toEqual([]);
    // A mano sigue sin poderse publicar: hace falta la revisión
    await expect(api(NUTRI, "update menus set estado = 'publicado'")).rejects.toThrow('falta_revision');
    await menu(NUTRI, { id, desde: f.siguiente, lista: huecos(p) });
    await publicar(NUTRI, id);
    expect(await filas(PAC_A, 'select id, vigente_desde::text from menus')).toEqual([{ id, vigente_desde: f.siguiente }]);
  });
  it('volver a publicar comprueba otra vez las alergias', async () => {
    const id = await menu(NUTRI, { lista: huecos(await plato()) });
    await publicar(NUTRI, id);
    await despublicar();
    await real(`insert into paciente_alergenos values ('${FICHA_A}', 'crustaceos')`);
    await expect(publicar(NUTRI, id)).rejects.toThrow('menu_con_alergenos');
  });
  it('uno que ya valía desde hace semanas se vuelve a publicar con su fecha, pero no con otra pasada', async () => {
    const id = await menu();
    await publicar(NUTRI, id);
    await empezoHaceSemanas();
    await despublicar();
    await menu(NUTRI, { id, desde: f.anterior });
    await publicar(NUTRI, id);
    expect(await filas(PAC_A, 'select vigente_desde::text from menus')).toEqual([{ vigente_desde: f.anterior }]);
    await despublicar();
    await menu(NUTRI, { id, desde: f.siguiente });
    await menu(NUTRI, { id, desde: f.anterior });
    await expect(publicar(NUTRI, id)).rejects.toThrow('semana_pasada');
    // Ni diciendo a mano que ya se había publicado
    await api(NUTRI, 'update menus set publicado_at = now()');
    await expect(publicar(NUTRI, id)).rejects.toThrow('semana_pasada');
  });
  it('se elimina esté como esté, y las comidas del paciente se quedan', async () => {
    const p = await plato();
    await publicar(NUTRI, await menu(NUTRI, { lista: huecos(p) }));
    await menu(NUTRI, { desde: f.siguiente });
    await api(PAC_A, "insert into comidas (paciente_id, fecha, momento, plato_id) values ($1, $2, 'comida', $3)", [FICHA_A, f.hoy, p]);
    for (const otro of [PAC_A, PAC_B, NUTRI_2, NUEVO]) expect(await afectadas(otro, 'delete from menus')).toBe(0);
    expect(await afectadas(NUTRI, 'delete from menus')).toBe(2);
    expect(await real('select 1 from menu_huecos')).toEqual([]);
    expect(await filas(PAC_A, 'select c.plato_id, p.nombre_ca from comidas c join platos p on p.id = c.plato_id')).toEqual([{ plato_id: p, nombre_ca: 'Fideuà' }]);
    expect(await afectadas(PAC_A, "update comidas set nota = 'bo'")).toBe(1);
  });
  it('uno sustituido se vuelve a publicar, y uno eliminado no se puede guardar', async () => {
    const [a, b] = [await menu(), await menu()];
    for (const id of [a, b, a]) await publicar(NUTRI, id);
    expect(await filas(PAC_A, 'select id from menus')).toEqual([{ id: a }]);
    await afectadas(NUTRI, 'delete from menus');
    await expect(menu(NUTRI, { id: b })).rejects.toThrow('menu_no_borrador');
  });
  it('los archivados de antes valen como sin publicar', async () => {
    const id = await menu();
    await publicar(NUTRI, id);
    expect(await afectadas(NUTRI, "update menus set estado = 'archivado'")).toBe(1); // la web anterior
    expect(await filas(PAC_A, 'select 1 from menus')).toEqual([]);
    expect(await filas(PAC_A, 'select 1 from menu_huecos')).toEqual([]);
    await publicar(NUTRI, id);
    await real("update menus set estado = 'archivado'");
    await menu(NUTRI, { id, desde: f.siguiente });
    expect(await estados()).toEqual(['borrador']);
    await publicar(NUTRI, id);
    expect(await filas(PAC_A, 'select 1 from menus')).toHaveLength(1);
  });
  it('borrar la pauta con la que se hizo no rompe un menú publicado', async () => {
    const [{ id: pauta }] = await real(`insert into pautas (paciente_id, vigente_desde) values ('${FICHA_A}', '${f.siguiente}') returning id`);
    await publicar(NUTRI, await menu(NUTRI, { pauta }));
    expect(await afectadas(NUTRI, 'delete from pautas')).toBe(1);
    expect(await real('select pauta_id, estado from menus')).toEqual([{ pauta_id: null, estado: 'publicado' }]);
  });
});

describe('alergias al publicar', () => {
  const conPlato = async (cambios) => menu(NUTRI, { lista: huecos(await plato(NUTRI, cambios)) });
  const directo = (id) => api(NUTRI, `update menus set estado = 'publicado', publicado_at = now() where id = '${id}'`);
  it('un plato con un alérgeno del paciente no se publica, ni sin pasar por la función', async () => {
    const id = await conPlato({});
    await real(`insert into paciente_alergenos values ('${FICHA_A}', 'crustaceos')`);
    await expect(publicar(NUTRI, id)).rejects.toThrow('menu_con_alergenos');
    await expect(directo(id)).rejects.toThrow('menu_con_alergenos');
  });
  it('tampoco con un alimento al que es alérgico, aunque sea opcional; si solo no le gusta, sí', async () => {
    const id = await conPlato({});
    await real(`insert into paciente_alimentos values ('${FICHA_A}', 'ajo', 'no_gusta')`);
    await publicar(NUTRI, id);
    await real("update paciente_alimentos set motivo = 'alergia'");
    await expect(publicar(NUTRI, await conPlato({}))).rejects.toThrow('menu_con_alergenos');
  });
  it('con cualquier alergia, también escrita a mano, hacen falta los ingredientes completos', async () => {
    await publicar(NUTRI, await conPlato({ ingredientes_completos: false }));
    await real(`update pacientes set otras_alergias = 'Làtex' where id = '${FICHA_A}'`);
    await expect(publicar(NUTRI, await conPlato({ ingredientes_completos: false }))).rejects.toThrow('plato_incompleto');
    await publicar(NUTRI, await conPlato({}));
  });
});

describe('corregir un menú publicado', () => {
  const corregir = async (usuario, id, lista, { nombre = ' Corregit ', revisado } = {}) =>
    api(usuario, 'select corregir_menu($1, $2, $3::jsonb, $4::jsonb)', [id, nombre, JSON.stringify(lista), JSON.stringify(revisado === undefined ? await revision(id) : revisado)]);
  const publicado = async (opciones) => {
    const id = await menu(NUTRI, opciones);
    await publicar(NUTRI, id);
    return id;
  };
  const verPlatos = (usuario) => filas(usuario, 'select plato_id from menu_huecos where plato_id is not null');

  it('cambia el nombre y los platos, y el paciente ve el corregido', async () => {
    const [viejo, nuevo] = [await plato(), await plato(NUTRI, { nombre_ca: 'Nou' })];
    const id = await publicado({ lista: huecos(viejo) });
    await corregir(NUTRI, id, huecos(nuevo));
    expect(await filas(PAC_A, 'select id, nombre, estado, vigente_desde::text from menus')).toEqual([{ id, nombre: 'Corregit', estado: 'publicado', vigente_desde: f.lunes }]);
    expect(await verPlatos(PAC_A)).toEqual([{ plato_id: nuevo }]);
    expect(await filas(PAC_A, 'select 1 from menu_huecos')).toHaveLength(14);
    // La marca no queda puesta: a mano sigue sin poderse
    expect(await afectadas(NUTRI, 'delete from menu_huecos')).toBe(0);
    await expect(api(NUTRI, "update menus set nombre = 'x'")).rejects.toThrow('menu_no_borrador');
  });
  it('también uno que empezó hace semanas, y sin cambiarle la fecha', async () => {
    const id = await publicado();
    await real('alter table menus disable trigger validar_publicacion');
    await real(`update menus set vigente_desde = '${f.anterior}'`);
    await real('alter table menus enable trigger validar_publicacion');
    await corregir(NUTRI, id, huecos());
    expect(await real('select nombre, vigente_desde::text from menus')).toEqual([{ nombre: 'Corregit', vigente_desde: f.anterior }]);
  });
  it('solo su nutricionista, y solo si está publicado', async () => {
    const id = await publicado();
    for (const otro of [PAC_A, PAC_B, NUTRI_2, NUEVO]) await expect(corregir(otro, id, huecos())).rejects.toThrow('sin_cambios');
    await expect(corregir(null, id, huecos())).rejects.toThrow(SIN_PERMISO);
    await expect(corregir(NUTRI, await menu(NUTRI, { desde: f.siguiente }), huecos())).rejects.toThrow('menu_no_publicado');
    await expect(corregir(NUTRI, id, huecos(await plato(NUTRI_2)))).rejects.toThrow(RLS);
    await afectadas(NUTRI, `update menus set estado = 'borrador' where id = '${id}'`);
    await expect(corregir(NUTRI, id, huecos())).rejects.toThrow('menu_no_publicado');
  });
  it('no deja colar alérgenos ni platos incompletos, y el menú queda como estaba', async () => {
    const [bueno, malo, incompleto] = [await plato(NUTRI, { alimentos: PLATO.alimentos.slice(1, 2) }), await plato(), await plato(NUTRI, { alimentos: PLATO.alimentos.slice(1, 2), ingredientes_completos: false })];
    await real(`insert into paciente_alergenos values ('${FICHA_A}', 'crustaceos')`);
    const id = await publicado({ lista: huecos(bueno) });
    await expect(corregir(NUTRI, id, huecos(malo))).rejects.toThrow('menu_con_alergenos');
    await expect(corregir(NUTRI, id, huecos(incompleto))).rejects.toThrow('plato_incompleto');
    expect(await verPlatos(PAC_A)).toEqual([{ plato_id: bueno }]);
    expect(await real('select nombre from menus')).toEqual([{ nombre: 'Menú' }]);
  });
  it('exige haber revisado las alergias de ahora y los 14 huecos', async () => {
    const id = await publicado();
    const antes = await revision(id);
    for (const nada of [null, {}, { ...antes, alergias: null }, { ...antes, antes: null }, { ...antes, antes: { nombre: 'Menú' } }]) await expect(corregir(NUTRI, id, huecos(), { revisado: nada })).rejects.toThrow('falta_revision');
    await expect(corregir(NUTRI, id, huecos().slice(1))).rejects.toThrow('faltan_datos');
    await expect(corregir(NUTRI, id, [...huecos().slice(1), huecos()[1]])).rejects.toThrow(/duplicate key/);
    await real(`insert into paciente_alergenos values ('${FICHA_A}', 'soja')`);
    await expect(corregir(NUTRI, id, huecos(), { revisado: antes })).rejects.toThrow('revision_anticuada');
  });
  it('no pisa lo que se ha corregido en otro dispositivo', async () => {
    const p = await plato();
    const id = await publicado();
    const antes = await revision(id);
    await corregir(NUTRI, id, huecos(p), { nombre: 'Menú' });
    await expect(corregir(NUTRI, id, huecos(), { revisado: antes })).rejects.toThrow('revision_anticuada');
    expect(await verPlatos(PAC_A)).toEqual([{ plato_id: p }]);
    const luego = await revision(id);
    await corregir(NUTRI, id, huecos(p), { nombre: 'Un altre nom' });
    await expect(corregir(NUTRI, id, huecos(p), { revisado: luego })).rejects.toThrow('revision_anticuada');
  });
  it('si el paciente ya comió el plato que se quita, lo sigue viendo y puede corregir la comida', async () => {
    const [comido, otro] = [await plato(), await plato(NUTRI, { nombre_ca: 'Nou' })];
    const id = await publicado({ lista: huecos(comido) });
    await api(PAC_A, "insert into comidas (paciente_id, fecha, momento, plato_id) values ($1, $2, 'comida', $3)", [FICHA_A, f.hoy, comido]);
    await corregir(NUTRI, id, huecos(otro));
    expect(await filas(PAC_A, `select 1 from platos where id = '${comido}'`)).toHaveLength(1);
    expect(await afectadas(PAC_A, "update comidas set nota = 'bo'")).toBe(1);
    expect(await filas(PAC_B, 'select 1 from platos')).toEqual([]);
  });
});

describe('plato de una comida', () => {
  const comer = (usuario, plato_id) => api(usuario, 'insert into comidas (paciente_id, fecha, momento, plato_id) values ($1, $2, $3, $4)', [FICHA_A, f.hoy, 'comida', plato_id]);
  it('solo admite uno de sus menús, y borrar el plato no borra la comida', async () => {
    const p = await plato();
    const id = await menu(NUTRI, { lista: huecos(p) });
    await expect(comer(PAC_A, p)).rejects.toThrow(RLS);
    await publicar(NUTRI, id);
    await comer(PAC_A, p);
    await expect(api(PAC_A, `update comidas set plato_id = '${await plato(NUTRI, { nombre_ca: 'x' })}'`)).rejects.toThrow(RLS);
    await real('delete from menu_huecos; ');
    expect(await afectadas(NUTRI, `delete from platos where id = '${p}'`)).toBe(1);
    expect(await real('select plato_id from comidas')).toEqual([{ plato_id: null }]);
  });
  it('se guarda con el tablero, y no si el menú se ha despublicado', async () => {
    const p = await plato();
    await publicar(NUTRI, await menu(NUTRI, { lista: huecos(p) }));
    const lista = Array.from({ length: 14 }, (_, i) => ({ fecha: null, dia: Math.floor(i / 2), momento: i % 2 ? 'cena' : 'comida' }));
    for (const h of lista) [{ h: h.fecha }] = await real('select ($1::date + $2::int)::text as h', [f.lunes, h.dia]);
    await api(PAC_A, 'select guardar_tablero($1, 0, $2::jsonb, $3::jsonb)', [f.lunes, JSON.stringify(lista),
      JSON.stringify({ fecha: f.lunes, momento: 'comida', proteina_id: 'pescado_blanco', plato_id: p })]);
    expect(await filas(NUTRI, 'select plato_id from comidas')).toEqual([{ plato_id: p }]);
    await real("update menus set estado = 'borrador'; ");
    const guardar = (momento) => api(PAC_A, 'select guardar_tablero($1, 1, $2::jsonb, $3::jsonb)', [f.lunes, JSON.stringify(lista),
      JSON.stringify({ fecha: f.lunes, momento, proteina_id: 'pescado_blanco', plato_id: p })]);
    // La ya apuntada se puede corregir; sin ella, ese plato ya no se admite
    await guardar('comida');
    await real('savepoint s');
    await real('delete from comidas');
    await expect(api(PAC_A, 'select guardar_tablero($1, 2, $2::jsonb, $3::jsonb)', [f.lunes, JSON.stringify(lista),
      JSON.stringify({ fecha: f.lunes, momento: 'comida', proteina_id: 'pescado_blanco', plato_id: p })])).rejects.toThrow(RLS);
    await real('rollback to savepoint s');
  });
});
