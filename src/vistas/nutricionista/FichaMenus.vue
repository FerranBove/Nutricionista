<script setup>
import { computed, nextTick, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import AvisoCantidades from '../../componentes/AvisoCantidades.vue';
import AvisoError from '../../componentes/AvisoError.vue';
import DialogoConfirmar from '../../componentes/DialogoConfirmar.vue';
import Icono from '../../componentes/Icono.vue';
import MenuSemana from '../../componentes/MenuSemana.vue';
import { anunciar } from '../../composables/useAnuncio.js';
import { cargarNombres, mapaAlimentos } from '../../composables/useDetalle.js';
import { useEnvio } from '../../composables/useEnvio.js';
import { useFormato } from '../../composables/useFormato.js';
import { hoy } from '../../composables/useHoy.js';
import { usePlatos } from '../../composables/usePlatos.js';
import { claveError } from '../../datos/errores.js';
import { borrarMenu, despublicarMenu, leerMenus } from '../../datos/menus.js';
import { leerPautas } from '../../datos/pautas.js';
import { lunesDe, sumarDias } from '../../dominio/fechas.js';
import { conflictosHueco, huecosVacios, menuVigente, perfilDe } from '../../dominio/menus.js';
import { pautaVigente } from '../../dominio/pauta.js';
import EditorMenu from './EditorMenu.vue';

const { fila } = defineProps({ fila: { type: Object, required: true } });
const emit = defineEmits(['cambio']);
const { t } = useI18n();
const { fechaMedia } = useFormato();
const { platoDe } = usePlatos();

const menus = ref(null);
const pautas = ref([]);
const errorLectura = ref('');
let peticion = 0;
async function leer() {
  const mia = ++peticion;
  errorLectura.value = '';
  try {
    const [leidos, versiones] = await Promise.all([leerMenus(fila.id), leerPautas(fila.id), cargarNombres()]);
    if (mia !== peticion) return;
    pautas.value = versiones;
    menus.value = leidos;
  } catch (e) {
    console.error(e);
    if (mia === peticion) errorLectura.value = claveError(e);
  }
}
leer();

const perfil = computed(() => perfilDe(fila));
const esteLunes = computed(() => lunesDe(hoy.value));
const enVigor = computed(() => menuVigente(menus.value ?? [], esteLunes.value)?.id);
// La ficha o un plato pueden haber cambiado después de publicar
const conProblemas = (m) => m.estado === 'publicado'
  && m.huecos.some((h) => conflictosHueco(h, platoDe(h.plato_id), perfil.value, mapaAlimentos.value).length);
// El que está en vigor usa la pauta de ahora, como lo ve el paciente
const pautaDe = (m) => pautaVigente(pautas.value, m.id === enVigor.value ? esteLunes.value : m.vigente_desde);
const alDia = (m) => m.id === enVigor.value || (m.estado === 'publicado' && m.vigente_desde > esteLunes.value);
const titulo = (m) => m.nombre || t('menus.sin_nombre');
const estado = (m) => t(m.estado === 'publicado' ? 'menus.estado_publicado' : 'menus.estado_borrador');

const editando = ref(null);
const paraPublicar = ref(false); // se abre con la revisión de publicar delante
function editar(m, publicar = false) {
  paraPublicar.value = publicar;
  editando.value = m;
}
// Se vuelve a leer: puede haber cambiado en otro dispositivo
async function abrir(id, publicar) {
  await accion.enviar(leer);
  const m = !errorLectura.value && menus.value.find((x) => x.id === id);
  if (m) editar(m, publicar && m.estado !== 'publicado');
}
const viendo = ref(null); // id
const menuVisto = computed(() => menus.value?.find((m) => m.id === viendo.value));
const crear = () => {
  editar({ id: null, nombre: '', vigente_desde: sumarDias(esteLunes.value, 7), huecos: huecosVacios() });
};
const duplicar = (m) => {
  editar({ id: null, nombre: m.nombre, vigente_desde: sumarDias(esteLunes.value, 7), huecos: m.huecos });
};
// Al cambiar de vista el botón pulsado desaparece: el foco pasa al título
const raiz = ref(null);
watch([editando, viendo], async () => {
  await nextTick();
  raiz.value?.querySelector('h2')?.focus();
});
async function cerrar() {
  editando.value = null;
  await leer();
}
function publicado(corregido) {
  anunciar(t(corregido ? 'menus.corregido' : 'menus.publicado'));
  emit('cambio');
  return cerrar();
}
const accionDe = (que, m) => t('menus.accion_de', { accion: t(`menus.${que}`), nombre: titulo(m), fecha: fechaMedia(m.vigente_desde, true) });

const accion = useEnvio();
const dialogo = ref(null);
const pregunta = ref({ titulo: '', texto: '', accion: '' });
async function confirmar(que, m, hacer) {
  const texto = que === 'borrar' && m.estado === 'publicado' ? 'menus.borrar_publicado' : `menus.${que}_texto`;
  pregunta.value = { titulo: t(`menus.${que}_titulo`), texto: t(texto), accion: t(`menus.${que}`) };
  await nextTick();
  if (!(await dialogo.value.preguntar())) return;
  if (!(await accion.enviar(() => hacer(m.id, m.estado)))) {
    await leer();
    return;
  }
  anunciar(t(`menus.${que}_hecho`));
  emit('cambio');
  await leer();
  // El botón pulsado ya no está
  await nextTick();
  raiz.value?.querySelector('h2')?.focus();
}
</script>

<template>
  <div ref="raiz">
  <EditorMenu v-if="editando" :fila="fila" :menu="editando" :menus="menus" :pautas="pautas" :para-publicar="paraPublicar" @cambio="leer" @cerrar="cerrar" @publicado="publicado" />

  <div v-else-if="menuVisto" class="menus">
    <button type="button" class="boton boton-texto volver" @click="viendo = null"><Icono nombre="anterior" />{{ t('menus.volver') }}</button>
    <h2 tabindex="-1">{{ titulo(menuVisto) }}</h2>
    <p class="secundario">{{ t('menus.lunes', { fecha: fechaMedia(menuVisto.vigente_desde, true) }) }} · {{ estado(menuVisto) }}</p>
    <MenuSemana :huecos="menuVisto.huecos" :pauta="pautaDe(menuVisto)" :perfil="perfil" :aviso="t('menus.aviso_nutricionista')" />
  </div>

  <div v-else class="menus">
    <div class="cabecera">
      <h2 tabindex="-1">{{ t('ficha.menus') }}</h2>
      <button type="button" class="boton boton-principal" :disabled="!menus" @click="crear">{{ t('menus.nuevo') }}</button>
    </div>
    <AvisoError :clave="errorLectura || accion.error.value" />
    <button v-if="errorLectura" type="button" class="boton" @click="leer">{{ t('comun.reintentar') }}</button>
    <p v-else-if="!menus" class="secundario">{{ t('comun.cargando') }}</p>
    <p v-else-if="!menus.length">{{ t('menus.ninguno') }}</p>
    <ul v-if="menus">
      <li v-for="m in menus" :key="m.id">
        <div>
          <h3>{{ titulo(m) }}</h3>
          <p class="secundario">
            {{ t('menus.lunes', { fecha: fechaMedia(m.vigente_desde, true) }) }} · {{ estado(m) }}
            <strong v-if="m.id === enVigor" class="bien">{{ t('menus.en_vigor') }}</strong>
          </p>
          <p v-if="conProblemas(m)" class="problema"><Icono nombre="aviso" /><span>{{ t('menus.publicado_con_problemas') }}</span></p>
        </div>
        <AvisoCantidades v-if="alDia(m)" class="cantidades" :huecos="m.huecos" :pauta="pautaDe(m)" :paciente-id="fila.id" />
        <div class="botones">
          <button type="button" class="boton" :disabled="accion.enviando.value" :aria-label="accionDe('editar', m)" @click="abrir(m.id, false)">{{ t('menus.editar') }}</button>
          <button v-if="m.estado === 'publicado'" type="button" class="boton" :disabled="accion.enviando.value"
            :aria-label="accionDe('despublicar', m)" @click="confirmar('despublicar', m, despublicarMenu)">{{ t('menus.despublicar') }}</button>
          <button v-else type="button" class="boton" :disabled="accion.enviando.value" :aria-label="accionDe('publicar', m)" @click="abrir(m.id, true)">{{ t('menus.publicar_corto') }}</button>
          <button v-if="m.estado === 'publicado'" type="button" class="boton" :aria-label="accionDe('ver', m)" @click="viendo = m.id">{{ t('menus.ver') }}</button>
          <button type="button" class="boton" :aria-label="accionDe('duplicar', m)" @click="duplicar(m)">{{ t('menus.duplicar') }}</button>
          <button type="button" class="boton boton-peligro" :disabled="accion.enviando.value"
            :aria-label="accionDe('borrar', m)" @click="confirmar('borrar', m, borrarMenu)">{{ t('menus.borrar') }}</button>
        </div>
      </li>
    </ul>
    <DialogoConfirmar ref="dialogo" v-bind="pregunta" />
  </div>
  </div>
</template>

<style scoped>
.menus { display: grid; gap: 12px; max-width: 52rem; }
.volver { padding-left: 0; }
.cabecera { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; }
li { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 16px; padding: 12px 0; border-top: 1px solid var(--linea); }
.cantidades { flex: 1 1 100%; order: 1; }
h3 { font-size: 1rem; overflow-wrap: anywhere; }
.problema { display: flex; gap: 8px; color: var(--superado); font-weight: 700; }
.problema svg { flex: none; }
</style>
