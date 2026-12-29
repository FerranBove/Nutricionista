<script setup>
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import AvisoError from '../../componentes/AvisoError.vue';
import ListaPanel from '../../componentes/ListaPanel.vue';
import { usePacientes } from '../../composables/usePacientes.js';
import { filtrarPacientes, nombreCompleto } from '../../dominio/pacientes.js';

const { t } = useI18n();
const ruta = useRoute();
const { pacientes, error, cargar } = usePacientes();
const busqueda = ref('');
const archivados = ref(false);
const visibles = computed(() => filtrarPacientes(pacientes.value ?? [], busqueda.value, archivados.value));
const vacio = computed(() => {
  if (busqueda.value.trim()) return 'pacientes.sin_resultados';
  return archivados.value ? 'pacientes.sin_archivados' : 'pacientes.vacio';
});
cargar();
</script>

<template>
  <ListaPanel :titulo="t('nav.pacientes')" :nuevo="{ name: 'paciente_nuevo' }" :texto-nuevo="t('pacientes.nuevo')" :detalle="ruta.name !== 'pacientes'">
      <label class="campo">
        <span>{{ t('pacientes.buscar') }}</span>
        <input v-model="busqueda" type="search" autocomplete="off">
      </label>
      <label class="marca"><input v-model="archivados" type="checkbox">{{ t('pacientes.ver_archivados') }}</label>

      <AvisoError :clave="error" />
      <button v-if="error" type="button" class="boton" @click="cargar">{{ t('comun.reintentar') }}</button>
      <p v-else-if="!pacientes" class="secundario">{{ t('comun.cargando') }}</p>
      <p v-else-if="!visibles.length">{{ t(vacio) }}</p>
      <ul v-else>
        <li v-for="p in visibles" :key="p.id">
          <RouterLink class="fila-lista" :to="{ name: 'ficha', params: { id: p.id } }" :class="{ actual: ruta.params.id === p.id }"
            :aria-current="ruta.params.id === p.id ? 'true' : undefined">
            {{ nombreCompleto(p) }}
            <span class="secundario">{{ t(p.usuario_id ? 'pacientes.con_acceso' : 'pacientes.sin_acceso') }}</span>
          </RouterLink>
        </li>
      </ul>
    <template #panel>
      <RouterView :key="ruta.params.id ?? 'nuevo'" />
      <p v-if="ruta.name === 'pacientes'" class="secundario">{{ t('pacientes.elige') }}</p>
    </template>
  </ListaPanel>
</template>

