<script setup>
import { useId } from 'vue';

// Lista a la izquierda y detalle a la derecha; en el móvil, una cosa cada vez.
// Las filas son enlaces con la clase «fila-lista».
defineProps({
  titulo: { type: String, required: true },
  nuevo: { type: Object, required: true }, // ruta de «crear»
  textoNuevo: { type: String, required: true },
  detalle: Boolean // hay algo abierto en el panel
});
const id = useId();
</script>

<template>
  <div class="doble" :class="{ detalle }">
    <section class="lista" :aria-labelledby="id">
      <div class="cabecera">
        <h1 :id="id">{{ titulo }}</h1>
        <RouterLink class="boton boton-principal" :to="nuevo">{{ textoNuevo }}</RouterLink>
      </div>
      <slot />
    </section>
    <section class="panel"><slot name="panel" /></section>
  </div>
</template>

<style scoped>
.lista { display: grid; gap: 12px; align-content: start; }
.cabecera { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; }
.lista :deep(ul) { border-top: 1px solid var(--linea); }
.lista :deep(.fila-lista) {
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
.lista :deep(a.fila-lista:hover), .lista :deep(.actual) { background: var(--superficie); }
.lista :deep(.actual) { box-shadow: inset 4px 0 var(--berenjena); font-weight: 700; }
@media (max-width: 899px) {
  .detalle .lista, .doble:not(.detalle) .panel { display: none; }
}
@media (min-width: 900px) {
  .doble { display: grid; grid-template-columns: 20rem minmax(0, 1fr); gap: 48px; }
}
</style>
