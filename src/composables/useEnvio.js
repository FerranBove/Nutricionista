import { ref } from 'vue';
import { claveError } from '../datos/errores.js';

// Una acción que tarda: evita enviarla dos veces y guarda la clave del error.
export function useEnvio() {
  const enviando = ref(false);
  const error = ref('');

  async function enviar(accion) {
    if (enviando.value) return false;
    enviando.value = true;
    error.value = '';
    try {
      await accion();
      return true;
    } catch (e) {
      console.error(e);
      error.value = claveError(e);
      return false;
    } finally {
      enviando.value = false;
    }
  }
  return { enviando, error, enviar };
}
