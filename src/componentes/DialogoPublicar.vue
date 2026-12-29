<script setup>
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import Icono from './Icono.vue';

// Última revisión antes de que el paciente vea un menú, nuevo o corregido
defineProps({
  alergias: { type: Array, required: true }, // nombres de alérgenos y alimentos
  otras: { type: String, required: true },
  corrige: Boolean, // cambios en uno ya publicado
  sustituye: Boolean, // ya hay otro publicado para ese lunes
  avisos: { type: Array, required: true }
});
const { t } = useI18n();
const dialogo = ref(null);
const menuRevisado = ref(false);
const alergiasRevisadas = ref(false);
let resolver = null;

function preguntar() {
  menuRevisado.value = false;
  alergiasRevisadas.value = false;
  dialogo.value.showModal();
  return new Promise((r) => { resolver = r; });
}
function responder(respuesta) {
  resolver?.(respuesta);
  resolver = null;
  dialogo.value?.close(); // puede haberse quitado ya de la página
}
defineExpose({ preguntar });
</script>

<template>
  <dialog ref="dialogo" aria-labelledby="titulo-publicar" @close="responder(false)">
    <form @submit.prevent="responder(true)">
      <h2 id="titulo-publicar">{{ t(corrige ? 'menus.corregir_pregunta' : 'menus.publicar_titulo') }}</h2>
      <p>{{ t(corrige ? 'menus.corregir_texto' : sustituye ? 'menus.publicar_sustituye' : 'menus.publicar_texto') }}</p>
      <ul v-if="avisos.length" class="puntos"><li v-for="(a, i) in avisos" :key="i">{{ a }}</li></ul>
      <p>{{ alergias.length ? t('menus.alergias', { lista: alergias.join(', ') }) : t('menus.sin_alergias') }}</p>
      <p v-if="otras" class="otras"><Icono nombre="aviso" /><span>{{ t('menus.otras_revisar') }}<br><strong>{{ otras }}</strong></span></p>
      <label class="marca"><input v-model="menuRevisado" type="checkbox" required>{{ t('menus.menu_revisado') }}</label>
      <label class="marca"><input v-model="alergiasRevisadas" type="checkbox" required>{{ t('menus.alergias_revisadas') }}</label>
      <div class="botones">
        <button class="boton boton-principal" :disabled="!menuRevisado || !alergiasRevisadas">{{ t(corrige ? 'menus.corregir' : 'menus.publicar') }}</button>
        <button type="button" class="boton" @click="responder(false)">{{ t('comun.cancelar') }}</button>
      </div>
    </form>
  </dialog>
</template>

<style scoped>
dialog { width: min(32rem, calc(100% - 24px)); max-height: 90dvh; padding: 24px; border: 0; background: var(--superficie); color: var(--tinta); }
dialog::backdrop { background: rgb(42 27 51 / 0.55); }
form { display: grid; gap: 12px; }
p { overflow-wrap: anywhere; }
.puntos { padding-left: 20px; list-style: disc; }
.otras { display: flex; gap: 8px; padding: 12px; border-left: 4px solid var(--limite); background: var(--fondo); }
.otras svg { flex: none; color: var(--limite); }
</style>
