import { ref } from 'vue';
import { olvidarDiccionarios } from '../datos/diccionarios.js';
import { claveError } from '../datos/errores.js';
import { leerFicha } from '../datos/pacientes.js';
import { perfilDe } from '../dominio/menus.js';
import { cargarNombres } from './useDetalle.js';
import { fichaId } from './useSesion.js';

// Lo que hace falta para avisar al paciente si algo de su menú choca con sus alergias:
// la ficha, los platos y el diccionario. Mientras `perfil` sea nulo no se ha podido
// comprobar nada, y no se debe enseñar ningún plato como bueno.
const perfil = ref(null);
const error = ref('');

async function cargar() {
  error.value = '';
  // La ficha o los alérgenos pueden haber cambiado desde la última vez
  olvidarDiccionarios();
  try {
    const [ficha] = await Promise.all([leerFicha(fichaId.value), cargarNombres()]);
    perfil.value = perfilDe(ficha);
  } catch (e) {
    console.error(e);
    error.value = claveError(e);
  }
}
export const useMisAlergias = () => ({ perfil, error, cargar });
