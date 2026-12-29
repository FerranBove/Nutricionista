<script setup>
import { nextTick, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import AvisoError from '../../componentes/AvisoError.vue';
import Icono from '../../componentes/Icono.vue';
import { useEnvio } from '../../composables/useEnvio.js';
import { usePacientes } from '../../composables/usePacientes.js';
import { leerFicha } from '../../datos/pacientes.js';
import { aTexto } from '../../dominio/fechas.js';
import { edad, nombreCompleto } from '../../dominio/pacientes.js';

const { id } = defineProps({ id: { type: String, required: true } });
const PESTANAS = [
  ['ficha', 'ficha.datos'],
  ['ficha_resumen', 'ficha.resumen'],
  ['ficha_objetivos', 'ficha.objetivos'],
  ['ficha_pauta', 'ficha.pauta'],
  ['ficha_medidas', 'ficha.medidas'],
  ['ficha_registros', 'ficha.registros'],
  ['ficha_acceso', 'ficha.acceso']
];
const { t } = useI18n();
const lista = usePacientes();
const { enviando, error, enviar } = useEnvio();
const fila = ref(null);

const cargar = () => enviar(async () => { fila.value = await leerFicha(id); });
// Tras guardar: se refrescan la ficha y la lista de la izquierda
const refrescar = () => Promise.all([cargar(), lista.cargar()]);
cargar();

// En el móvil no caben todas las pestañas: la abierta, siempre a la vista
const ruta = useRoute();
const pestanas = ref(null);
watch([() => ruta.name, pestanas], async () => {
  await nextTick();
  pestanas.value?.querySelector('[aria-current="page"]')?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
});
</script>

<template>
  <RouterLink class="enlace volver" :to="{ name: 'pacientes' }"><Icono nombre="anterior" />{{ t('nav.pacientes') }}</RouterLink>
  <template v-if="fila">
    <h1 class="nombre">{{ nombreCompleto(fila) }}</h1>
    <p class="secundario">
      <template v-if="fila.fecha_nacimiento">{{ t('ficha.edad', { n: edad(fila.fecha_nacimiento, aTexto(new Date())) }) }}</template>
      <template v-if="fila.archivado">{{ ' ' + t('ficha.archivado') }}</template>
    </p>
    <p v-if="fila.otras_alergias" class="alerta">
      <Icono nombre="aviso" />
      <span><strong>{{ t('ficha.otras_alergias') }}:</strong> {{ fila.otras_alergias }}</span>
    </p>
    <AvisoError :clave="error" />
    <nav ref="pestanas" :aria-label="t('ficha.pestanas')">
      <RouterLink v-for="[nombre, clave] in PESTANAS" :key="nombre" :to="{ name: nombre, params: { id } }">{{ t(clave) }}</RouterLink>
    </nav>
    <RouterView v-slot="{ Component }">
      <component :is="Component" :fila="fila" @cambio="refrescar" />
    </RouterView>
  </template>
  <p v-else-if="enviando" class="secundario">{{ t('comun.cargando') }}</p>
  <template v-else-if="error">
    <AvisoError :clave="error" />
    <button type="button" class="boton" @click="cargar">{{ t('comun.reintentar') }}</button>
  </template>
  <p v-else>{{ t('error.no_encontrado') }}</p>
</template>

<style scoped>
.volver { display: inline-flex; align-items: center; min-height: var(--tactil); }
.nombre { overflow-wrap: anywhere; }
.alerta {
  display: flex;
  gap: 8px;
  margin-top: 12px;
  padding: 12px;
  border-left: 4px solid var(--limite);
  background: var(--superficie);
  overflow-wrap: anywhere;
}
.alerta svg { flex: none; color: var(--limite); }
nav { display: flex; gap: 8px; overflow-x: auto; margin: 16px 0 24px; border-bottom: 1px solid var(--linea); }
nav a {
  display: flex;
  flex: none;
  align-items: center;
  min-height: var(--tactil);
  padding: 0 12px;
  color: var(--tinta-suave);
  text-decoration: none;
}
nav a:focus-visible { outline-offset: -3px; }
nav a[aria-current='page'] { box-shadow: inset 0 -3px var(--berenjena); color: var(--berenjena); font-weight: 700; }
@media (min-width: 900px) { .volver { display: none; } }
</style>
