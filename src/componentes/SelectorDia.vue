<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useFormato } from '../composables/useFormato.js';
import { aDate, diasDeSemana, lunesDe, sumarDias } from '../dominio/fechas.js';
import Icono from './Icono.vue';

const props = defineProps({
  hoy: { type: String, required: true },
  // El mismo límite que en la base de datos
  primera: { type: String, default: '2020-01-06' }
});
const dia = defineModel({ type: String, required: true });

const { t } = useI18n();
const { diaCorto, fechaLarga } = useFormato();

const dias = computed(() => diasDeSemana(lunesDe(dia.value)));
const hayAnterior = computed(() => dias.value[0] > props.primera);
const haySiguiente = computed(() => dias.value[6] < props.hoy);

// Mismo día de la semana, sin pasar de hoy
function saltar(semanas) {
  if (semanas < 0 ? !hayAnterior.value : !haySiguiente.value) return;
  const destino = sumarDias(dia.value, semanas * 7);
  dia.value = destino > props.hoy ? props.hoy : destino;
}
</script>

<template>
  <div class="fecha">
    <h1>{{ fechaLarga(dia, dia.slice(0, 4) !== hoy.slice(0, 4)) }}</h1>
    <button type="button" class="boton-icono" :aria-label="t('hoy.semana_anterior')"
      :aria-disabled="!hayAnterior" @click="saltar(-1)"><Icono nombre="anterior" /></button>
    <button type="button" class="boton-icono" :aria-label="t('hoy.semana_siguiente')"
      :aria-disabled="!haySiguiente" @click="saltar(1)"><Icono nombre="siguiente" /></button>
  </div>
  <div class="dias" role="group" :aria-label="t('hoy.dias')">
    <button v-for="d in dias" :key="d" type="button" :disabled="d > hoy" :aria-pressed="d === dia"
      :aria-current="d === hoy ? 'date' : undefined" :aria-label="fechaLarga(d)" @click="dia = d">
      <span>{{ diaCorto(d) }}</span>
      <strong>{{ aDate(d).getDate() }}</strong>
    </button>
  </div>
</template>

<style scoped>
.fecha { display: flex; align-items: center; gap: 8px; min-height: 4.25rem; }
h1 { flex: 1; min-width: 0; }
.dias { display: grid; grid-template-columns: repeat(7, 1fr); margin-top: 8px; }
.dias button {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-width: 0;
  min-height: 56px;
  padding: 0;
  border: 0;
  border-radius: var(--radio-control);
  background: none;
  font-size: 0.875rem;
  line-height: 1.25;
}
.dias strong { font-size: 1rem; font-variant-numeric: tabular-nums; }
.dias button:disabled { color: var(--tinta-suave); cursor: default; }
.dias button:disabled strong { font-weight: 400; }
.dias button[aria-current='date'] strong { text-decoration: underline 2px; text-underline-offset: 3px; }
.dias button[aria-pressed='true'] { background: var(--berenjena); color: var(--superficie); }
</style>
