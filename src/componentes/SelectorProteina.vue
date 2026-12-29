<script setup>
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { PROTEINAS } from '../composables/useMuestra.js';
import TarjetaProteina from './TarjetaProteina.vue';

const emit = defineEmits(['elegir']);
const { t } = useI18n();
const dialogo = ref(null);
const contexto = ref('');

function abrir(texto) {
  contexto.value = texto;
  dialogo.value.showModal();
}
function elegir(proteina) {
  dialogo.value.close();
  emit('elegir', proteina);
}
defineExpose({ abrir });
</script>

<template>
  <dialog ref="dialogo" aria-labelledby="titulo-selector" @click.self="dialogo.close()">
    <div class="contenido">
      <h2 id="titulo-selector">{{ t('comida.que_has_comido') }}</h2>
      <p class="secundario">{{ contexto }}</p>
      <ul>
        <li v-for="p in [...PROTEINAS, null]" :key="p ?? 'ninguna'">
          <button type="button" @click="elegir(p)"><TarjetaProteina :proteina="p" /></button>
        </li>
      </ul>
      <button type="button" class="boton" @click="dialogo.close()">{{ t('comida.cerrar') }}</button>
    </div>
  </dialog>
</template>

<style scoped>
dialog {
  width: min(28rem, 100%);
  max-width: none;
  max-height: 90dvh;
  margin: auto auto 0;
  padding: 0;
  border: 0;
  background: var(--superficie);
  color: var(--tinta);
}
dialog::backdrop { background: rgb(42 27 51 / 0.55); }
.contenido { padding: 16px var(--margen) max(16px, env(safe-area-inset-bottom)); }
ul { display: grid; grid-template-columns: repeat(auto-fill, minmax(9rem, 1fr)); gap: 8px; margin: 16px 0; }
li button { width: 100%; padding: 0; border: 0; border-radius: var(--radio-tarjeta); background: none; }
@media (min-width: 900px) {
  dialog { margin: auto; }
  .contenido { padding: 24px; }
}
</style>
