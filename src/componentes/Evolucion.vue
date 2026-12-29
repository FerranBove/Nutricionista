<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useFormato } from '../composables/useFormato.js';
import { MEDIDAS, conDiferencias, puntos } from '../dominio/mediciones.js';
import GraficaMedida from './GraficaMedida.vue';

// Gráficas y tabla de las mediciones. El hueco «acciones» es para el nutricionista.
const { mediciones } = defineProps({ mediciones: { type: Array, required: true } });
const { t } = useI18n();
const { fechaMedia, delDia, conUnidad, diferencia } = useFormato();

const filas = computed(() => conDiferencias(mediciones));
// Con un solo punto no hay evolución que dibujar
const graficas = computed(() =>
  MEDIDAS.map((m) => ({ ...m, puntos: puntos(mediciones, m.id) })).filter((g) => g.puntos.length > 1));
const conValor = (f) => MEDIDAS.filter((m) => f.valores[m.id].valor !== null);
</script>

<template>
  <p v-if="!mediciones.length">{{ t('medidas.ninguna') }}</p>
  <div v-else class="evolucion">
    <div v-if="graficas.length" class="graficas">
      <GraficaMedida v-for="g in graficas" :key="g.id" :puntos="g.puntos" :unidad="g.unidad" :nombre="t(`medida.${g.id}`)" />
    </div>
    <div class="tabla" tabindex="0" role="region" :aria-label="t('medidas.tabla')">
      <table>
        <caption class="solo-lector">{{ t('medidas.tabla') }}</caption>
        <thead>
          <tr>
            <th scope="col">{{ t('medidas.medida') }}</th>
            <th scope="col">{{ t('medidas.valor') }}</th>
            <th scope="col">{{ t('medidas.anterior') }}</th>
            <th scope="col">{{ t('medidas.primera') }}</th>
          </tr>
        </thead>
        <tbody v-for="f in filas" :key="f.id">
          <tr class="dia">
            <th colspan="4" scope="rowgroup">{{ fechaMedia(f.fecha, true) }}</th>
          </tr>
          <tr v-for="m in conValor(f)" :key="m.id">
            <th scope="row">{{ t(`medida.${m.id}`) }}</th>
            <td class="valor">{{ conUnidad(f.valores[m.id].valor, m.unidad) }}</td>
            <td>{{ diferencia(f.valores[m.id].anterior) }}</td>
            <td>{{ diferencia(f.valores[m.id].primero) }}</td>
          </tr>
          <tr v-if="$slots.acciones">
            <td colspan="4" class="acciones"><slot name="acciones" :id="f.id" :fecha="delDia(f.fecha, true)" /></td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<style scoped>
.evolucion { display: grid; grid-template-columns: minmax(0, 1fr); gap: 24px; max-width: 46rem; }
.graficas { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 20rem), 1fr)); gap: 24px; }
/* Con el texto muy ampliado, la tabla se desplaza dentro de su sitio */
.tabla { position: relative; overflow-x: auto; }
.tabla:focus-visible { outline-offset: -3px; }
table { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
th, td { padding: 8px 0 8px 8px; text-align: right; vertical-align: baseline; }
th:first-child { padding-left: 0; font-weight: 400; text-align: left; line-height: 1.3; }
thead th { font-size: 0.875rem; font-weight: 400; line-height: 1.2; color: var(--tinta-suave); vertical-align: bottom; }
.dia th { padding-top: 16px; border-bottom: 1px solid var(--linea); font-size: 1.125rem; font-weight: 700; }
.acciones { padding: 0; }
.valor { font-weight: 700; }
</style>
