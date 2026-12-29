import { describe, expect, it } from 'vitest';
import {
  afectados, alergenosDe, cantidadesPlato, cantidadesQueFaltan, conflictos, conflictosHueco, crearAzar, generar, huecosVacios, impedimentos, menuVigente, menusAnteriores, ordenarHuecos, papelDe, perfilDe,
  proteinaProhibida, recuento
} from './menus.js';
import { PLANTILLA_PAUTA, PROTEINAS, raciones } from './pauta.js';

const SEMILLAS = Array.from({ length: 200 }, (_, i) => i * 7919 + 1);
const RACIONES = raciones(PLANTILLA_PAUTA);
const NADIE = { alergenos: [], alergia: [], noGusta: [], otras: '', taper: [] };

const PRINCIPAL = {
  huevo: ['huevo', ['huevos']], carne_blanca: ['pollo', []], carne_roja: ['ternera', []], pescado_azul: ['salmon', ['pescado']],
  pescado_blanco: ['merluza', ['pescado']], legumbre: ['garbanzo', []], queso: ['queso_fresco', ['leche']]
};
const OTROS = [['gamba', 'pescado_blanco', ['crustaceos']], ['pasta', 'hidrato', ['gluten']], ['arroz', 'hidrato', []], ['patata', 'hidrato', []],
  ['tomate', 'verdura', []], ['apio', 'verdura', ['apio']]];
const diccionario = new Map([
  ...PROTEINAS.map((p) => [PRINCIPAL[p][0], { id: PRINCIPAL[p][0], categoria_id: p, alergenos: PRINCIPAL[p][1] }]),
  ...OTROS.map(([id, categoria_id, alergenos]) => [id, { id, categoria_id, alergenos }])
]);

const HIDRATOS = ['pasta', 'arroz', 'patata'];
const plato = (id, proteina_id, cambios = {}) => ({
  id, proteina_id, apto_comida: true, apto_cena: true, apto_taper: true, ingredientes_completos: true, archivado: false,
  alimentos: [{ alimento_id: PRINCIPAL[proteina_id]?.[0] ?? 'tomate', papel: proteina_id ? 'proteina' : 'verdura', opcional: false }], ...cambios
});
const con = (p, alimento_id, papel = 'otro', opcional = false) => ({ ...p, alimentos: [...p.alimentos, { alimento_id, papel, opcional }] });
// Cinco platos de cada proteína, con variedad de todo lo que miran las reglas
const PLATOS = PROTEINAS.flatMap((p) => [
  con(plato(`${p}-1`, p), 'pasta', 'hidrato'),
  con(plato(`${p}-2`, p, { apto_cena: false }), 'arroz', 'hidrato'),
  con(plato(`${p}-3`, p, { apto_comida: false, apto_taper: false }), 'patata', 'hidrato'),
  con(plato(`${p}-4`, p, { ingredientes_completos: false }), 'tomate', 'verdura'),
  con(con(plato(`${p}-5`, p), 'apio', 'verdura', true), 'arroz', 'hidrato'),
  plato(`${p}-viejo`, p, { archivado: true })
]);
const porId = new Map(PLATOS.map((p) => [p.id, p]));
const crear = (semilla, cambios = {}) =>
  generar({ raciones: RACIONES, huecos: huecosVacios(), platos: PLATOS, perfil: NADIE, diccionario, semilla, ...cambios });

// Junta todo lo que incumple un menú y lo compara una sola vez: con miles de menús, un
// expect por hueco es lo que más tarda. Las alergias se miran aquí por separado, sin
// usar conflictos(), para no dar por bueno un fallo suyo.
function comprobar(r, { perfil = NADIE, pauta = RACIONES } = {}) {
  const fallos = [];
  const exigir = (ok, texto) => ok || fallos.push(texto);
  exigir(r.huecos.length === 14, 'no hay 14 huecos');
  for (const p of PROTEINAS) exigir(r.huecos.filter((h) => h.proteina_id === p).length === (pauta[p] ?? 0), `raciones de ${p}`);
  const conAlergias = perfil.alergenos.length || perfil.alergia.length || perfil.otras;
  for (const h of r.huecos.filter((x) => x.plato_id && !x.bloqueado)) {
    const p = porId.get(h.plato_id);
    exigir(p.proteina_id === h.proteina_id, `${p.id}: otra proteína`);
    exigir(h.momento === 'comida' ? p.apto_comida : p.apto_cena, `${p.id}: momento`);
    exigir(!p.archivado, `${p.id}: archivado`);
    exigir(!conAlergias || p.ingredientes_completos, `${p.id}: incompleto`);
    for (const { alimento_id: a } of p.alimentos) {
      exigir(!perfil.alergia.includes(a), `${p.id}: ${a}`);
      exigir(!diccionario.get(a).alergenos.some((x) => perfil.alergenos.includes(x)), `${p.id}: alérgeno de ${a}`);
    }
  }
  // Todo hueco con proteína y sin plato está explicado
  const clave = (x) => `${x.dia} ${x.momento}`;
  const sinPlato = r.huecos.filter((h) => h.proteina_id && !h.plato_id && !h.bloqueado).map(clave);
  exigir(sinPlato.sort().join() === r.avisos.map(clave).sort().join(), 'avisos');
  expect(fallos).toEqual([]);
}

describe('reglas obligatorias, con muchas semillas', () => {
  it('usa exactamente las raciones de la pauta, con platos aptos', () => {
    for (const s of SEMILLAS) comprobar(crear(s));
  });
  it.each([
    { alergenos: ['gluten'] }, { alergia: ['apio'] }, { alergenos: ['apio', 'pescado'] },
    { alergia: ['huevo', 'arroz'], alergenos: ['leche'] }, { otras: 'Làtex' }
  ])('excluye alérgenos, alimentos alérgicos e ingredientes incompletos: %o', (cambios) => {
    const perfil = { ...NADIE, ...cambios };
    for (const s of SEMILLAS) comprobar(crear(s, { perfil }), { perfil });
  });
  it('mantiene los huecos bloqueados tal como están', () => {
    const huecos = huecosVacios();
    huecos[1] = { ...huecos[1], proteina_id: 'legumbre', plato_id: 'legumbre-3', bloqueado: true };
    huecos[6] = { ...huecos[6], proteina_id: 'huevo', plato_id: null, bloqueado: true };
    for (const s of SEMILLAS) {
      const r = crear(s, { huecos });
      expect([r.huecos[1], r.huecos[6]]).toEqual([huecos[1], huecos[6]]);
      comprobar(r);
    }
  });
  it('si los bloqueados no dejan cumplir la pauta, lo dice en vez de saltársela', () => {
    const huecos = huecosVacios();
    for (const i of [0, 2]) huecos[i] = { ...huecos[i], proteina_id: 'queso', bloqueado: true };
    expect(crear(1, { huecos })).toEqual({ error: 'bloqueados_de_mas' });
    const vacio = huecosVacios();
    vacio[0].bloqueado = true;
    expect(crear(1, { huecos: vacio })).toEqual({ error: 'no_caben' });
  });
  it('con menos de 14 raciones deja huecos libres', () => {
    const pauta = { huevo: 2, legumbre: 3 };
    for (const s of SEMILLAS) {
      const r = crear(s, { raciones: pauta });
      comprobar(r, { pauta });
      expect(r.huecos.filter((h) => !h.proteina_id)).toHaveLength(9);
    }
  });
  it('sin ningún plato que sirva deja la proteína y explica el motivo', () => {
    const solo = (p) => ({ raciones: { [p]: 1 } });
    const motivo = (cambios) => crear(3, cambios).avisos.map((a) => a.motivo);
    expect(motivo({ ...solo('huevo'), platos: [] })).toEqual(['sin_platos']);
    expect(motivo({ ...solo('huevo'), platos: [plato('x', 'huevo')], perfil: { ...NADIE, alergenos: ['huevos'] } })).toEqual(['alergia']);
    expect(motivo({ ...solo('huevo'), platos: [plato('x', 'huevo', { ingredientes_completos: false })], perfil: { ...NADIE, otras: 'x' } })).toEqual(['alergia']);
    const lleno = { raciones: { huevo: 14 }, platos: [plato('x', 'huevo', { apto_cena: false })] };
    expect(motivo(lleno)).toEqual(Array(7).fill('momento'));
  });
});

describe('semilla y preferencias', () => {
  it('la misma semilla da el mismo menú, y otra lo cambia', () => {
    expect(crear(42)).toEqual(crear(42));
    expect(crear(42)).not.toEqual(crear(43));
    expect(crearAzar(1)()).toBe(crearAzar(1)());
  });
  it('si hay platos de sobra, cumple todas las preferencias importantes', () => {
    for (const s of SEMILLAS.slice(0, 60)) {
      const { huecos } = crear(s, { perfil: { ...NADIE, taper: [1, 3] } });
      const ids = huecos.map((h) => h.plato_id);
      expect(new Set(ids).size).toBe(14);
      for (let i = 0; i < 14; i += 2) expect(huecos[i].proteina_id).not.toBe(huecos[i + 1].proteina_id);
      expect(huecos.some((h) => h.momento === 'cena' && h.proteina_id === 'legumbre')).toBe(false);
      for (const h of huecos.filter((x) => x.momento === 'comida' && [1, 3].includes(x.dia))) expect(porId.get(h.plato_id).apto_taper).toBe(true);
    }
  });
  it('evita lo que no le gusta y los platos del menú anterior si hay alternativa', () => {
    const anterior = ['queso-1', 'carne_roja-1'];
    for (const s of SEMILLAS.slice(0, 60)) {
      const { huecos } = crear(s, { anterior, perfil: { ...NADIE, noGusta: ['tomate'] } });
      const ids = huecos.map((h) => h.plato_id);
      expect(ids.some((id) => anterior.includes(id))).toBe(false);
      expect(ids.some((id) => porId.get(id).alimentos.some((a) => a.alimento_id === 'tomate'))).toBe(false);
    }
  });
  it('lo que no gusta es una preferencia: no deja el hueco sin plato', () => {
    const r = crear(1, { raciones: { huevo: 1 }, platos: [plato('x', 'huevo')], perfil: { ...NADIE, noGusta: ['huevo'] } });
    expect(r.huecos.filter((h) => h.plato_id === 'x')).toHaveLength(1);
  });
});

describe('alergias', () => {
  it('un opcional cuenta, un alimento desconocido también, y sin alergias nada estorba', () => {
    const p = con(plato('x', 'huevo'), 'apio', 'verdura', true);
    expect(conflictos(p, { ...NADIE, alergenos: ['apio'] }, diccionario)).toEqual([{ tipo: 'alergia', alimento_id: 'apio', motivos: ['apio'] }]);
    expect(conflictos(con(p, 'inventado'), { ...NADIE, alergenos: ['soja'] }, diccionario)).toHaveLength(1);
    expect(conflictos({ ...p, ingredientes_completos: false }, NADIE, diccionario)).toEqual([]);
    expect(conflictos({ ...p, alimentos: [] }, { ...NADIE, otras: 'x' }, diccionario)).toEqual([{ tipo: 'incompleto' }]);
  });
  it('avisa si no puede comer nada de una proteína', () => {
    expect(proteinaProhibida('pescado_blanco', { ...NADIE, alergenos: ['pescado'] }, diccionario)).toBe(false); // queda la gamba
    expect(proteinaProhibida('pescado_blanco', { ...NADIE, alergenos: ['pescado', 'crustaceos'] }, diccionario)).toBe(true);
  });
  it('un hueco bloqueado con un plato prohibido se mantiene, pero impide publicar', () => {
    const huecos = huecosVacios();
    huecos[0] = { ...huecos[0], proteina_id: 'huevo', plato_id: 'huevo-1', bloqueado: true };
    const perfil = { ...NADIE, alergenos: ['gluten'] };
    const r = crear(5, { huecos, perfil });
    expect(r.huecos[0]).toEqual(huecos[0]);
    expect(impedimentos(r.huecos, PLATOS, perfil, diccionario).map((x) => x.plato_id)).toEqual(['huevo-1']);
    expect(impedimentos([{ dia: 1, momento: 'cena', plato_id: 'no-leido' }], PLATOS, NADIE, diccionario)).toHaveLength(1);
  });
});

it('las cantidades salen de la pauta y no se inventan', () => {
  const fideua = { proteina_id: 'pescado_blanco', alimentos: [
    { alimento_id: 'gamba', papel: 'proteina' }, { alimento_id: 'merluza', papel: 'proteina' }, { alimento_id: 'pasta', papel: 'hidrato' }] };
  const [p, h] = cantidadesPlato(fideua, PLANTILLA_PAUTA, 'comida', diccionario);
  expect(p).toMatchObject({ alimentos: ['gamba', 'merluza'], cantidad: { cantidad: 240 } });
  expect(h).toMatchObject({ alimentos: ['pasta'], cantidad: { cantidad: 80, cantidad_cocido: 200 } });
  expect(cantidadesPlato(plato('x', 'legumbre'), PLANTILLA_PAUTA, 'cena', diccionario)).toEqual([{ papel: 'proteina', alimentos: ['garbanzo'], cantidad: null }]);
});
it('menú vigente y huecos en orden', () => {
  const m = (estado, vigente_desde) => ({ estado, vigente_desde });
  expect(menuVigente([m('publicado', '2026-12-07'), m('borrador', '2026-12-28'), m('archivado', '2026-12-21')], '2026-12-28').vigente_desde).toBe('2026-12-07');
  expect(menuVigente([m('publicado', '2027-01-04')], '2026-12-28')).toBeNull();
  const [primero, segundo] = ordenarHuecos([{ dia: 1, momento: 'cena', proteina_id: 'huevo' }]);
  expect([primero.proteina_id, segundo.proteina_id]).toEqual([null, 'huevo']);
});
it('perfil de una ficha, alérgenos de un plato y papel de un ingrediente', () => {
  expect(perfilDe({ otras_alergias: 'x', dias_taper: [1], paciente_alergenos: [{ alergeno_id: 'gluten' }],
    paciente_alimentos: [{ alimento_id: 'a', motivo: 'alergia' }, { alimento_id: 'b', motivo: 'no_gusta' }] }))
    .toEqual({ alergenos: ['gluten'], alergia: ['a'], noGusta: ['b'], otras: 'x', taper: [1] });
  expect(alergenosDe([{ alimento_id: 'merluza' }, { alimento_id: 'gamba' }, { alimento_id: 'salmon' }], diccionario)).toEqual(['pescado', 'crustaceos']);
  expect(['hidrato', 'verdura', 'huevo', 'queso'].map((c) => papelDe(c, 'huevo'))).toEqual(['hidrato', 'verdura', 'proteina', 'otro']);
});

describe('avisos de lo ya publicado', () => {
  const ALERGICO = { ...NADIE, alergenos: ['huevos'] };
  it('avisa de un plato prohibido, de uno que no se ha podido leer y de una proteína que no puede comer', () => {
    const hueco = (plato_id, proteina_id = 'huevo') => ({ plato_id, proteina_id });
    expect(conflictosHueco(hueco('x'), plato('x', 'huevo'), ALERGICO, diccionario)).toMatchObject([{ tipo: 'alergia' }]);
    expect(conflictosHueco(hueco('x'), null, NADIE, diccionario)).toEqual([{ tipo: 'incompleto' }]);
    expect(conflictosHueco(hueco(null), null, ALERGICO, diccionario)).toEqual([{ tipo: 'proteina' }]);
    expect(conflictosHueco(hueco(null, 'legumbre'), null, ALERGICO, diccionario)).toEqual([]);
    expect(conflictosHueco(hueco(null, null), null, ALERGICO, diccionario)).toEqual([]);
  });
  it('dice a qué pacientes afecta, solo por menús en vigor o futuros', () => {
    const ficha = (id, alergeno) => ({ id, otras_alergias: '', dias_taper: [], paciente_alergenos: alergeno ? [{ alergeno_id: alergeno }] : [], paciente_alimentos: [] });
    const m = (paciente, vigente_desde, plato_id) => ({ estado: 'publicado', vigente_desde, paciente, huecos: [{ plato_id, proteina_id: 'huevo' }] });
    const platos = [plato('ou', 'huevo'), plato('llegum', 'legumbre')];
    const [a, b, c, d] = [ficha('a', 'huevos'), ficha('b', null), ficha('c', 'huevos'), ficha('d', 'huevos')];
    const lista = [m(a, '2026-12-21', 'ou'), m(b, '2026-12-21', 'ou'), m(c, '2026-12-07', 'ou'), m(c, '2026-12-21', 'llegum'), m(d, '2027-01-04', 'ou')];
    expect(afectados(lista, platos, diccionario, '2026-12-28').map((x) => x.id)).toEqual(['a', 'd']);
  });
});
it('un plato sin proteína asignada también enseña ese ingrediente', () => {
  const amanida = { proteina_id: null, alimentos: [{ alimento_id: 'pollo', papel: 'proteina' }, { alimento_id: 'arroz', papel: 'hidrato' }] };
  expect(cantidadesPlato(amanida, PLANTILLA_PAUTA, 'comida', diccionario).map((c) => c.alimentos)).toEqual([['pollo'], ['arroz']]);
});
it('no deja un hueco sin plato por una preferencia', () => {
  // El único plato repite, no gusta, estaba en el menú anterior y no es de táper
  const unico = plato('x', 'legumbre', { apto_taper: false });
  const r = crear(1, { raciones: { legumbre: 14 }, platos: [unico], anterior: ['x'], perfil: { ...NADIE, noGusta: ['garbanzo'], taper: [1, 2, 3, 4, 5, 6, 7] } });
  expect(r.avisos).toEqual([]);
});
it('menús anteriores: ni el que vale, ni los futuros, ni los borradores', () => {
  const m = (id, vigente_desde, estado = 'publicado', publicado_at = '') => ({ id, vigente_desde, estado, publicado_at });
  const lista = [m('futuro', '2027-01-04'), m('actual', '2026-12-21'), m('b', '2026-12-07'), m('a', '2026-11-23'),
    m('retirado', '2026-12-07', 'archivado', '2026-12-05'), m('retirado2', '2026-12-07', 'archivado', '2026-12-06'),
    m('nunca', '2027-01-04', 'archivado'), m('borrador', '2026-12-14', 'borrador')];
  expect(menusAnteriores(lista, '2026-12-28').map((x) => [x.id, x.hasta])).toEqual([
    ['retirado2', null], ['retirado', null], ['b', '2026-12-20'], ['a', '2026-12-06']]);
  expect(menusAnteriores([m('r', '2026-12-07', 'archivado')], '2026-12-28').map((x) => x.id)).toEqual(['r']);
  expect(menusAnteriores([], '2026-12-28')).toEqual([]);
});
it('dice qué cantidades del menú faltan en la pauta, sin repetir ni mezclar comida y cena', () => {
  const platos = new Map([['arroz', con(plato('arroz', 'carne_blanca'), 'arroz', 'hidrato')], ['dos', con(plato('dos', 'pescado_blanco'), 'gamba', 'proteina')]]);
  const h = (momento, proteina_id, plato_id = null) => ({ momento, proteina_id, plato_id });
  const faltan = (...huecos) => cantidadesQueFaltan(huecos, (id) => platos.get(id) ?? null, PLANTILLA_PAUTA, diccionario);
  expect(faltan(h('comida', 'carne_blanca', 'arroz'), h('comida', 'pescado_blanco', 'dos'), h('comida', null))).toEqual([]);
  // La plantilla no tiene carne blanca de noche: nunca se usa la de mediodía
  expect(faltan(h('cena', 'carne_blanca', 'arroz'), h('cena', 'carne_blanca', 'arroz'))).toEqual([{ momento: 'cena', alimento: 'pollo', categoria: null }]);
  expect(faltan(h('comida', 'huevo'))).toEqual([{ momento: 'comida', alimento: null, categoria: 'huevo' }]);
});
