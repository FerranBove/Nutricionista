<script setup>
import { useI18n } from 'vue-i18n';
import AvisoError from './AvisoError.vue';

// El pie de los formularios: error, botón y si queda algo sin guardar
defineProps({
  error: { type: String, default: '' },
  enviando: Boolean,
  sucio: Boolean,
  guardado: Boolean,
  texto: { type: String, default: 'comun.guardar' },
  bloqueado: Boolean
});
const { t } = useI18n();
</script>

<template>
  <div class="pie">
    <AvisoError :clave="error" />
    <div class="botones">
      <button class="boton boton-principal" :disabled="enviando || bloqueado">
        {{ t(enviando ? 'comun.enviando' : texto) }}
      </button>
      <slot />
      <p role="status">
        <span v-if="guardado && !sucio" class="bien">{{ t('comun.guardado') }}</span>
        <span v-else-if="sucio" class="secundario">{{ t('ficha.sin_guardar') }}</span>
      </p>
    </div>
  </div>
</template>

<style scoped>
.pie { display: grid; gap: 12px; }
</style>
