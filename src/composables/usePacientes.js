import { ref } from 'vue';
import { claveError } from '../datos/errores.js';
import { listarPacientes } from '../datos/pacientes.js';

// La lista se comparte con la ficha, que la refresca al guardar
const pacientes = ref(null);
const error = ref('');

async function cargar() {
  error.value = '';
  try {
    pacientes.value = await listarPacientes();
  } catch (e) {
    console.error(e);
    error.value = claveError(e);
  }
}

export const usePacientes = () => ({ pacientes, error, cargar });
