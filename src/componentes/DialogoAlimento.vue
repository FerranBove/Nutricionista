<script setup>
import { nextTick, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { cargarAlimentos, useDetalle } from '../composables/useDetalle.js';
import { useEnvio } from '../composables/useEnvio.js';
import { guardarAlimento } from '../datos/alimentos.js';
import { olvidarDiccionarios } from '../datos/diccionarios.js';
import { seLlama } from '../dominio/pacientes.js';
import AvisoError from './AvisoError.vue';
import CamposAlimento from './CamposAlimento.vue';

// Crear un alimento propio sin salir de donde se está
const emit = defineEmits(['creado']);
const { t } = useI18n();
const { enviando, error, enviar } = useEnvio();
const dialogo = ref(null);
const abierto = ref(false);
const f = reactive({});
const { alimentos } = useDetalle();
let id = null;
// Tras un fallo no se sabe si llegó a guardarse: antes de repetir se vuelve a leer
let dudoso = false;

async function abrir(nombre) {
  id = null;
  error.value = '';
  Object.assign(f, { nombre_ca: nombre, nombre_es: '', categoria_id: '', alergenos: [] });
  abierto.value = true;
  await nextTick();
  dialogo.value.showModal();
}
async function guardar() {
  const bien = await enviar(async () => {
    if (dudoso) {
      olvidarDiccionarios();
      await cargarAlimentos();
    }
    if (alimentos.value.some((a) => a.id !== id && seLlama(a, f.nombre_ca))) {
      dudoso = false;
      throw new Error('alimento_repetido');
    }
    dudoso = true;
    id = await guardarAlimento({ id, ...f });
    await cargarAlimentos();
    dudoso = false;
  });
  if (!bien) return;
  dialogo.value.close();
  emit('creado', id);
}
defineExpose({ abrir });
</script>

<template>
  <dialog ref="dialogo" aria-labelledby="titulo-alimento" @cancel="enviando && $event.preventDefault()" @close="abierto = false">
    <form v-if="abierto" @submit.prevent="guardar">
      <h2 id="titulo-alimento">{{ t('alimentos.titulo_nuevo') }}</h2>
      <p class="secundario">{{ t('alimentos.crear_ayuda') }}</p>
      <fieldset class="campos" :disabled="enviando"><CamposAlimento :model-value="f" /></fieldset>
      <AvisoError :clave="error" />
      <div class="botones">
        <button class="boton boton-principal" :disabled="enviando">{{ t(enviando ? 'comun.enviando' : 'alimentos.crear_anadir') }}</button>
        <button type="button" class="boton" :disabled="enviando" @click="dialogo.close()">{{ t('comun.cancelar') }}</button>
      </div>
    </form>
  </dialog>
</template>

<style scoped>
dialog { width: min(34rem, calc(100% - 24px)); max-height: 90dvh; padding: 24px; border: 0; background: var(--superficie); color: var(--tinta); }
dialog::backdrop { background: rgb(42 27 51 / 0.55); }
form, .campos { display: grid; gap: 16px; }
</style>
