// Guardado automático: se envía de uno en uno y de cada clave solo cuenta lo último.
// Si un envío falla, lo pendiente se conserva hasta reintentar.
// detener(error): si es verdad (sin red), no se prueba con el resto. Con cualquier
// otro error se sigue: un registro rechazado no debe bloquear a los demás.
export function crearCola({ enviar, alCambiar = () => {}, detener = () => true }) {
  const pendientes = new Map();
  let error = null;
  let enCurso = null;

  const avisar = () => alCambiar({ pendientes: pendientes.size, error });

  async function recorrer() {
    const fallidas = new Map(); // caja → error
    for (;;) {
      const siguiente = [...pendientes].find(([, caja]) => !fallidas.has(caja));
      if (!siguiente) break;
      const [clave, caja] = siguiente;
      try {
        await enviar(clave, caja.valor);
      } catch (e) {
        fallidas.set(caja, e);
        if (detener(e)) break;
        continue;
      }
      // Si ha cambiado mientras se enviaba, queda pendiente el valor nuevo
      if (pendientes.get(clave) === caja) pendientes.delete(clave);
      avisar();
    }
    if (pendientes.size) error = [...fallidas.values()].at(-1) ?? null;
  }
  function vaciar() {
    enCurso ??= recorrer().finally(() => {
      enCurso = null;
      avisar();
    });
    return enCurso;
  }

  return {
    poner(clave, valor) {
      pendientes.set(clave, { valor });
      error = null;
      avisar();
      return vaciar();
    },
    // Indica si se ha guardado todo
    async reintentar() {
      if (pendientes.size) {
        error = null;
        avisar();
        await vaciar();
      }
      return pendientes.size === 0;
    },
    descartar() {
      pendientes.clear();
      error = null;
      avisar();
    },
    tiene: (clave) => pendientes.has(clave),
    claves: () => [...pendientes.keys()]
  };
}
