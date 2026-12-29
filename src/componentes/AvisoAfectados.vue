<script setup>
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { cargarNombres, mapaAlimentos } from '../composables/useDetalle.js';
import { hoy } from '../composables/useHoy.js';
import { usePlatos } from '../composables/usePlatos.js';
import { olvidarDiccionarios } from '../datos/diccionarios.js';
import { leerPublicados } from '../datos/menus.js';
import { lunesDe } from '../dominio/fechas.js';
import { afectados } from '../dominio/menus.js';
import { nombreCompleto } from '../dominio/pacientes.js';
import Icono from './Icono.vue';

// Tras cambiar un plato, un alimento o una ficha: qué pacientes tienen ahora publicado
// un menú con algo que no pueden comer.
const { t } = useI18n();
const { platos } = usePlatos();
const lista = ref([]);
const falla = ref(false);
let peticion = 0;

async function comprobar() {
  const mia = ++peticion;
  falla.value = false;
  try {
    olvidarDiccionarios();
    const [publicados] = await Promise.all([leerPublicados(), cargarNombres()]);
    if (mia === peticion) lista.value = afectados(publicados, platos.value, mapaAlimentos.value, lunesDe(hoy.value));
  } catch (e) {
    console.error(e);
    if (mia === peticion) falla.value = true;
  }
}
defineExpose({ comprobar });
</script>

<template>
  <div role="alert" class="caja">
    <div v-if="lista.length || falla" class="aviso">
      <Icono nombre="aviso" />
      <p v-if="falla">{{ t('afectados.sin_comprobar') }}
        <button type="button" class="boton boton-texto" @click="comprobar">{{ t('comun.reintentar') }}</button></p>
      <div v-else>
        <p>{{ t('afectados.texto') }}</p>
        <ul><li v-for="p in lista" :key="p.id">
          <RouterLink class="enlace" :to="{ name: 'ficha_menus', params: { id: p.id } }">{{ nombreCompleto(p) }}</RouterLink>
        </li></ul>
      </div>
    </div>
  </div>
</template>

<style scoped>
.caja { display: contents; }
.aviso { display: flex; gap: 8px; padding: 12px; border-left: 4px solid var(--superado); background: var(--superficie); }
svg { flex: none; color: var(--superado); }
a { display: inline-flex; align-items: center; min-height: var(--tactil); }
</style>
