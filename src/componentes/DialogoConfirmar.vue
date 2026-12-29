<script setup>
import { ref, useId } from 'vue';
import { useI18n } from 'vue-i18n';

defineProps({
  titulo: { type: String, required: true },
  texto: { type: String, required: true },
  accion: { type: String, required: true }
});
const { t } = useI18n();
const id = useId();
const dialogo = ref(null);
let resolver = null;

// Devuelve una promesa: true solo si se pulsa el botón de la acción
function preguntar() {
  dialogo.value.showModal();
  return new Promise((r) => { resolver = r; });
}
function responder(respuesta) {
  resolver?.(respuesta);
  resolver = null;
  dialogo.value?.close(); // puede haberse quitado ya de la página
}
defineExpose({ preguntar });
</script>

<template>
  <dialog ref="dialogo" :aria-labelledby="`${id}-t`" :aria-describedby="`${id}-d`" @close="responder(false)">
    <h2 :id="`${id}-t`">{{ titulo }}</h2>
    <p :id="`${id}-d`">{{ texto }}</p>
    <div class="botones">
      <button type="button" class="boton" @click="responder(false)">{{ t('comun.cancelar') }}</button>
      <button type="button" class="boton boton-peligro" @click="responder(true)">{{ accion }}</button>
    </div>
  </dialog>
</template>

<style scoped>
dialog {
  width: min(30rem, calc(100% - 24px));
  padding: 24px;
  border: 0;
  background: var(--superficie);
  color: var(--tinta);
}
dialog::backdrop { background: rgb(42 27 51 / 0.55); }
p { margin: 12px 0 24px; overflow-wrap: anywhere; }
</style>
