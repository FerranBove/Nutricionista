<script setup>
import { ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import AvisoError from '../../componentes/AvisoError.vue';
import { invitacion, olvidarInvitacion } from '../../composables/useEnlace.js';
import { useEnvio } from '../../composables/useEnvio.js';
import { useSesion } from '../../composables/useSesion.js';

const { t } = useI18n();
const router = useRouter();
const { usuario, estado, aceptarInvitacion, salir } = useSesion();
const { enviando, error, enviar } = useEnvio();
const rechazada = ref(false);
// Otro enlace abierto en la misma pestaña: no se recarga la página
watch(invitacion, (nueva) => {
  if (!nueva) return;
  rechazada.value = false;
  error.value = '';
});

async function aceptar() {
  if (await enviar(aceptarInvitacion)) router.replace('/');
  else rechazada.value = !invitacion.value;
}
function ignorar() {
  olvidarInvitacion();
  router.replace('/');
}
</script>

<template>
  <div class="formulario">
    <h1>{{ t('invitacion.titulo') }}</h1>

    <template v-if="rechazada || !invitacion">
      <AvisoError :clave="rechazada ? 'error.invitacion' : ''" />
      <p v-if="!rechazada">{{ t('invitacion.incompleta') }}</p>
      <RouterLink class="boton" to="/">{{ t('comun.inicio') }}</RouterLink>
    </template>

    <template v-else-if="estado === 'anonimo'">
      <p>{{ t('invitacion.explicacion') }}</p>
      <RouterLink class="boton boton-principal" :to="{ name: 'registro' }">{{ t('acceso.registro') }}</RouterLink>
      <RouterLink class="boton" :to="{ name: 'entrar' }">{{ t('acceso.con_cuenta') }}</RouterLink>
    </template>

    <template v-else>
      <p class="cuenta">{{ t('acceso.cuenta', { correo: usuario.email }) }}</p>
      <template v-if="estado === 'sin_ficha'">
        <p>{{ t('invitacion.aceptar_texto') }}</p>
        <button type="button" class="boton boton-principal" :disabled="enviando" @click="aceptar">
          {{ t(enviando ? 'comun.enviando' : 'invitacion.aceptar') }}
        </button>
      </template>
      <p v-else>{{ t(`invitacion.no_para_${estado}`) }}</p>
      <AvisoError :clave="error" />
      <button type="button" class="boton" :disabled="enviando" @click="enviar(() => salir({ conservarInvitacion: true }))">
        {{ t('invitacion.otra_cuenta') }}
      </button>
      <button type="button" class="boton boton-texto" @click="ignorar">{{ t('invitacion.ignorar') }}</button>
    </template>
  </div>
</template>
