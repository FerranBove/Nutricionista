<script setup>
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import AvisoError from '../../componentes/AvisoError.vue';
import CampoContrasena from '../../componentes/CampoContrasena.vue';
import { anunciar } from '../../composables/useAnuncio.js';
import { errorEnlace } from '../../composables/useEnlace.js';
import { useEnvio } from '../../composables/useEnvio.js';
import { useSesion } from '../../composables/useSesion.js';

const { t } = useI18n();
const router = useRouter();
const { usuario, cambiarContrasena } = useSesion();
const { enviando, error, enviar } = useEnvio();
const contrasena = ref('');
const valido = computed(() => usuario.value && !errorEnlace.value);

async function alEnviar() {
  if (!(await enviar(() => cambiarContrasena(contrasena.value)))) return;
  anunciar(t('acceso.cambiada'));
  router.replace('/');
}
</script>

<template>
  <form v-if="valido" class="formulario" @submit.prevent="alEnviar">
    <h1>{{ t('acceso.nueva') }}</h1>
    <p class="cuenta">{{ t('acceso.cuenta', { correo: usuario.email }) }}</p>
    <CampoContrasena v-model="contrasena" nueva />
    <AvisoError :clave="error" />
    <button class="boton boton-principal" :disabled="enviando">{{ t(enviando ? 'comun.enviando' : 'acceso.cambiar') }}</button>
  </form>
  <div v-else class="formulario">
    <h1>{{ t('acceso.enlace_caducado') }}</h1>
    <p>{{ t('acceso.enlace_caducado_texto') }}</p>
    <RouterLink class="boton boton-principal" :to="usuario ? '/' : { name: 'recuperar' }">
      {{ t(usuario ? 'comun.inicio' : 'acceso.recuperar') }}
    </RouterLink>
  </div>
</template>
