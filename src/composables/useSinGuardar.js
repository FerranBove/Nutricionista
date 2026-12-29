import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { onBeforeRouteLeave, onBeforeRouteUpdate } from 'vue-router';

// Avisa antes de perder los cambios de un formulario. `dialogo` es la referencia a
// un <DialogoSinGuardar>.
export function useSinGuardar(formulario, dialogo) {
  const original = ref(JSON.stringify(formulario));
  const sucio = computed(() => JSON.stringify(formulario) !== original.value);

  const puedeSalir = () => !sucio.value || dialogo.value.preguntar();
  onBeforeRouteLeave(puedeSalir);
  onBeforeRouteUpdate(puedeSalir);
  const alCerrar = (e) => { if (sucio.value) e.preventDefault(); };
  onMounted(() => window.addEventListener('beforeunload', alCerrar));
  onBeforeUnmount(() => window.removeEventListener('beforeunload', alCerrar));

  return {
    sucio,
    // Una copia para enviar: lo que se escriba mientras se guarda sigue pendiente
    copiar: () => JSON.stringify(formulario),
    marcar(copia = JSON.stringify(formulario)) { original.value = copia; }
  };
}
