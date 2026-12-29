<script setup>
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import AvisoError from '../../componentes/AvisoError.vue';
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
  <div class="pacientes" :class="{ detalle: ruta.name !== 'pacientes' }">
    <section class="lista" aria-labelledby="titulo-pacientes">
      <div class="cabecera">
        <h1 id="titulo-pacientes">{{ t('nav.pacientes') }}</h1>
        <RouterLink class="boton boton-principal" :to="{ name: 'paciente_nuevo' }">{{ t('pacientes.nuevo') }}</RouterLink>
      </div>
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
          <RouterLink :to="{ name: 'ficha', params: { id: p.id } }" :class="{ actual: ruta.params.id === p.id }"
            :aria-current="ruta.params.id === p.id ? 'true' : undefined">
            {{ nombreCompleto(p) }}
            <span class="secundario">{{ t(p.usuario_id ? 'pacientes.con_acceso' : 'pacientes.sin_acceso') }}</span>
          </RouterLink>
        </li>
      </ul>
    </section>
    <section class="panel">
      <RouterView :key="ruta.params.id ?? 'nuevo'" />
      <p v-if="ruta.name === 'pacientes'" class="secundario">{{ t('pacientes.elige') }}</p>
    </section>
  </div>
</template>

<style scoped>
.lista { display: grid; gap: 12px; align-content: start; }
.cabecera { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; }
ul { border-top: 1px solid var(--linea); }
li a {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0 12px;
  min-height: var(--tactil);
  padding: 4px 8px;
  border-bottom: 1px solid var(--linea);
  color: var(--tinta);
  text-decoration: none;
  overflow-wrap: anywhere;
}
li a:hover, li a.actual { background: var(--superficie); }
li a.actual { box-shadow: inset 4px 0 var(--berenjena); font-weight: 700; }
@media (max-width: 899px) {
  .detalle .lista, .pacientes:not(.detalle) .panel { display: none; }
}
@media (min-width: 900px) {
  .pacientes { display: grid; grid-template-columns: 20rem minmax(0, 1fr); gap: 48px; }
}
</style>
