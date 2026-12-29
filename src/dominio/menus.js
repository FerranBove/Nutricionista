// Menús (PLAN.md, 2.5 y 2.6).
//
// hueco  = { dia: 1-7, momento, proteina_id, plato_id, bloqueado }, 14 en orden
// plato  = { id, proteina_id, apto_comida, apto_cena, apto_taper, ingredientes_completos,
//            archivado, alimentos: [{ alimento_id, papel, opcional }] }
// perfil = { alergenos: [id], alergia: [alimento_id], noGusta: [alimento_id], otras, taper: [1-7] }
// diccionario = Map de alimento_id a { id, categoria_id, alergenos: [id] }
import { MAX_RACIONES, PROTEINAS, cantidadDe, pautaVigente } from './pauta.js';
import { MOMENTOS } from './tablero.js';
import { sumarDias } from './fechas.js';

export const huecosVacios = () =>
  Array.from({ length: MAX_RACIONES }, (_, i) => ({
    dia: Math.floor(i / 2) + 1, momento: MOMENTOS[i % 2], proteina_id: null, plato_id: null, bloqueado: false
  }));

// En orden, y con los 14 aunque falte alguno
export const ordenarHuecos = (huecos) =>
  huecosVacios().map((v) => ({ ...v, ...huecos.find((h) => h.dia === v.dia && h.momento === v.momento) }));

// El que vale en una semana: el último publicado que ya ha empezado
export const menuVigente = (menus, lunes) => pautaVigente(menus.filter((m) => m.estado === 'publicado'), lunes);

// Los que ya no valen, del más reciente al más antiguo. `hasta` es el último día que valió;
// nulo si se retiró, porque no se sabe cuándo.
export function menusAnteriores(menus, lunes) {
  const actual = menuVigente(menus, lunes);
  const inicios = menus.filter((m) => m.estado === 'publicado').map((m) => m.vigente_desde).sort();
  return menus.filter((m) => m !== actual && m.estado !== 'borrador' && m.vigente_desde <= lunes)
    .map((m) => {
      const siguiente = m.estado === 'publicado' && inicios.find((d) => d > m.vigente_desde);
      return { ...m, hasta: siguiente ? sumarDias(siguiente, -1) : null };
    })
    .toSorted((a, b) => b.vigente_desde.localeCompare(a.vigente_desde) || (b.publicado_at ?? '').localeCompare(a.publicado_at ?? ''));
}

// ----------------------------------------------------------------- Alergias

export const hayAlergias = (perfil) =>
  perfil.alergenos.length > 0 || perfil.alergia.length > 0 || Boolean(perfil.otras?.trim());

// Por qué un alimento está prohibido: [id de alérgeno] o ['alimento']; vacío si no lo está.
// Un alimento que no está en el diccionario no se puede comprobar: se trata como prohibido.
function motivosAlimento(id, perfil, diccionario) {
  const alimento = diccionario.get(id);
  if (!alimento) return ['desconocido'];
  return [
    ...(perfil.alergia.includes(id) ? ['alimento'] : []),
    ...alimento.alergenos.filter((a) => perfil.alergenos.includes(a))
  ];
}

// Lo que impide servir un plato: [{ tipo: 'alergia', alimento_id, motivos }, { tipo: 'incompleto' }].
// Los ingredientes opcionales cuentan igual que los demás.
export function conflictos(plato, perfil, diccionario) {
  if (!hayAlergias(perfil)) return [];
  const lista = plato.alimentos
    .map(({ alimento_id }) => ({ tipo: 'alergia', alimento_id, motivos: motivosAlimento(alimento_id, perfil, diccionario) }))
    .filter((c) => c.motivos.length);
  if (!plato.ingredientes_completos || !plato.alimentos.length) lista.push({ tipo: 'incompleto' });
  return lista;
}

// Si el paciente no puede comer ningún alimento de una proteína
export function proteinaProhibida(proteina, perfil, diccionario) {
  const suyos = [...diccionario.values()].filter((a) => a.categoria_id === proteina);
  return suyos.length > 0 && suyos.every((a) => motivosAlimento(a.id, perfil, diccionario).length > 0);
}

// Lo que hay que avisar de un hueco: un plato que no puede comer, que no se ha podido
// leer, o solo una proteína de la que no puede comer nada.
export function conflictosHueco(h, plato, perfil, diccionario) {
  if (plato) return conflictos(plato, perfil, diccionario);
  if (h.plato_id) return [{ tipo: 'incompleto' }];
  return h.proteina_id && proteinaProhibida(h.proteina_id, perfil, diccionario) ? [{ tipo: 'proteina' }] : [];
}

// Pacientes con un menú publicado, en vigor o futuro, que tiene algo que no pueden comer.
// publicados: [{ vigente_desde, estado, huecos, paciente: ficha }]
export function afectados(publicados, platos, diccionario, lunes) {
  const porId = new Map(platos.map((p) => [p.id, p]));
  const fichas = new Map(publicados.map((m) => [m.paciente.id, m.paciente]));
  return [...fichas.values()].filter((ficha) => {
    const suyos = publicados.filter((m) => m.paciente.id === ficha.id);
    const actual = menuVigente(suyos, lunes);
    const perfil = perfilDe(ficha);
    return suyos.filter((m) => m === actual || m.vigente_desde > lunes)
      .some((m) => m.huecos.some((h) => conflictosHueco(h, porId.get(h.plato_id), perfil, diccionario).length));
  });
}

// --------------------------------------------------------------- Raciones

// { [proteina]: { pauta, menu } } de las siete
export function recuento(huecos, raciones) {
  return Object.fromEntries(PROTEINAS.map((p) => [p, {
    pauta: raciones[p] ?? 0, menu: huecos.filter((h) => h.proteina_id === p).length
  }]));
}

export const aptoPara = (plato, momento) => (momento === 'comida' ? plato.apto_comida : plato.apto_cena);

// Las cantidades de un plato según la pauta, sin inventar ninguna:
// [{ papel, alimentos: [id], cantidad }]. cantidad null = sin definir.
export function cantidadesPlato(plato, pauta, momento, diccionario) {
  const grupo = (papel, categoria) => {
    const suyos = plato.alimentos.filter((a) => a.papel === papel).map((a) => a.alimento_id);
    if (!suyos.length && !categoria) return [];
    // La cantidad es del grupo entero. Con varios alimentos, manda la de la categoría.
    const alimento = suyos.length === 1 ? suyos[0] : null;
    const de = categoria ?? diccionario.get(suyos[0])?.categoria_id;
    return [{ papel, alimentos: suyos, cantidad: cantidadDe(pauta, momento, { alimento, categoria: de }) }];
  };
  return [...grupo('proteina', plato.proteina_id), ...grupo('hidrato')];
}

// Lo que el paciente vería «sin definir»: [{ momento, alimento, categoria }], sin repetir.
// alimento es nulo si la cantidad que falta es la de todo el grupo.
export function cantidadesQueFaltan(huecos, platoDe, pauta, diccionario) {
  const faltan = new Map();
  for (const h of huecos) {
    const plato = platoDe(h.plato_id) ?? { proteina_id: h.proteina_id, alimentos: [] };
    for (const c of cantidadesPlato(plato, pauta, h.momento, diccionario)) {
      if (c.cantidad) continue;
      const alimento = c.papel === 'hidrato' || c.alimentos.length === 1 ? c.alimentos[0] : null;
      faltan.set(`${h.momento} ${alimento ?? plato.proteina_id}`, { momento: h.momento, alimento, categoria: alimento ? null : plato.proteina_id });
    }
  }
  return [...faltan.values()];
}

// -------------------------------------------------------------- Generador

// Números al azar que se repiten con la misma semilla (mulberry32)
export function crearAzar(semilla) {
  let s = semilla >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Preferencias: cuanto más alto, más se evita. Dejar un hueco sin plato pesa más que todas juntas. Lo obligatorio no está aquí:
// los platos prohibidos ni siquiera son candidatos.
const PESO = {
  sinPlato: 1000, repetido: 12, noGusta: 8, mismaProteina: 6, legumbreCena: 5, sinTaper: 5, delAnterior: 4,
  noGustaOpcional: 2, mismoHidratoDia: 3, hidratoRepetido: 1
};
const VUELTAS = 4000;

// raciones: { [proteina]: n } de la pauta. huecos: los actuales; se respetan los bloqueados.
// anterior: ids de los platos del menú anterior.
// Devuelve { huecos, avisos } o { error } si los huecos bloqueados no dejan cumplir la pauta:
//   'bloqueados_de_mas' (más de una proteína que en la pauta) o 'no_caben'.
// avisos: [{ dia, momento, proteina_id, motivo }], con motivo 'sin_platos', 'momento' o 'alergia'.
export function generar({ raciones, huecos, platos, perfil, diccionario, anterior = [], semilla }) {
  const azar = crearAzar(semilla);
  const entero = (n) => Math.floor(azar() * n);
  const base = ordenarHuecos(huecos);
  const libres = base.map((h, i) => (h.bloqueado ? -1 : i)).filter((i) => i >= 0);

  const cuenta = recuento(base.filter((h) => h.bloqueado), raciones);
  if (PROTEINAS.some((p) => cuenta[p].menu > cuenta[p].pauta)) return { error: 'bloqueados_de_mas' };
  const bolsa = PROTEINAS.flatMap((p) => Array(cuenta[p].pauta - cuenta[p].menu).fill(p));
  if (bolsa.length > libres.length) return { error: 'no_caben' };
  while (bolsa.length < libres.length) bolsa.push(null);
  for (let i = bolsa.length - 1; i > 0; i--) {
    const j = entero(i + 1);
    [bolsa[i], bolsa[j]] = [bolsa[j], bolsa[i]];
  }

  // Los que cumplen todo lo obligatorio, por proteína y momento
  const activos = platos.filter((p) => !p.archivado);
  const permitidos = activos.filter((p) => !conflictos(p, perfil, diccionario).length);
  const memoria = new Map();
  function candidatos(proteina, momento) {
    const clave = momento === 'comida' ? proteina : `${proteina} cena`;
    if (!memoria.has(clave)) memoria.set(clave, permitidos.filter((p) => p.proteina_id === proteina && aptoPara(p, momento)));
    return memoria.get(clave);
  }
  const alAzar = (proteina, momento) => {
    const lista = candidatos(proteina, momento);
    return lista.length ? lista[entero(lista.length)].id : null;
  };

  // Lo que cuesta cada plato por sí solo. Se calcula una vez: se consulta miles de veces.
  const previos = new Set(anterior);
  const fichas = new Map(platos.map((p) => [p.id, {
    id: p.id,
    taper: p.apto_taper,
    hidrato: p.alimentos.find((x) => x.papel === 'hidrato')?.alimento_id ?? null,
    coste: (previos.has(p.id) ? PESO.delAnterior : 0) + p.alimentos.reduce((n, x) =>
      n + (perfil.noGusta.includes(x.alimento_id) ? (x.opcional ? PESO.noGustaOpcional : PESO.noGusta) : 0), 0)
  }]));
  const conTaper = base.map((h) => h.momento === 'comida' && perfil.taper.includes(h.dia));

  // proteinas y puestos: lo que hay en cada uno de los 14 huecos (los pares son comidas)
  const proteinas = base.map((h) => h.proteina_id);
  const puestos = base.map((h) => fichas.get(h.plato_id) ?? null);
  function coste() {
    let total = 0;
    for (let i = 0; i < puestos.length; i++) {
      const cena = i % 2 === 1;
      if (cena && proteinas[i] === 'legumbre') total += PESO.legumbreCena;
      if (cena && proteinas[i] && proteinas[i] === proteinas[i - 1]) total += PESO.mismaProteina;
      const plato = puestos[i];
      if (!plato) {
        if (proteinas[i]) total += PESO.sinPlato;
        continue;
      }
      total += plato.coste;
      if (conTaper[i] && !plato.taper) total += PESO.sinTaper;
      if (cena && plato.hidrato && plato.hidrato === puestos[i - 1]?.hidrato) total += PESO.mismoHidratoDia;
      // Cada repetición se cuenta una vez: al llegar a ella
      let antes = false;
      let conHidrato = 0;
      for (let j = 0; j < i; j++) {
        if (puestos[j] === plato) antes = true;
        if (plato.hidrato && puestos[j]?.hidrato === plato.hidrato) conHidrato++;
      }
      if (antes) total += PESO.repetido;
      if (conHidrato >= 2) total += PESO.hidratoRepetido;
    }
    return total;
  }

  // Se parte de un reparto al azar y se prueban cambios pequeños, quedándose con los
  // que no empeoran. Ningún cambio altera cuántas raciones hay de cada proteína.
  const poner = (i, proteina) => {
    proteinas[i] = proteina;
    puestos[i] = fichas.get(alAzar(proteina, base[i].momento)) ?? null;
  };
  libres.forEach((i, n) => poner(i, bolsa[n]));
  let mejor = coste();
  for (let v = 0; v < VUELTAS && libres.length && mejor > 0; v++) {
    const a = libres[entero(libres.length)];
    const b = libres[entero(libres.length)];
    const [pa, pb, xa, xb] = [proteinas[a], proteinas[b], puestos[a], puestos[b]];
    if (a !== b && azar() < 0.5) {
      poner(a, pb);
      poner(b, pa);
    } else {
      poner(a, pa);
    }
    const suyo = coste();
    if (suyo <= mejor) {
      mejor = suyo;
    } else {
      [proteinas[a], proteinas[b], puestos[a], puestos[b]] = [pa, pb, xa, xb];
    }
  }
  const actual = base.map((h, i) => (h.bloqueado ? h : { ...h, proteina_id: proteinas[i], plato_id: puestos[i]?.id ?? null }));

  const avisos = actual.filter((h) => !h.bloqueado && h.proteina_id && !h.plato_id).map((h) => {
    const suyos = activos.filter((p) => p.proteina_id === h.proteina_id);
    const aptos = suyos.filter((p) => aptoPara(p, h.momento));
    const motivo = !suyos.length ? 'sin_platos' : !aptos.length ? 'momento' : 'alergia';
    return { dia: h.dia, momento: h.momento, proteina_id: h.proteina_id, motivo };
  });
  return { huecos: actual, avisos };
}

// ------------------------------------------------------ Antes de publicar

// Lo que impide publicar. Es lo mismo que comprueba la base de datos.
export function impedimentos(huecos, platos, perfil, diccionario) {
  return huecos.filter((h) => h.plato_id).flatMap((h) => {
    const plato = platos.find((p) => p.id === h.plato_id);
    // Un plato que no se ha podido leer no se puede dar por bueno
    if (!plato) return [{ dia: h.dia, momento: h.momento, plato_id: h.plato_id, conflictos: [{ tipo: 'incompleto' }] }];
    const suyos = conflictos(plato, perfil, diccionario);
    return suyos.length ? [{ dia: h.dia, momento: h.momento, plato_id: h.plato_id, conflictos: suyos }] : [];
  });
}

// ------------------------------------------------------------------ Ayudas

// Lo que el generador necesita saber de una ficha (leerFicha)
export const perfilDe = (ficha) => {
  const conMotivo = (motivo) => ficha.paciente_alimentos.filter((a) => a.motivo === motivo).map((a) => a.alimento_id);
  return {
    alergenos: ficha.paciente_alergenos.map((a) => a.alergeno_id), alergia: conMotivo('alergia'),
    noGusta: conMotivo('no_gusta'), otras: ficha.otras_alergias ?? '', taper: ficha.dias_taper ?? []
  };
};

export const alergenosDe = (alimentos, diccionario) =>
  [...new Set(alimentos.flatMap((a) => diccionario.get(a.alimento_id)?.alergenos ?? []))];

// El papel más probable de un ingrediente al añadirlo a un plato
export function papelDe(categoria, proteina) {
  if (categoria === 'hidrato' || categoria === 'verdura') return categoria;
  return categoria === proteina ? 'proteina' : 'otro';
}
