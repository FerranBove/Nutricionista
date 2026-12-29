<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { anunciar } from '../composables/useAnuncio.js';
import { sinDato } from '../dominio/objetivos.js';
import Icono from './Icono.vue';

const props = defineProps({
  tipo: { type: String, required: true },
  unidad: { type: String, required: true },
  progreso: { type: String, required: true },
  estado: { type: String, required: true }
});
// null = sin apuntar
const valor = defineModel({ type: Number, default: null });

const { t, te } = useI18n();
const MAX_MINUTOS = 1440;
const nombre = computed(() => t(`tipo.${props.tipo}`));
const descripcion = computed(() =>
  te(`descripcion.${props.tipo}`) ? t(`descripcion.${props.tipo}`) : ''
);
function textoDe(v) {
  if (sinDato(v)) return t('contador.sin_apuntar');
  if (props.unidad === 'si_no') return t(v ? 'contador.si' : 'contador.no');
  return props.unidad === 'minutos' ? `${v} ${t('contador.min')}` : String(v);
}
const enPalabras = computed(() => textoDe(valor.value));
const icono = computed(
  () => ({ conseguido: 'hecho', al_limite: 'aviso', superado: 'aviso' })[props.estado]
);

function poner(nuevo) {
  valor.value = nuevo;
  anunciar(t('contador.valor', { nombre: nombre.value, valor: textoDe(nuevo) }));
}

// Desde «sin apuntar», restar apunta un cero
const restar = () => { if (valor.value !== 0) poner(Math.max(0, (valor.value ?? 0) - 1)); };
const sumar = (n) => {
  const total = (valor.value ?? 0) + n;
  poner(props.unidad === 'minutos' ? Math.min(MAX_MINUTOS, total) : total);
};
function escribirMinutos(e) {
  const texto = e.target.value.trim();
  let nuevo = valor.value;
  if (texto === '') nuevo = null;
  else if (/^\d+$/.test(texto)) nuevo = Math.min(MAX_MINUTOS, Number(texto));
  // Si no era válido, el campo vuelve al valor guardado
  e.target.value = nuevo ?? '';
  if (nuevo !== valor.value) poner(nuevo);
}
</script>

<template>
  <div class="fila" role="group" :aria-label="t('contador.valor', { nombre, valor: enPalabras })">
    <div class="texto">
      <h3>{{ nombre }}</h3>
      <p v-if="descripcion" class="secundario">{{ descripcion }}</p>
      <p class="secundario progreso" :class="estado">
        <Icono v-if="icono" :nombre="icono" />{{ progreso }}
      </p>
    </div>

    <div v-if="unidad === 'veces'" class="mandos">
      <button type="button" class="boton-icono" :aria-label="t('contador.restar', { nombre })"
        :aria-disabled="valor === 0" @click="restar"><Icono nombre="menos" /></button>
      <span class="cifra" aria-hidden="true">{{ valor ?? '–' }}</span>
      <button type="button" class="boton-icono sumar" :aria-label="t('contador.sumar', { nombre })"
        @click="sumar(1)"><Icono nombre="mas" /></button>
    </div>

    <div v-else-if="unidad === 'minutos'" class="mandos">
      <label class="minutos">
        <span class="solo-lector">{{ nombre }}, {{ t('contador.minutos') }}</span>
        <input type="text" inputmode="numeric" maxlength="4" autocomplete="off" placeholder="–"
          :value="valor ?? ''" @change="escribirMinutos" @keydown.enter="$event.target.blur()">
        <span aria-hidden="true">{{ t('contador.min') }}</span>
      </label>
      <button v-for="n in [15, 30]" :key="n" type="button" class="boton-icono sumar"
        :aria-label="t('contador.sumar_minutos', { n })" @click="sumar(n)">+{{ n }}</button>
    </div>

    <button v-else type="button" role="switch" class="interruptor" :aria-checked="valor === 1"
      :aria-label="`${nombre}, ${enPalabras}`" @click="poner(valor === 1 ? 0 : 1)">
      <span class="estado">{{ valor === null ? '–' : enPalabras }}</span>
      <span class="pista"><span class="bola" /></span>
    </button>
  </div>
</template>

<style scoped>
.fila {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px 12px;
  padding: 12px 0;
  border-bottom: 1px solid var(--linea);
}
/* Si el texto está muy ampliado, los botones bajan a la línea siguiente */
.texto { flex: 1 1 9rem; min-width: 0; }
h3 { font-size: 1rem; font-weight: 700; line-height: 1.3; }
.secundario { line-height: 1.35; }
.progreso { display: flex; gap: 4px; margin-top: 2px; }
.progreso svg { flex: none; width: 1.125rem; height: 1.125rem; }
.conseguido { color: var(--bien); }
.al_limite { color: var(--limite); }
.superado { color: var(--superado); }

.mandos { display: flex; align-items: center; gap: 4px; }
.cifra {
  min-width: 2.25rem;
  font-size: 1.75rem;
  font-weight: 700;
  line-height: 1;
  font-variant-numeric: tabular-nums;
  text-align: center;
}
.sumar { border-color: var(--berenjena); color: var(--berenjena); font-weight: 700; }

.minutos { display: flex; align-items: center; gap: 4px; margin-right: 4px; }
input {
  width: 3.75rem;
  height: var(--tactil);
  padding: 0 4px;
  border: 1px solid var(--borde);
  border-radius: var(--radio-control);
  background: var(--superficie);
  font-size: 1.25rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  text-align: right;
}

.interruptor {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: var(--tactil);
  padding: 0;
  border: 0;
  border-radius: var(--radio-control);
  background: none;
}
.estado { font-size: 1.25rem; font-weight: 700; }
.pista {
  width: 56px;
  height: 32px;
  padding: 3px;
  border: 1px solid var(--borde);
  border-radius: 16px;
  background: var(--superficie);
}
.bola { display: block; width: 24px; height: 24px; border-radius: 50%; background: var(--borde); }
[aria-checked='true'] .pista { border-color: var(--berenjena); background: var(--berenjena); }
[aria-checked='true'] .bola { margin-left: 24px; background: var(--superficie); }
</style>
