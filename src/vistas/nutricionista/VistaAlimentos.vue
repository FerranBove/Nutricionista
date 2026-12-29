<script setup>
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import AvisoError from '../../componentes/AvisoError.vue';
import ListaPanel from '../../componentes/ListaPanel.vue';
import { cargarAlimentos, useDetalle } from '../../composables/useDetalle.js';
import { useEnvio } from '../../composables/useEnvio.js';
import { useFormato } from '../../composables/useFormato.js';
import { contiene } from '../../dominio/pacientes.js';

const { t } = useI18n();
const ruta = useRoute();
const { nombreDe } = useFormato();
const { alimentos, categorias, nombreAlergeno } = useDetalle();
const lectura = useEnvio();
const cargar = () => lectura.enviar(cargarAlimentos);
cargar();

const busqueda = ref('');
const propios = ref(false);
const grupos = computed(() =>
  categorias.value.map((c) => ({
    ...c,
    alimentos: alimentos.value
      .filter((a) => a.categoria_id === c.id && (!propios.value || a.nutricionista_id)
        && contiene(`${a.nombre_ca} ${a.nombre_es ?? ''}`, busqueda.value))
      .toSorted((a, b) => nombreDe(a).localeCompare(nombreDe(b)))
  })).filter((c) => c.alimentos.length)
);
const lleva = (a) => a.alergenos.map(nombreAlergeno).join(', ');
</script>

<template>
  <ListaPanel :titulo="t('nav.alimentos')" :nuevo="{ name: 'alimento_nuevo' }" :texto-nuevo="t('alimentos.nuevo')"
    :detalle="ruta.name !== 'alimentos'">
    <label class="campo"><span>{{ t('alimentos.buscar_en') }}</span><input v-model="busqueda" type="search" autocomplete="off"></label>
    <label class="marca"><input v-model="propios" type="checkbox">{{ t('alimentos.solo_propios') }}</label>
    <AvisoError :clave="lectura.error.value" />
    <button v-if="lectura.error.value" type="button" class="boton" @click="cargar">{{ t('comun.reintentar') }}</button>
    <p v-else-if="!alimentos.length" class="secundario">{{ t('comun.cargando') }}</p>
    <p v-else-if="!grupos.length">{{ t('alimentos.nada') }}</p>
    <section v-for="c in grupos" :key="c.id">
      <h2>{{ nombreDe(c) }}</h2>
      <ul>
        <li v-for="a in c.alimentos" :key="a.id">
          <component :is="a.nutricionista_id ? 'RouterLink' : 'div'" class="fila-lista" :class="{ actual: ruta.params.id === a.id }"
            :to="a.nutricionista_id ? { name: 'alimento', params: { id: a.id } } : undefined"
            :aria-current="ruta.params.id === a.id ? 'true' : undefined">
            <span>{{ nombreDe(a) }}</span>
            <span class="secundario">{{ [a.nutricionista_id && t('alimentos.propio'), lleva(a)].filter(Boolean).join(' · ') }}</span>
          </component>
        </li>
      </ul>
    </section>
    <template #panel>
      <RouterView :key="ruta.params.id ?? 'nuevo'" />
      <p v-if="ruta.name === 'alimentos'" class="secundario">{{ t('alimentos.elige') }}</p>
    </template>
  </ListaPanel>
</template>
