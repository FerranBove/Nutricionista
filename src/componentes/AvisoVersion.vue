<script setup>
import { useI18n } from 'vue-i18n';
import { useActualizacion } from '../composables/useActualizacion.js';

const { t } = useI18n();
const { hayVersion, actualizar, posponer } = useActualizacion();
</script>

<template>
  <div role="status">
    <div v-if="hayVersion" class="aviso">
      <p>{{ t('version.texto') }}</p>
      <button type="button" class="boton boton-principal" @click="actualizar">{{ t('version.actualizar') }}</button>
      <button type="button" class="boton" @click="posponer">{{ t('version.despues') }}</button>
    </div>
  </div>
</template>

<style scoped>
.aviso {
  position: fixed;
  z-index: 10;
  inset: 0 0 auto;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: max(8px, env(safe-area-inset-top)) var(--margen) 8px;
  border-bottom: 1px solid var(--borde);
  background: var(--superficie);
}
p { flex: 1 1 12rem; }
</style>
