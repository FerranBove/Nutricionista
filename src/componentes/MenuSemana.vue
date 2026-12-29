<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useConflictos } from '../composables/useConflictos.js';
import { useCantidades } from '../composables/useCantidades.js';
import { mapaAlimentos } from '../composables/useDetalle.js';
import { useFormato } from '../composables/useFormato.js';
import { usePlatos } from '../composables/usePlatos.js';
import { conflictosHueco } from '../dominio/menus.js';
import Icono from './Icono.vue';
import ListaCantidades from './ListaCantidades.vue';

// Un menú entero, solo para leer, con las cantidades de la pauta
const { huecos, pauta, perfil } = defineProps({
  huecos: { type: Array, required: true },
  pauta: { type: Object, default: null },
  perfil: { type: Object, required: true },
  diaActual: { type: Number, default: 0 }, // 1-7; 0 = ninguno
  aviso: { type: String, required: true } // qué hacer si un plato choca con una alergia
});
const { t } = useI18n();
const { nombreDe, enIdioma, nombreProteina, nombreDia } = useFormato();
const { lineas } = useCantidades();
const { platoDe } = usePlatos();
const { explicar } = useConflictos();

function describir(h) {
  const plato = platoDe(h.plato_id);
  return {
    ...h, lineas: lineas(h, pauta),
    titulo: plato ? nombreDe(plato) : h.proteina_id ? nombreProteina(h.proteina_id) : t('menus.libre'),
    preparacion: plato ? enIdioma(plato, 'preparacion') : '',
    conflicto: explicar(conflictosHueco(h, plato, perfil, mapaAlimentos.value))
  };
}
const dias = computed(() => [1, 2, 3, 4, 5, 6, 7].map((dia) => ({ dia, huecos: huecos.filter((h) => h.dia === dia).map(describir) })));
</script>

<template>
  <ol class="dias">
    <li v-for="d in dias" :key="d.dia" :class="{ actual: d.dia === diaActual }" :aria-current="d.dia === diaActual ? 'date' : undefined">
      <h3>{{ nombreDia(d.dia) }}<span v-if="d.dia === diaActual" class="hoy">{{ t('nav.hoy') }}</span></h3>
      <div v-for="h in d.huecos" :key="h.momento" class="comida">
        <p class="secundario">{{ t(`momento.${h.momento}`) }}</p>
        <p class="plato"><span v-if="h.proteina_id" class="muestra" :style="{ background: `var(--p-${h.proteina_id})` }" />{{ h.titulo }}</p>
        <p v-if="h.conflicto" class="conflicto"><Icono nombre="aviso" /><span>{{ h.conflicto }}. {{ aviso }}</span></p>
        <ListaCantidades :lineas="h.lineas" />
        <details v-if="h.preparacion">
          <summary>{{ t('menus.preparacion') }}</summary>
          <p class="texto">{{ h.preparacion }}</p>
        </details>
      </div>
    </li>
  </ol>
</template>

<style scoped>
.dias > li { padding: 12px 0 16px; border-top: 1px solid var(--linea); }
/* El día de hoy, entero de otro color */
.dias > .actual { margin: 0 calc(var(--margen) * -1); padding: 12px var(--margen) 16px; border-color: var(--dia-actual); background: var(--dia-actual); }
.hoy { display: inline-block; margin-left: 8px; padding: 2px 10px; border-radius: 99px; background: var(--berenjena); color: var(--superficie); font-size: 0.875rem; line-height: 1.4; }
h3 { font-size: 1.125rem; }
.comida { margin-top: 8px; }
.plato { font-weight: 700; overflow-wrap: anywhere; }
.muestra { display: inline-block; width: 12px; height: 12px; margin-right: 8px; border-radius: 3px; }
.conflicto { display: flex; gap: 8px; color: var(--superado); font-weight: 700; }
.conflicto svg { flex: none; }
summary { display: flex; align-items: center; min-height: var(--tactil); color: var(--berenjena); text-decoration: underline; cursor: pointer; }
.texto { white-space: pre-line; }
@media (min-width: 900px) {
  .dias > li { display: grid; grid-template-columns: 7rem 1fr 1fr; gap: 24px; }
  .dias > .actual { margin: 0 -16px; padding: 16px; border-radius: var(--radio-tarjeta); }
  .hoy { display: table; margin: 4px 0 0; }
  .comida { margin-top: 0; }
}
</style>
