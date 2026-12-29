<script setup>
import { computed, nextTick, ref, useId } from 'vue';
import { useI18n } from 'vue-i18n';
import { anunciar } from '../composables/useAnuncio.js';
import { useFormato } from '../composables/useFormato.js';
import { contiene, seLlama } from '../dominio/pacientes.js';

const { alimentos, excluidos, crear } = defineProps({
  etiqueta: { type: String, required: true },
  alimentos: { type: Array, required: true },
  // Los de la otra lista: un alimento no puede estar en las dos
  excluidos: { type: Array, required: true },
  crear: Boolean // ofrece crear lo que no está; quien lo usa atiende el evento «crear»
});
const emit = defineEmits(['crear']);
const elegidos = defineModel({ type: Array, required: true });
const { t } = useI18n();
const { nombreDe } = useFormato();
const id = useId();
const busqueda = ref('');
const campo = ref(null);
const MAXIMO = 8;

const nombre = (idAlimento) => {
  const a = alimentos.find((x) => x.id === idAlimento);
  return a ? nombreDe(a) : idAlimento;
};
const resultados = computed(() => {
  if (!busqueda.value.trim()) return [];
  return alimentos
    .filter((a) => !elegidos.value.includes(a.id) && contiene(`${a.nombre_ca} ${a.nombre_es ?? ''}`, busqueda.value))
    .slice(0, MAXIMO);
});

// Con el mismo nombre no hace falta otro
const sePuedeCrear = computed(() => {
  const buscado = busqueda.value.trim();
  return crear && Boolean(buscado) && !alimentos.some((a) => seLlama(a, buscado));
});
const pedirCrear = () => emit('crear', busqueda.value.trim());

async function cambiar(lista, texto) {
  elegidos.value = lista;
  busqueda.value = '';
  anunciar(texto);
  await nextTick();
  campo.value.focus();
}
const anadir = (a) => cambiar([...elegidos.value, a], t('alimentos.anadido', { nombre: nombre(a) }));
const quitar = (a) => cambiar(elegidos.value.filter((x) => x !== a), t('alimentos.quitado', { nombre: nombre(a) }));
function intro() {
  const libre = resultados.value.find((a) => !excluidos.includes(a.id));
  if (libre) anadir(libre.id);
  else if (sePuedeCrear.value) pedirCrear();
}
defineExpose({ anadir });
</script>

<template>
  <div class="campo">
    <label :for="id">{{ etiqueta }}</label>
    <ul v-if="elegidos.length" class="elegidos">
      <li v-for="a in elegidos" :key="a">
        <span>{{ nombre(a) }}</span>
        <slot :id="a" />
        <button type="button" class="boton boton-texto" :aria-label="t('alimentos.quitar_uno', { nombre: nombre(a) })"
          @click="quitar(a)">{{ t('alimentos.quitar') }}</button>
      </li>
    </ul>
    <input :id="id" ref="campo" v-model="busqueda" type="search" autocomplete="off"
      :placeholder="t('alimentos.buscar')" @keydown.enter.prevent="intro">
    <ul v-if="resultados.length" class="resultados">
      <li v-for="a in resultados" :key="a.id">
        <button type="button" class="boton" :disabled="excluidos.includes(a.id)" @click="anadir(a.id)">
          {{ nombreDe(a) }}<template v-if="excluidos.includes(a.id)"> ({{ t('alimentos.en_otra') }})</template>
        </button>
      </li>
    </ul>
    <p v-else-if="busqueda.trim()" class="secundario">{{ t('alimentos.nada') }}</p>
    <button v-if="sePuedeCrear" type="button" class="boton crear" @click="pedirCrear">{{ t('alimentos.crear', { nombre: busqueda.trim() }) }}</button>
  </div>
</template>

<style scoped>
.elegidos li {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0 12px;
  border-bottom: 1px solid var(--linea);
}
.elegidos li > span { flex: 1 1 8rem; min-width: 0; overflow-wrap: anywhere; }
.elegidos :slotted(select) { width: auto; }
.crear { justify-self: start; overflow-wrap: anywhere; }
.resultados { display: flex; flex-wrap: wrap; gap: 8px; }
</style>
