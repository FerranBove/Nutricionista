<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { mapaAlimentos, useDetalle } from '../composables/useDetalle.js';
import { useFormato } from '../composables/useFormato.js';
import { usePlatos } from '../composables/usePlatos.js';
import { cantidadesQueFaltan } from '../dominio/menus.js';

// Para el nutricionista: qué cantidades del menú no están en la pauta
const { huecos, pauta, pacienteId } = defineProps({
  huecos: { type: Array, required: true },
  pauta: { type: Object, default: null },
  pacienteId: { type: String, required: true }
});
const { t } = useI18n();
const { nombreProteina } = useFormato();
const { nombreAlimento } = useDetalle();
const { platos, platoDe } = usePlatos();
const faltan = computed(() => (pauta && platos.value ? cantidadesQueFaltan(huecos, platoDe, pauta, mapaAlimentos.value) : [])
  .map((f) => `${f.alimento ? nombreAlimento(f.alimento) : nombreProteina(f.categoria)} (${t(`momento.${f.momento}`).toLowerCase()})`));
</script>

<template>
  <div v-if="faltan.length" class="faltan">
    <p>{{ t('menus.faltan_cantidades', { lista: faltan.join(', ') }) }}</p>
    <RouterLink class="enlace" :to="{ name: 'ficha_pauta', params: { id: pacienteId } }">{{ t('menus.ir_a_pauta') }}</RouterLink>
  </div>
</template>

<style scoped>
.faltan { padding: 12px; border-left: 4px solid var(--limite); background: var(--superficie); overflow-wrap: anywhere; }
a { display: inline-flex; align-items: center; min-height: var(--tactil); }
</style>
