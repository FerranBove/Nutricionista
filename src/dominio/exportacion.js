// Todos los datos de un paciente en un solo objeto, para guardarlo como JSON.
// Los nombres de alimentos y platos van incluidos: el archivo se entiende sin la app.

// Campos internos que no dicen nada fuera de la base de datos
const INTERNOS = ['nutricionista_id', 'usuario_id', 'paciente_id', 'menu_id'];
function limpiar(valor) {
  if (Array.isArray(valor)) return valor.map(limpiar);
  if (valor === null || typeof valor !== 'object') return valor;
  return Object.fromEntries(Object.entries(valor).filter(([k]) => !INTERNOS.includes(k)).map(([k, v]) => [k, limpiar(v)]));
}

// Todos los identificadores guardados en campos con ese nombre, a cualquier nivel
function usados(valor, campos, encontrados = new Set()) {
  if (Array.isArray(valor)) valor.forEach((v) => usados(v, campos, encontrados));
  else if (valor && typeof valor === 'object') {
    for (const [k, v] of Object.entries(valor)) {
      if (campos.includes(k) && v) encontrados.add(v);
      else usados(v, campos, encontrados);
    }
  }
  return encontrados;
}

// datos = { ficha, objetivos, pautas, menus, registros, comidas, tablero, mediciones, notas, platos, alimentos, alergenos }
export function exportacion(datos, { hoy, notasPrivadas }) {
  const { ficha: { notas_privadas: privadas, ...ficha }, platos, alimentos, alergenos, ...resto } = datos;
  const contenido = limpiar({ ficha, ...resto });
  // Que el archivo diga si falta algo
  contenido.notas_privadas_incluidas = notasPrivadas;
  if (notasPrivadas) contenido.notas_privadas = privadas?.texto ?? '';
  const idsPlatos = usados(contenido, ['plato_id']);
  const suyos = limpiar(platos.filter((p) => idsPlatos.has(p.id)));
  const idsAlimentos = usados([contenido, suyos], ['alimento_id', 'alimento_proteina_id', 'alimento_hidrato_id']);
  const nombres = (lista, ids) => Object.fromEntries(lista.filter((x) => ids.has(x.id))
    .map((x) => [x.id, { ca: x.nombre_ca, es: x.nombre_es ?? x.nombre_ca }]));
  return {
    formato: 1,
    exportado: hoy,
    ...contenido,
    platos: suyos,
    nombres: { alimentos: nombres(alimentos, idsAlimentos), alergenos: nombres(alergenos, usados(contenido, ['alergeno_id'])) }
  };
}

// «maria-lopez-2026-12-29.json», sin tildes ni caracteres raros
export function nombreArchivo(nombre, hoy) {
  const limpio = nombre.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `${limpio || 'paciente'}-${hoy}.json`;
}
