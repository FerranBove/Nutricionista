<script setup>
import { useI18n } from 'vue-i18n';
import { computed } from 'vue';
import { useRegistros } from '../composables/useRegistros.js';
import { useTablero } from '../composables/useTablero.js';
import Icono from './Icono.vue';

// Siempre a la vista, para saber si lo último ha quedado guardado
const { t } = useI18n();
const { guardado, estadoGuardado, reintentar } = useRegistros();
const { errorGuardado, guardando, usado } = useTablero();
const estado = computed(() => {
  if (estadoGuardado.value === 'error') return 'error';
  if (errorGuardado.value) return '';
  if (guardando.value) return 'guardando';
  return estadoGuardado.value || (usado.value ? 'guardado' : '');
});
</script>

<template>
  <div class="caja" :class="errorGuardado ? 'error' : estado">
    <p v-if="estado === 'guardado'"><Icono nombre="hecho" />{{ t('comun.guardado') }}</p>
    <p v-else-if="estado === 'guardando'">{{ t('hoy.guardando') }}</p>
    <!-- La zona de alerta existe siempre: así el lector de pantalla lee lo que llega -->
    <div role="alert" class="alerta">
      <p v-if="estado === 'error'">{{ t(guardado.error) }} {{ t('hoy.sin_guardar') }}</p>
    </div>
    <button v-if="estado === 'error'" type="button" class="boton" @click="reintentar">
      {{ t('comun.reintentar') }}
    </button>
    <!-- El tablero ya ha vuelto a lo guardado: hay que repetir el cambio -->
    <div role="alert" class="alerta">
      <p v-if="errorGuardado">
        {{ t(errorGuardado) }}<template v-if="errorGuardado !== 'error.tablero_cambiado'">{{ ' ' + t('error.tablero_sin_guardar') }}</template>
      </p>
    </div>
    <button v-if="errorGuardado" type="button" class="boton" @click="errorGuardado = ''">{{ t('comida.cerrar') }}</button>
  </div>
</template>

<style scoped>
.caja {
  position: sticky;
  z-index: 3;
  bottom: calc(var(--alto-nav) + env(safe-area-inset-bottom) + 8px);
  width: fit-content;
  margin: 8px 0 0 auto;
  background: var(--superficie);
  font-size: 0.875rem;
}
.alerta { display: contents; }
p:has(svg) { display: flex; }
p { align-items: center; gap: 4px; padding: 4px 8px; }
svg { width: 1.125rem; height: 1.125rem; }
.guardado { color: var(--bien); }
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
@media (min-width: 900px) { .caja { bottom: 8px; } }
</style>
