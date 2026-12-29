<script setup>
import { useFormato } from '../composables/useFormato.js';
import Icono from './Icono.vue';
import IconoProteina from './IconoProteina.vue';

// Solo el aspecto de la tarjeta; quien la usa decide si es un botón.
defineProps({
  proteina: { type: String, default: null },
  comida: Boolean,
  seleccionada: Boolean
});
const { nombreProteina } = useFormato();
</script>

<template>
  <span class="tarjeta" :class="{ comida, seleccionada, vacia: !proteina }"
    :style="proteina && { '--color': `var(--p-${proteina})` }">
    <IconoProteina v-if="proteina" class="dibujo" :proteina="proteina" />
    <span class="nombre">{{ nombreProteina(proteina) }}<slot /></span>
    <Icono v-if="comida" class="hecho" nombre="hecho" />
  </span>
</template>

<style scoped>
.tarjeta {
  position: relative;
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-height: 60px;
  padding: 8px;
  border-radius: var(--radio-tarjeta);
  background: var(--color, var(--superficie));
  color: var(--tinta);
  text-align: left;
}
.vacia { border: 1px solid var(--borde); }
.dibujo { flex: none; }
.nombre { min-width: 0; font-size: 0.875rem; font-weight: 700; line-height: 1.2; overflow-wrap: break-word; }
/* Se atenúa solo el dibujo: el texto mantiene su contraste */
.comida .dibujo { opacity: 0.45; }
.hecho {
  position: absolute;
  left: 6px;
  bottom: 4px;
  width: 22px;
  height: 22px;
  padding: 3px;
  border-radius: 50%;
  background: var(--tinta);
  color: var(--superficie);
  stroke-width: 3.5;
}
.vacia .hecho { position: static; flex: none; order: -1; }
.seleccionada { box-shadow: 0 0 0 2px var(--superficie), 0 0 0 5px var(--berenjena); }
</style>
