import 'vue'; // antes de simular document
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

vi.mock('./useSesion.js', () => ({ fichaId: { value: 'ficha' }, alSalir: () => {} }));
vi.mock('../datos/objetivos.js', () => ({ leerObjetivos: vi.fn(async () => []) }));
vi.mock('../datos/registros.js', () => ({ leerRegistros: vi.fn(), guardarRegistro: vi.fn() }));

const LUNES = '2026-12-28';
const servidor = {};
const pausa = () => { let soltar; const promesa = new Promise((r) => { soltar = r; }); return { promesa, soltar }; };
let datos;
let objetivos;
let r;

beforeEach(async () => {
  vi.resetModules();
  vi.stubGlobal('window', { addEventListener() {} });
  vi.stubGlobal('document', { addEventListener() {} });
  datos = await import('../datos/registros.js');
  objetivos = await import('../datos/objetivos.js');
  for (const k of Object.keys(servidor)) delete servidor[k];
  datos.leerRegistros.mockImplementation(async () => ({ [LUNES]: { ...servidor } }));
  // Igual que la base de datos: siFalta no pisa lo que haya
  datos.guardarRegistro.mockImplementation(async (ficha, fecha, tipo, { valor, siFalta }) => {
    if (valor === null) delete servidor[tipo];
    else if (!(siFalta && tipo in servidor)) servidor[tipo] = valor;
  });
  r = (await import('./useRegistros.js')).useRegistros();
});
afterEach(() => vi.unstubAllGlobals());

it('una lectura pedida durante un guardado no pisa el valor nuevo', async () => {
  servidor.fruta = 1;
  await r.leerSemana(LUNES);
  const escritura = pausa();
  const lectura = pausa();
  const guardar = datos.guardarRegistro.getMockImplementation();
  datos.guardarRegistro.mockImplementationOnce(async (...a) => { await escritura.promesa; return guardar(...a); });
  datos.leerRegistros.mockImplementationOnce(async () => { const foto = { ...servidor }; await lectura.promesa; return { [LUNES]: foto }; });

  const fin = r.apuntar(LUNES, 'fruta', 2);
  const leida = r.leerSemana(LUNES);
  escritura.soltar();
  await fin;
  lectura.soltar();
  await leida;
  expect(r.valor(LUNES, 'fruta')).toBe(2);
});

it('lo apuntado mientras llega una lectura se conserva', async () => {
  const lectura = pausa();
  datos.leerRegistros.mockImplementationOnce(async () => { await lectura.promesa; return {}; });
  const leida = r.leerSemana(LUNES);
  await r.apuntar(LUNES, 'fruta', 3);
  lectura.soltar();
  await leida;
  expect(r.valor(LUNES, 'fruta')).toBe(3);
});

it('«El resto, cero» guarda el cero aunque hubiera un borrado pendiente', async () => {
  servidor.cardio = 45;
  await r.leerSemana(LUNES);
  datos.guardarRegistro.mockRejectedValueOnce(new Error('Failed to fetch'));
  await r.apuntar(LUNES, 'cardio', null);
  await r.apuntar(LUNES, 'cardio', 0, true);
  expect(servidor.cardio).toBe(0);
});

it('«El resto, cero» no pisa lo apuntado desde otro dispositivo', async () => {
  await r.leerSemana(LUNES);
  servidor.fruta = 2;
  await r.apuntar(LUNES, 'fruta', 0, true);
  expect(servidor.fruta).toBe(2);
});

it('una lectura antigua no devuelve los objetivos a la versión anterior', async () => {
  objetivos.leerObjetivos.mockResolvedValueOnce(['viejos']);
  await r.leerSemana(LUNES);
  const lectura = pausa();
  datos.leerRegistros.mockImplementationOnce(async () => { await lectura.promesa; return {}; });
  const lenta = r.leerSemana(LUNES);
  objetivos.leerObjetivos.mockResolvedValueOnce(['nuevos']);
  await r.refrescar(LUNES);
  lectura.soltar();
  await lenta;
  expect(r.versiones.value).toEqual(['nuevos']);
});
