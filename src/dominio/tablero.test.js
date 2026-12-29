import { describe, expect, it } from 'vitest';
import {
  ajustar, borrarRegistro, buscarHueco, claveHueco, colocar, crearTablero,
  mover, registrar, resumen, retirar, sugerenciaDe
} from './tablero.js';

const LUNES = '2026-12-28';
const DOMINGO = '2027-01-03';
const PAUTA = {
  huevo: 4, carne_blanca: 3, pescado_blanco: 2, legumbre: 2,
  pescado_azul: 1, carne_roja: 1, queso: 1
};
const MENU = [
  'pescado_azul', 'carne_blanca', 'legumbre', 'huevo', 'carne_blanca', 'pescado_blanco',
  'carne_roja', 'huevo', 'legumbre', 'queso', 'pescado_blanco', 'huevo', 'carne_blanca', 'huevo'
];
const nuevo = () => crearTablero(LUNES, PAUTA, MENU);
const lunesComida = claveHueco(LUNES, 'comida');
const lunesCena = claveHueco(LUNES, 'cena');
const martesComida = claveHueco('2026-12-29', 'comida');
const domingoCena = claveHueco(DOMINGO, 'cena');
const comer = (t, clave, p) => registrar(t, clave, p, DOMINGO).tablero;

describe('inicio de la semana', () => {
  it('empieza con el menú, y sin menú todo queda por colocar', () => {
    expect(resumen(nuevo(), 'huevo')).toEqual({ pauta: 4, comidas: 0, colocadas: 4, porColocar: 0, exceso: 0 });
    const vacio = crearTablero(LUNES, PAUTA);
    expect(vacio.huecos).toHaveLength(14);
    expect(resumen(vacio, 'huevo').porColocar).toBe(4);
  });
});

describe('cambio de pauta con la semana iniciada', () => {
  it('quita las últimas tarjetas que sobran y la suma vuelve a cuadrar', () => {
    const t = comer(nuevo(), claveHueco('2026-12-29', 'cena'), 'huevo');
    const pauta = { ...PAUTA, huevo: 2, legumbre: 4 };
    const r = ajustar({ ...t, pauta });
    expect(r.huecos.filter((h) => h.prevista === 'huevo').map((h) => h.clave)).toEqual([claveHueco('2026-12-31', 'cena')]);
    for (const [p, n] of Object.entries(pauta)) {
      const { comidas, colocadas, porColocar } = resumen(r, p);
      expect(comidas + colocadas + porColocar, p).toBe(n);
    }
  });
  it('lo ya comido no se toca, y si no sobra nada es el mismo tablero', () => {
    const t = comer(nuevo(), lunesComida, 'huevo');
    const r = ajustar({ ...t, pauta: { ...PAUTA, huevo: 0 } });
    expect(resumen(r, 'huevo')).toMatchObject({ comidas: 1, colocadas: 0, exceso: 1 });
    expect(ajustar(t)).toBe(t);
  });
});

describe('mover tarjetas', () => {
  it('intercambia dos tarjetas sin modificar el tablero original', () => {
    const t = nuevo();
    const r = mover(t, lunesComida, martesComida);
    expect(buscarHueco(r, lunesComida).prevista).toBe('legumbre');
    expect(buscarHueco(r, martesComida).prevista).toBe('pescado_azul');
    expect(t).toEqual(nuevo());
  });

  it('mueve a un hueco libre', () => {
    const r = mover(retirar(nuevo(), martesComida), lunesComida, martesComida);
    expect(buscarHueco(r, lunesComida).prevista).toBeNull();
    expect(buscarHueco(r, martesComida).prevista).toBe('pescado_azul');
  });

  it('no mueve una comida registrada ni pone nada encima', () => {
    const t = comer(nuevo(), lunesComida, 'pescado_azul');
    expect(mover(t, lunesComida, martesComida)).toBe(t);
    expect(mover(t, martesComida, lunesComida)).toBe(t);
    expect(retirar(t, lunesComida)).toBe(t);
    expect(colocar(retirar(t, martesComida), 'legumbre', lunesComida).huecos[0].prevista).toBeNull();
  });

  it('al colocar sobre un hueco ocupado, la otra tarjeta queda por colocar', () => {
    const r = colocar(retirar(nuevo(), lunesComida), 'pescado_azul', martesComida);
    expect(buscarHueco(r, martesComida).prevista).toBe('pescado_azul');
    expect(resumen(r, 'legumbre').porColocar).toBe(1);
  });

  it('no coloca más tarjetas de las pendientes', () => {
    const t = nuevo();
    expect(colocar(t, 'huevo', lunesComida)).toBe(t);
  });
});

describe('registrar comidas', () => {
  it('ejemplo del lunes: tocaba pescado azul y se come huevo', () => {
    const { tablero, retirada } = registrar(nuevo(), lunesComida, 'huevo', LUNES);
    expect(retirada).toEqual({ clave: domingoCena, proteina: 'huevo', sugerida: 'pescado_azul' });
    const libre = buscarHueco(tablero, domingoCena);
    expect(libre.prevista).toBeNull();
    expect(sugerenciaDe(tablero, libre)).toBe('pescado_azul');
    expect(resumen(tablero, 'pescado_azul').porColocar).toBe(1);
    expect(resumen(tablero, 'huevo')).toMatchObject({ comidas: 1, colocadas: 3, porColocar: 0 });
  });

  it('la sugerencia desaparece si la proteína se coloca en otro sitio', () => {
    let t = comer(nuevo(), lunesComida, 'huevo');
    t = colocar(t, 'pescado_azul', martesComida);
    expect(sugerenciaDe(t, buscarHueco(t, domingoCena))).toBeNull();
  });

  it('comer lo previsto no recoloca nada', () => {
    const { tablero, retirada } = registrar(nuevo(), lunesComida, 'pescado_azul', LUNES);
    expect(retirada).toBeNull();
    expect(tablero.huecos.slice(1)).toEqual(nuevo().huecos.slice(1));
  });

  it('si había una pendiente, no retira ninguna colocada', () => {
    const { retirada } = registrar(retirar(nuevo(), domingoCena), lunesComida, 'huevo', LUNES);
    expect(retirada).toBeNull();
  });

  it('permite pasarse de la pauta y muestra el exceso', () => {
    let t = comer(nuevo(), lunesComida, 'pescado_azul');
    t = comer(t, lunesCena, 'pescado_azul');
    expect(resumen(t, 'pescado_azul')).toMatchObject({ comidas: 2, porColocar: 0, exceso: 1 });
    expect(resumen(t, 'carne_blanca').porColocar).toBe(1);
  });

  it('registra una comida sin proteína y deja pendiente la prevista', () => {
    const t = comer(nuevo(), lunesComida, null);
    expect(buscarHueco(t, lunesComida).comida).toEqual({ proteina: null, prevista: 'pescado_azul' });
    expect(resumen(t, 'pescado_azul').porColocar).toBe(1);
  });

  it('no registra en fechas futuras', () => {
    const t = nuevo();
    expect(registrar(t, martesComida, 'legumbre', LUNES).tablero).toBe(t);
  });

  it('deshacer tras comer lo previsto deja el tablero como estaba', () => {
    expect(borrarRegistro(comer(nuevo(), lunesComida, 'pescado_azul'), lunesComida)).toEqual(nuevo());
  });

  it('deshacer devuelve la tarjeta prevista a su hueco, pero no la que se retiró', () => {
    const t = borrarRegistro(comer(nuevo(), lunesComida, 'huevo'), lunesComida);
    expect(buscarHueco(t, lunesComida)).toMatchObject({ prevista: 'pescado_azul', comida: null });
    expect(buscarHueco(t, domingoCena).prevista).toBeNull();
    expect(resumen(t, 'huevo').porColocar).toBe(1);
  });

  it('deshacer recuerda lo previsto aunque se haya corregido el registro', () => {
    const t = comer(comer(nuevo(), lunesComida, 'huevo'), lunesComida, 'queso');
    expect(buscarHueco(borrarRegistro(t, lunesComida), lunesComida).prevista).toBe('pescado_azul');
  });

  it('deshacer deja el hueco libre si la prevista ya está en otro sitio', () => {
    let t = colocar(comer(nuevo(), lunesComida, 'huevo'), 'pescado_azul', domingoCena);
    t = borrarRegistro(t, lunesComida);
    expect(buscarHueco(t, lunesComida)).toMatchObject({ prevista: null, comida: null });
    expect(resumen(t, 'pescado_azul')).toMatchObject({ colocadas: 1, porColocar: 0 });
  });

  it('corregir un registro recalcula las dos proteínas', () => {
    const t = comer(comer(nuevo(), lunesComida, 'huevo'), lunesComida, 'pescado_azul');
    expect(resumen(t, 'huevo')).toMatchObject({ comidas: 0, colocadas: 3, porColocar: 1 });
    expect(resumen(t, 'pescado_azul')).toMatchObject({ comidas: 1, porColocar: 0, exceso: 0 });
  });
});

describe('invariante', () => {
  // Generador con semilla, para poder repetir un fallo
  const azar = (semilla) => () => {
    semilla = (semilla + 0x6d2b79f5) | 0;
    let x = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };

  it('se cumple tras cualquier secuencia de acciones', () => {
    const proteinas = Object.keys(PAUTA);
    for (let semilla = 1; semilla <= 300; semilla++) {
      const r = azar(semilla);
      const uno = (lista) => lista[Math.floor(r() * lista.length)];
      let t = semilla % 2 ? nuevo() : crearTablero(LUNES, PAUTA);
      for (let paso = 0; paso < 40; paso++) {
        const clave = uno(t.huecos).clave;
        t = uno([
          () => mover(t, clave, uno(t.huecos).clave),
          () => colocar(t, uno(proteinas), clave),
          () => retirar(t, clave),
          () => comer(t, clave, uno([...proteinas, null])),
          () => borrarRegistro(t, clave)
        ])();
        for (const p of proteinas) {
          const s = resumen(t, p);
          const contexto = `semilla ${semilla}, paso ${paso}, ${p}`;
          if (s.exceso) expect(s.colocadas, contexto).toBe(0);
          else expect(s.comidas + s.colocadas + s.porColocar, contexto).toBe(s.pauta);
        }
      }
    }
  });
});
