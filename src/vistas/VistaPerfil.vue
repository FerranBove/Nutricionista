<script setup>
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import AvisoError from '../componentes/AvisoError.vue';
import SelectorIdioma from '../componentes/SelectorIdioma.vue';
import { useEnvio } from '../composables/useEnvio.js';
import { useSesion } from '../composables/useSesion.js';

const { t } = useI18n();
const { usuario, perfil, cambiarNombre, salir } = useSesion();
const guardar = useEnvio();
const salida = useEnvio();
const nombre = ref(perfil.value?.nombre ?? '');
const guardado = ref(false);

async function alGuardar() {
  guardado.value = false;
  guardado.value = await guardar.enviar(() => cambiarNombre(nombre.value.trim()));
}
</script>

<template>
  <div class="formulario">
    <h1>{{ t('nav.perfil') }}</h1>
    <p class="cuenta">{{ t('acceso.cuenta', { correo: usuario.email }) }}</p>
    <form v-if="perfil" class="formulario" @submit.prevent="alGuardar">
      <label class="campo">
        <span>{{ t('perfil.nombre') }}</span>
        <input v-model="nombre" required pattern=".*\S.*" maxlength="100" autocomplete="name" @input="guardado = false">
      </label>
      <AvisoError :clave="guardar.error.value" />
      <button class="boton boton-principal" :disabled="guardar.enviando.value">
        {{ t(guardar.enviando.value ? 'comun.enviando' : 'comun.guardar') }}
      </button>
      <div role="status"><p v-if="guardado" class="bien">{{ t('comun.guardado') }}</p></div>
    </form>
    <section>
      <h2>{{ t('app.idioma') }}</h2>
      <SelectorIdioma />
    </section>
    <RouterLink class="boton" :to="{ name: 'contrasena' }">{{ t('acceso.cambiar') }}</RouterLink>
    <AvisoError :clave="salida.error.value" />
    <button type="button" class="boton" :disabled="salida.enviando.value" @click="salida.enviar(() => salir())">
      {{ t('perfil.salir') }}
    </button>
    <button v-if="salida.error.value === 'error.sin_guardar'" type="button" class="boton boton-peligro"
      @click="salida.enviar(() => salir({ sinGuardar: true }))">{{ t('ficha.salir') }}</button>
  </div>
</template>
