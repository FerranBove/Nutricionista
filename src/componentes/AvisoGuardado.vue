<script setup>
import { useI18n } from 'vue-i18n';
import { useRegistros } from '../composables/useRegistros.js';
import Icono from './Icono.vue';

// Siempre a la vista, para saber si lo último ha quedado guardado
const { t } = useI18n();
const { guardado, estadoGuardado, reintentar } = useRegistros();
</script>

<template>
  <div class="guardado" :class="estadoGuardado">
    <p v-if="estadoGuardado === 'guardado'"><Icono nombre="hecho" />{{ t('comun.guardado') }}</p>
    <p v-else-if="estadoGuardado === 'guardando'">{{ t('hoy.guardando') }}</p>
    <!-- La zona de alerta existe siempre: así el lector de pantalla lee lo que llega -->
    <div role="alert" class="alerta">
      <p v-if="estadoGuardado === 'error'">{{ t(guardado.error) }} {{ t('hoy.sin_guardar') }}</p>
    </div>
    <button v-if="estadoGuardado === 'error'" type="button" class="boton" @click="reintentar">
      {{ t('comun.reintentar') }}
    </button>
  </div>
</template>

<style scoped>
.guardado {
  position: sticky;
  z-index: 3;
  bottom: calc(var(--alto-nav) + env(safe-area-inset-bottom) + 8px);
  width: fit-content;
  margin: 8px 0 0 auto;
  background: var(--superficie);
  font-size: 0.875rem;
}
.alerta { display: contents; }
p { display: flex; align-items: center; gap: 4px; padding: 4px 8px; }
svg { width: 1.125rem; height: 1.125rem; }
.guardado.guardado { color: var(--bien); }
.guardando { color: var(--tinta-suave); }
.error {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  width: auto;
  padding: 12px;
  border-left: 4px solid var(--superado);
  font-size: 1rem;
}
.error p { flex: 1 1 12rem; padding: 0; }
@media (min-width: 900px) { .guardado { bottom: 8px; } }
</style>
