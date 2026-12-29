import 'vue'; // antes de simular document
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { claveHueco, comidaParaGuardar, huecosGuardados } from '../dominio/tablero.js';

vi.mock('./useSesion.js', () => ({ fichaId: { value: 'ficha' }, alSalir: (f) => { globalThis.salir = f; } }));
vi.mock('./useHoy.js', () => ({ hoy: { value: '2026-12-30' } }));
vi.mock('../datos/pautas.js', () => ({ leerPautas: vi.fn() }));
vi.mock('../datos/menus.js', () => ({ leerMenus: vi.fn(async () => menus) }));
vi.mock('../datos/tablero.js', () => ({ leerTablero: vi.fn(), guardarTablero: vi.fn() }));

const LUNES = '2026-12-28';
const LUNES_COMIDA = claveHueco(LUNES, 'comida');
const MARTES_CENA = claveHueco('2026-12-29', 'cena');
const pausa = () => { let soltar; const promesa = new Promise((r) => { soltar = r; }); return { promesa, soltar }; };
let datos;
let menus;
let servidor; // como la base de datos: { version, huecos, comidas }
let t;

const prevista = (clave) => t.tablero(LUNES).huecos.find((h) => h.clave === clave).prevista;
const comida = (clave) => t.tablero(LUNES).huecos.find((h) => h.clave === clave).comida;
const quieto = () => vi.waitFor(() => expect(t.guardando.value).toBe(false));

beforeEach(async () => {
  vi.resetModules();
  menus = [];
  vi.stubGlobal('window', { addEventListener() {} });
  vi.stubGlobal('document', { addEventListener() {}, visibilityState: 'visible' });
  vi.spyOn(console, 'error').mockImplementation(() => {});
  servidor = { version: 0, huecos: null, comidas: [] };
  datos = await import('../datos/tablero.js');
  (await import('../datos/pautas.js')).leerPautas.mockImplementation(async () => [{
    vigente_desde: LUNES, proteinas: [{ categoria_id: 'huevo', raciones: 2 }, { categoria_id: 'pescado_azul', raciones: 1 }]
  }]);
  datos.leerTablero.mockReset().mockImplementation(async () => (servidor.version
    ? { version: servidor.version, huecos: huecosGuardados(LUNES, servidor.huecos, servidor.comidas) }
    : { version: 0, huecos: null }));
  datos.guardarTablero.mockReset().mockImplementation(async (lunes, version, huecos, c) => {
    if (version !== servidor.version) throw new Error('tablero_cambiado');
    servidor.huecos = huecos;
    if (c) servidor.comidas = servidor.comidas.filter((x) => x.fecha !== c.fecha || x.momento !== c.momento).concat(c.borrar ? [] : c);
    return ++servidor.version;
  });
  t = (await import('./useTablero.js')).useTablero();
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

it('una semana sin iniciar sale de la pauta y no se guarda hasta el primer cambio', async () => {
  await t.leerSemana(LUNES);
  expect(t.tablero(LUNES).huecos.every((h) => !h.prevista)).toBe(true);
  expect(datos.guardarTablero).not.toHaveBeenCalled();
  t.colocar('carne_roja', LUNES_COMIDA); // no está en la pauta: no cambia nada
  expect(t.guardando.value).toBe(false);
});

it('varios cambios seguidos se ven al momento y se guardan en orden', async () => {
  await t.leerSemana(LUNES);
  t.colocar('pescado_azul', LUNES_COMIDA);
  t.colocar('huevo', MARTES_CENA);
  t.comer(LUNES_COMIDA, 'huevo');
  expect(comida(LUNES_COMIDA)).toMatchObject({ proteina: 'huevo', prevista: 'pescado_azul' });
  await quieto();
  expect(servidor.version).toBe(3);
  await t.leerSemana(LUNES);
  expect(comida(LUNES_COMIDA)).toMatchObject({ proteina: 'huevo', prevista: 'pescado_azul' });
  expect(prevista(MARTES_CENA)).toBe('huevo');
});

it('si ha cambiado en otro dispositivo, se enseña lo guardado y se avisa', async () => {
  await t.leerSemana(LUNES);
  t.colocar('huevo', LUNES_COMIDA);
  await quieto();
  servidor.version++;
  servidor.huecos = servidor.huecos.map((h) => (h.fecha === LUNES ? { ...h, proteina_id: 'pescado_azul' } : h));
  t.retirar(LUNES_COMIDA);
  t.colocar('huevo', MARTES_CENA); // partía del cambio rechazado: también se descarta
  await quieto();
  expect(t.errorGuardado.value).toBe('error.tablero_cambiado');
  expect(prevista(LUNES_COMIDA)).toBe('pescado_azul');
  expect(prevista(MARTES_CENA)).toBeNull();
  t.colocar('huevo', MARTES_CENA);
  await quieto();
  expect(t.errorGuardado.value).toBe('');
  expect(prevista(MARTES_CENA)).toBe('huevo');
});

it('sin conexión, vuelve a lo guardado y no se queda a medias', async () => {
  await t.leerSemana(LUNES);
  t.colocar('huevo', LUNES_COMIDA);
  await quieto();
  datos.guardarTablero.mockRejectedValueOnce(new TypeError('Failed to fetch'));
  datos.leerTablero.mockRejectedValueOnce(new TypeError('Failed to fetch'));
  t.comer(LUNES_COMIDA, 'huevo');
  await quieto();
  expect(t.errorGuardado.value).toBe('error.conexion');
  expect(comida(LUNES_COMIDA)).toBeNull();
  expect(prevista(LUNES_COMIDA)).toBe('huevo');
});

it('si se guardó pero se perdió la respuesta, enseña lo guardado', async () => {
  await t.leerSemana(LUNES);
  const guardar = datos.guardarTablero.getMockImplementation();
  datos.guardarTablero.mockImplementationOnce(async (...a) => { await guardar(...a); throw new TypeError('Failed to fetch'); });
  t.comer(LUNES_COMIDA, 'huevo');
  await quieto();
  expect(comida(LUNES_COMIDA).proteina).toBe('huevo');
});

it('una lectura que llega tarde no pisa lo que se acaba de cambiar', async () => {
  await t.leerSemana(LUNES);
  const lectura = pausa();
  datos.leerTablero.mockImplementationOnce(async () => { await lectura.promesa; return { version: 0, huecos: null }; });
  const leida = t.leerSemana(LUNES);
  await new Promise((r) => setTimeout(r));
  t.comer(LUNES_COMIDA, 'huevo');
  await quieto();
  lectura.soltar();
  await leida;
  expect(comida(LUNES_COMIDA).proteina).toBe('huevo');
});

it('una lectura pedida durante un guardado no esconde lo que se registra después', async () => {
  await t.leerSemana(LUNES);
  const guardado = pausa();
  const guardar = datos.guardarTablero.getMockImplementation();
  datos.guardarTablero.mockImplementationOnce(async (...a) => { await guardado.promesa; return guardar(...a); });
  t.comer(LUNES_COMIDA, 'huevo');
  const leida = t.leerSemana(LUNES);
  t.comer(claveHueco(LUNES, 'cena'), 'queso');
  guardado.soltar();
  await leida;
  await quieto();
  expect(comida(claveHueco(LUNES, 'cena')).proteina).toBe('queso');
  t.colocar('huevo', MARTES_CENA);
  await quieto();
  expect(t.errorGuardado.value).toBe('');
  expect(servidor.comidas).toHaveLength(2);
});

it('un detalle que no se pudo guardar no se pierde', async () => {
  await t.leerSemana(LUNES);
  t.comer(LUNES_COMIDA, 'huevo');
  await quieto();
  datos.guardarTablero.mockRejectedValueOnce(new TypeError('Failed to fetch'));
  const detalle = { ...comida(LUNES_COMIDA).detalle, nota: 'Truita' };
  t.detallar(LUNES_COMIDA, detalle);
  await quieto();
  expect(comida(LUNES_COMIDA).detalle.nota).toBe('');
  expect(t.borrador(LUNES_COMIDA)).toEqual(detalle);
  t.detallar(LUNES_COMIDA, detalle);
  await quieto();
  expect(t.borrador(LUNES_COMIDA)).toBeNull();
  expect(t.detallar(MARTES_CENA, detalle)).toBe(false);
});

it('si algo falla al cerrar la sesión, no se sale', async () => {
  await t.leerSemana(LUNES);
  datos.guardarTablero.mockRejectedValueOnce(new TypeError('Failed to fetch'));
  t.comer(LUNES_COMIDA, 'huevo');
  await expect(globalThis.salir(false)).rejects.toThrow('tablero_sin_guardar');
});

it('el detalle se guarda, y corregir la proteína conserva el resto', async () => {
  await t.leerSemana(LUNES);
  t.comer(LUNES_COMIDA, 'huevo');
  t.detallar(LUNES_COMIDA, { ...comida(LUNES_COMIDA).detalle, alimento_proteina_id: 'huevo', raciones_verdura: 1, nota: 'Truita' });
  t.comer(LUNES_COMIDA, 'pescado_azul');
  await quieto();
  expect(servidor.comidas).toEqual([{ ...comidaParaGuardar(t.tablero(LUNES), LUNES_COMIDA) }]);
  expect(servidor.comidas[0]).toMatchObject({ proteina_id: 'pescado_azul', alimento_proteina_id: null, raciones_verdura: 1, nota: 'Truita' });
});

it('cerrar la sesión espera a que termine de guardar', async () => {
  await t.leerSemana(LUNES);
  t.comer(LUNES_COMIDA, 'huevo');
  await globalThis.salir(false);
  expect(servidor.comidas).toHaveLength(1);
});

const conMenu = (cambios = {}) => ({
  estado: 'publicado', vigente_desde: LUNES,
  huecos: Array.from({ length: 14 }, (_, i) => ({
    dia: Math.floor(i / 2) + 1, momento: i % 2 ? 'cena' : 'comida', proteina_id: i < 3 ? 'huevo' : null, plato_id: i < 3 ? `plato-${i}` : null
  })), ...cambios
});
it('una semana sin iniciar empieza con las proteínas del menú, sin pasar de la pauta', async () => {
  menus = [conMenu()];
  await t.leerSemana(LUNES);
  // El menú lleva tres huevos y la pauta, dos: sobra el último
  expect(t.tablero(LUNES).huecos.filter((h) => h.prevista).map((h) => h.clave)).toEqual([LUNES_COMIDA, claveHueco(LUNES, 'cena')]);
  expect(datos.guardarTablero).not.toHaveBeenCalled();
});
it('una semana ya iniciada no se vuelve a llenar con el menú', async () => {
  await t.leerSemana(LUNES);
  t.colocar('pescado_azul', MARTES_CENA);
  await quieto();
  menus = [conMenu()];
  await t.leerSemana(LUNES);
  expect(t.tablero(LUNES).huecos.filter((h) => h.prevista).map((h) => h.prevista)).toEqual(['pescado_azul']);
});
it('propone el plato del menú solo si en ese hueco sigue la misma proteína', async () => {
  menus = [conMenu()];
  await t.leerSemana(LUNES);
  const hueco = (clave) => t.tablero(LUNES).huecos.find((h) => h.clave === clave);
  expect(t.platoPrevisto(hueco(LUNES_COMIDA))).toBe('plato-0');
  t.comer(LUNES_COMIDA, 'pescado_azul');
  expect(t.platoPrevisto(hueco(LUNES_COMIDA))).toBeNull();
  await quieto();
});
it('un menú que empieza más adelante aún no cuenta', async () => {
  menus = [conMenu({ vigente_desde: '2027-01-04' })];
  await t.leerSemana(LUNES);
  expect(t.tablero(LUNES).huecos.every((h) => !h.prevista)).toBe(true);
});
it('sin pauta, las raciones salen del menú', async () => {
  (await import('../datos/pautas.js')).leerPautas.mockImplementation(async () => []);
  menus = [conMenu()];
  await t.leerSemana(LUNES);
  expect(t.tablero(LUNES).huecos.filter((h) => h.prevista)).toHaveLength(3);
  expect(t.hayPlan(LUNES)).toBe(true);
});
