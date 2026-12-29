<script setup>
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import AvisoError from '../../componentes/AvisoError.vue';
import ListaPanel from '../../componentes/ListaPanel.vue';
import { cargarNombres } from '../../composables/useDetalle.js';
import { useEnvio } from '../../composables/useEnvio.js';
import { useFormato } from '../../composables/useFormato.js';
import { usePlatos } from '../../composables/usePlatos.js';
import { aptoPara } from '../../dominio/menus.js';
import { contiene } from '../../dominio/pacientes.js';
import { PROTEINAS } from '../../dominio/pauta.js';
import { MOMENTOS } from '../../dominio/tablero.js';

const { t } = useI18n();
const ruta = useRoute();
const { nombreDe, nombreProteina } = useFormato();
const { platos } = usePlatos();
const lectura = useEnvio();
const cargar = () => lectura.enviar(cargarNombres);
cargar();

const busqueda = ref('');
const proteina = ref('todas'); // o 'ninguna'
const momento = ref('');
const archivados = ref(false);
const visibles = computed(() =>
  (platos.value ?? [])
    .filter((p) => p.archivado === archivados.value
      && (proteina.value === 'todas' || (p.proteina_id ?? 'ninguna') === proteina.value)
      && (!momento.value || aptoPara(p, momento.value))
      && contiene(`${p.nombre_ca} ${p.nombre_es ?? ''}`, busqueda.value))
    .toSorted((a, b) => nombreDe(a).localeCompare(nombreDe(b)))
);
</script>

<template>
  <ListaPanel :titulo="t('nav.platos')" :nuevo="{ name: 'plato_nuevo' }" :texto-nuevo="t('platos.nuevo')" :detalle="ruta.name !== 'platos'">
    <label class="campo"><span>{{ t('platos.buscar') }}</span><input v-model="busqueda" type="search" autocomplete="off"></label>
    <div class="filtros">
      <label class="campo"><span>{{ t('platos.proteina') }}</span>
        <select v-model="proteina">
          <option value="todas">{{ t('platos.todas') }}</option>
          <option v-for="p in PROTEINAS" :key="p" :value="p">{{ nombreProteina(p) }}</option>
          <option value="ninguna">{{ t('platos.sin_proteina') }}</option>
        </select></label>
      <label class="campo"><span>{{ t('platos.momento') }}</span>
        <select v-model="momento">
          <option value="">{{ t('platos.cualquiera') }}</option>
          <option v-for="m in MOMENTOS" :key="m" :value="m">{{ t(`momento.${m}`) }}</option>
        </select></label>
    </div>
    <label class="marca"><input v-model="archivados" type="checkbox">{{ t('platos.ver_archivados') }}</label>
    <AvisoError :clave="lectura.error.value" />
    <button v-if="lectura.error.value" type="button" class="boton" @click="cargar">{{ t('comun.reintentar') }}</button>
    <p v-else-if="!platos" class="secundario">{{ t('comun.cargando') }}</p>
    <p v-else-if="!visibles.length">{{ t(platos.length ? 'platos.sin_resultados' : 'platos.vacio') }}</p>
    <ul v-else>
      <li v-for="p in visibles" :key="p.id">
        <RouterLink class="fila-lista" :to="{ name: 'plato', params: { id: p.id } }" :class="{ actual: ruta.params.id === p.id }"
          :aria-current="ruta.params.id === p.id ? 'true' : undefined">
          <span>{{ nombreDe(p) }}</span>
          <span class="secundario">{{ [p.proteina_id ? nombreProteina(p.proteina_id) : t('platos.sin_proteina'),
            !p.ingredientes_completos && t('platos.incompleto')].filter(Boolean).join(' · ') }}</span>
        </RouterLink>
      </li>
    </ul>
    <template #panel>
      <RouterView :key="ruta.params.id ?? 'nuevo'" />
      <p v-if="ruta.name === 'platos'" class="secundario">{{ t('platos.elige') }}</p>
    </template>
  </ListaPanel>
</template>

<style scoped>
.filtros { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
</style>
