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
  estado: { type: String, default: '' },
  // Lo que suman las comidas detalladas: no se resta desde aquí
  anadido: { type: Number, default: 0 }
});
const emit = defineEmits(['ver-comida']);
// null = sin apuntar. Solo la parte apuntada a mano.
const valor = defineModel({ type: Number, default: null });

const { t, te } = useI18n();
const MAX_MINUTOS = 1440;
const nombre = computed(() => t(`tipo.${props.tipo}`));
const descripcion = computed(() =>
  te(`descripcion.${props.tipo}`) ? t(`descripcion.${props.tipo}`) : ''
);
const conComidas = (manual) => (props.anadido ? (manual ?? 0) + props.anadido : manual);
const total = computed(() => conComidas(valor.value));
function textoDe(v) {
  if (sinDato(v)) return t('contador.sin_apuntar');
  if (props.unidad === 'si_no') return t(v ? 'contador.si' : 'contador.no');
  return props.unidad === 'minutos' ? `${v} ${t('contador.min')}` : String(v);
}
const enPalabras = computed(() => textoDe(total.value));
const icono = computed(
  () => ({ conseguido: 'hecho', al_limite: 'aviso', superado: 'aviso' })[props.estado]
);

function poner(nuevo) {
  valor.value = nuevo;
  anunciar(t('contador.valor', { nombre: nombre.value, valor: textoDe(conComidas(nuevo)) }));
}

// Con aria-disabled y no disabled, para no perder el foco al llegar a cero
function restar() {
  if (valor.value) poner(valor.value - 1);
  else if (props.anadido) emit('ver-comida');
}
const sumar = () => poner((valor.value ?? 0) + 1);
// En iPhone, tocar un botón no siempre quita el foco del campo: se guarda al
// escribir y al salir solo se corrige lo que no valga.
function alEscribir(e) {
  const texto = e.target.value.trim();
  if (texto === '') valor.value = null;
  else if (/^\d+$/.test(texto) && Number(texto) <= MAX_MINUTOS) valor.value = Number(texto);
}
function escribirMinutos(e) {
  const texto = e.target.value.trim();
  let nuevo = valor.value;
  if (texto === '') nuevo = null;
  else if (/^\d+$/.test(texto)) nuevo = Math.min(MAX_MINUTOS, Number(texto));
  // Si no era válido, el campo vuelve al valor guardado
  e.target.value = nuevo ?? '';
  poner(nuevo);
}
</script>

<template>
  <div class="fila" role="group" :aria-label="t('contador.valor', { nombre, valor: enPalabras })">
    <div class="texto">
      <h3>{{ nombre }}</h3>
      <p v-if="descripcion" class="secundario">{{ descripcion }}</p>
      <p v-if="anadido" class="secundario">{{ t('contador.de_comidas', { n: anadido }, anadido) }}</p>
      <p class="secundario progreso" :class="estado">
        <Icono v-if="icono" :nombre="icono" />{{ progreso }}
      </p>
    </div>

    <div v-if="unidad === 'veces'" class="mandos">
      <button type="button" class="boton-icono"
        :aria-label="t(!valor && anadido ? 'contador.ver_comida' : 'contador.restar', { nombre })" :aria-disabled="!total || (!valor && !anadido)" @click="restar"><Icono nombre="menos" /></button>
      <span class="cifra" aria-hidden="true">{{ total ?? '–' }}</span>
      <button type="button" class="boton-icono sumar" :aria-label="t('contador.sumar', { nombre })"
        @click="sumar"><Icono nombre="mas" /></button>
    </div>

    <div v-else-if="unidad === 'minutos'" class="mandos">
      <label class="minutos">
        <span class="solo-lector">{{ nombre }}, {{ t('contador.minutos') }}</span>
        <input type="text" inputmode="numeric" maxlength="4" autocomplete="off" pattern="[0-9]*"
          :value="valor ?? ''" @input="alEscribir" @change="escribirMinutos" @keydown.enter="$event.target.blur()">
        <span aria-hidden="true">{{ t('contador.min') }}</span>
      </label>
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

.minutos { display: flex; align-items: center; gap: 4px; }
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
