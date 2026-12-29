import { nextTick, ref } from 'vue';

// Un único mensaje para lectores de pantalla, mostrado en App.vue.
export const mensaje = ref('');

export async function anunciar(texto) {
  // Vaciar antes hace que también se lea un texto repetido
  mensaje.value = '';
  await nextTick();
  mensaje.value = texto;
}
