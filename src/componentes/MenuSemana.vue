<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useConflictos } from '../composables/useConflictos.js';
import { mapaAlimentos, useDetalle } from '../composables/useDetalle.js';
import { useFormato } from '../composables/useFormato.js';
import { usePlatos } from '../composables/usePlatos.js';
import { cantidadesPlato, conflictosHueco } from '../dominio/menus.js';
import Icono from './Icono.vue';

// Un menú entero, solo para leer, con las cantidades de la pauta
const { huecos, pauta, perfil } = defineProps({
  huecos: { type: Array, required: true },
  pauta: { type: Object, default: null },
  perfil: { type: Object, required: true },
  diaActual: { type: Number, default: 0 }, // 1-7; 0 = ninguno
  aviso: { type: String, required: true } // qué hacer si un plato choca con una alergia
});
const { t } = useI18n();
const { nombreDe, enIdioma, nombreProteina, nombreDia, cantidad, intervalo } = useFormato();
const { nombreAlimento } = useDetalle();
const { platoDe } = usePlatos();
const { explicar } = useConflictos();

const nombres = (lista) => lista
  .map((a) => (a.opcional ? t('menus.opcional', { nombre: nombreAlimento(a.alimento_id) }) : nombreAlimento(a.alimento_id))).join(', ');

function describir(h) {
  const plato = platoDe(h.plato_id);
  const alimentos = plato?.alimentos ?? [];
  const de = (papel) => alimentos.filter((a) => a.papel === papel);
  const lineas = cantidadesPlato(plato ?? { proteina_id: h.proteina_id, alimentos: [] }, pauta, h.momento, mapaAlimentos.value)
    .map((c) => ({ nombre: c.alimentos.length ? nombres(de(c.papel)) : nombreProteina(h.proteina_id), cantidad: cantidad(c.cantidad) }));
  if (de('verdura').length) lineas.push({ nombre: nombres(de('verdura')), cantidad: intervalo(pauta?.verdura_min_g, pauta?.verdura_max_g) });
  if (de('otro').length) lineas.push({ nombre: nombres(de('otro')), cantidad: '' });
  return {
    ...h, lineas,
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
      <h3>{{ nombreDia(d.dia) }}</h3>
      <div v-for="h in d.huecos" :key="h.momento" class="comida">
        <p class="secundario">{{ t(`momento.${h.momento}`) }}</p>
        <p class="plato"><span v-if="h.proteina_id" class="muestra" :style="{ background: `var(--p-${h.proteina_id})` }" />{{ h.titulo }}</p>
        <p v-if="h.conflicto" class="conflicto"><Icono nombre="aviso" /><span>{{ h.conflicto }}. {{ aviso }}</span></p>
        <dl v-if="h.lineas.length">
          <div v-for="(l, i) in h.lineas" :key="i"><dt>{{ l.nombre }}</dt><dd>{{ l.cantidad }}</dd></div>
        </dl>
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
.actual { box-shadow: inset 0 3px var(--berenjena); }
h3 { font-size: 1.125rem; }
.comida { margin-top: 8px; }
.plato { font-weight: 700; overflow-wrap: anywhere; }
.muestra { display: inline-block; width: 12px; height: 12px; margin-right: 8px; border-radius: 3px; }
.conflicto { display: flex; gap: 8px; color: var(--superado); font-weight: 700; }
.conflicto svg { flex: none; }
dl, dd { margin: 0; }
dl div { display: flex; justify-content: space-between; gap: 16px; }
dt { min-width: 0; overflow-wrap: anywhere; }
dd { flex: 0 0 auto; max-width: 55%; text-align: right; font-variant-numeric: tabular-nums; }
summary { display: flex; align-items: center; min-height: var(--tactil); color: var(--berenjena); text-decoration: underline; cursor: pointer; }
.texto { white-space: pre-line; }
@media (min-width: 900px) {
  .dias > li { display: grid; grid-template-columns: 7rem 1fr 1fr; gap: 24px; }
  .comida { margin-top: 0; }
}
</style>
