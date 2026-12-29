<script setup>
import CantidadPauta from './CantidadPauta.vue';

defineProps({ lineas: { type: Array, required: true } }); // de useCantidades()
</script>

<template>
  <dl v-if="lineas.length">
    <div v-for="(l, i) in lineas" :key="i"><dt>{{ l.nombre }}</dt><dd :class="{ definida: l.definida }"><CantidadPauta v-if="l.partes" :partes="l.partes" /></dd></div>
  </dl>
</template>

<style scoped>
dl, dd { margin: 0; }
dl div { display: flex; justify-content: space-between; gap: 16px; }
dt { min-width: 0; overflow-wrap: anywhere; }
dd { flex: 0 0 auto; max-width: 55%; color: var(--tinta-suave); text-align: right; font-variant-numeric: tabular-nums; }
.definida { color: var(--tinta); font-weight: 700; }
</style>
