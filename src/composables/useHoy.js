import { ref } from 'vue';
import { aTexto } from '../dominio/fechas.js';

// La app puede quedarse abierta, incluso a la vista, de un día para otro
export const hoy = ref(aTexto(new Date()));
export function ponerAlDia() {
  hoy.value = aTexto(new Date());
}
document.addEventListener('visibilitychange', ponerAlDia);
window.addEventListener('focus', ponerAlDia);
setInterval(ponerAlDia, 30_000);
