<script setup>
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import AvisoError from '../../componentes/AvisoError.vue';
import { useEnvio } from '../../composables/useEnvio.js';
import { anularInvitacion, crearInvitacion, listarInvitaciones } from '../../datos/pacientes.js';
import { crearEnlace } from '../../dominio/enlaces.js';
import { estadoInvitacion } from '../../dominio/pacientes.js';

const { fila } = defineProps({ fila: { type: Object, required: true } });
defineEmits(['cambio']);
const { t, locale } = useI18n();
const { enviando, error, enviar } = useEnvio();
const invitaciones = ref(null);
const enlace = ref('');
const copiado = ref('');
const campo = ref(null);

const actual = computed(() => estadoInvitacion(invitaciones.value ?? [], new Date()));
const caduca = computed(() =>
  actual.value.invitacion && new Intl.DateTimeFormat(`${locale.value}-ES`, { dateStyle: 'long', timeStyle: 'short' })
    .format(new Date(actual.value.invitacion.caduca_at))
);

const leer = async () => { invitaciones.value = await listarInvitaciones(fila.id); };
if (!fila.usuario_id) enviar(leer);

const crear = () =>
  enviar(async () => {
    copiado.value = '';
    enlace.value = '';
    enlace.value = crearEnlace(location.origin, await crearInvitacion(fila.id));
    await leer();
  });
const anular = () =>
  enviar(async () => {
    await anularInvitacion(actual.value.invitacion.id);
    enlace.value = '';
    await leer();
  });
async function copiar() {
  try {
    await navigator.clipboard.writeText(enlace.value);
    copiado.value = 'invitacion.copiado';
  } catch {
    // Sin permiso para el portapapeles: queda seleccionado para copiarlo a mano
    campo.value.focus();
    campo.value.select();
    copiado.value = 'invitacion.copia_manual';
  }
}
</script>

<template>
  <div class="formulario">
    <p v-if="fila.usuario_id">{{ t('invitacion.ya_tiene') }}</p>
    <template v-else>
      <p v-if="invitaciones">{{ t(`invitacion.estado_${actual.estado}`, { fecha: caduca }) }}</p>
      <p v-else-if="enviando" class="secundario">{{ t('comun.cargando') }}</p>

      <template v-if="enlace">
        <label class="campo"><span>{{ t('invitacion.enlace') }}</span>
          <input ref="campo" :value="enlace" readonly aria-describedby="ayuda-enlace">
          <span id="ayuda-enlace" class="secundario">{{ t('invitacion.solo_ahora') }}</span></label>
        <button type="button" class="boton boton-principal" @click="copiar">{{ t('invitacion.copiar') }}</button>
        <div role="status"><p v-if="copiado">{{ t(copiado) }}</p></div>
      </template>

      <AvisoError :clave="error" />
      <template v-if="invitaciones">
        <button type="button" class="boton" :class="{ 'boton-principal': !enlace }" :disabled="enviando" @click="crear">
          {{ t(actual.estado === 'ninguna' ? 'invitacion.crear' : 'invitacion.crear_otra') }}
        </button>
        <p v-if="actual.estado === 'pendiente'" class="secundario">{{ t('invitacion.crear_otra_ayuda') }}</p>
        <button v-if="actual.estado === 'pendiente'" type="button" class="boton" :disabled="enviando" @click="anular">
          {{ t('invitacion.anular') }}
        </button>
      </template>
      <button v-else-if="error" type="button" class="boton" @click="enviar(leer)">{{ t('comun.reintentar') }}</button>
    </template>
  </div>
</template>
