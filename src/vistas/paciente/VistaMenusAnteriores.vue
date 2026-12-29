<script setup>
import { computed, nextTick, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import AvisoError from '../../componentes/AvisoError.vue';
import Icono from '../../componentes/Icono.vue';
import MenuSemana from '../../componentes/MenuSemana.vue';
import { useFormato } from '../../composables/useFormato.js';
import { hoy } from '../../composables/useHoy.js';
import { useMisAlergias } from '../../composables/useMisAlergias.js';
import { useTablero } from '../../composables/useTablero.js';
import { lunesDe } from '../../dominio/fechas.js';
import { menusAnteriores } from '../../dominio/menus.js';

// Los menús que ya no valen: la lista o, con `id`, uno entero
const { id } = defineProps({ id: { type: String, default: null } });
const { t } = useI18n();
const { fechaMedia, delDia } = useFormato();
const datos = useTablero();
const { errorLectura } = datos;
const { perfil, error: errorAlimentos, cargar: leerAlimentos } = useMisAlergias();

const esteLunes = computed(() => lunesDe(hoy.value));
const leer = () => Promise.all([datos.leerSemana(esteLunes.value), leerAlimentos()]);
watch(esteLunes, leer, { immediate: true });
const listo = computed(() => Boolean(datos.tablero(esteLunes.value)));
const anteriores = computed(() => menusAnteriores(datos.menus.value, esteLunes.value));
const visto = computed(() => anteriores.value.find((m) => m.id === id));
const error = computed(() => errorLectura.value || errorAlimentos.value);

const fechas = (m) => (m.hasta
  ? t('menu.del_al', { desde: fechaMedia(m.vigente_desde, m.vigente_desde.slice(0, 4) !== m.hasta.slice(0, 4)), hasta: fechaMedia(m.hasta, true) })
  : t('menu.desde', { desde: delDia(m.vigente_desde, true) }));

// Entre la lista y un menú no cambia el componente: el foco pasa al título
const titulo = ref(null);
watch(() => id, async () => {
  await nextTick();
  titulo.value?.focus();
});
</script>

<template>
  <div class="anteriores">
    <RouterLink class="enlace atras" :to="{ name: id ? 'menus_anteriores' : 'menu' }">
      <Icono nombre="anterior" />{{ t(id ? 'menu.anteriores' : 'nav.menu') }}</RouterLink>
    <h1 ref="titulo" tabindex="-1">{{ visto ? fechas(visto) : t('menu.anteriores') }}</h1>

    <AvisoError :clave="error" />
    <button v-if="error" type="button" class="boton" @click="leer">{{ t('comun.reintentar') }}</button>
    <p v-else-if="!listo || (id && !perfil)" class="secundario">{{ t('comun.cargando') }}</p>

    <template v-if="listo && id">
      <p v-if="!visto">{{ t('menu.no_existe') }}</p>
      <template v-else-if="perfil">
        <p v-if="visto.nombre || !visto.hasta" class="secundario">{{ [visto.nombre, !visto.hasta && t('menu.retirado')].filter(Boolean).join(' · ') }}</p>
        <MenuSemana :huecos="visto.huecos" :pauta="datos.pauta(visto.vigente_desde)" :perfil="perfil" :aviso="t('menu.aviso_alergia')" />
      </template>
    </template>
    <template v-else-if="listo">
      <p v-if="!anteriores.length">{{ t('menu.sin_anteriores') }}</p>
      <ul v-else>
        <li v-for="m in anteriores" :key="m.id">
          <RouterLink class="enlace" :to="{ name: 'menu_anterior', params: { id: m.id } }">{{ fechas(m) }}</RouterLink>
          <p v-if="m.nombre || !m.hasta" class="secundario">{{ [m.nombre, !m.hasta && t('menu.retirado')].filter(Boolean).join(' · ') }}</p>
        </li>
      </ul>
    </template>
  </div>
</template>

<style scoped>
.anteriores { display: grid; gap: 12px; max-width: 46rem; }
.atras { display: inline-flex; align-items: center; justify-self: start; min-height: var(--tactil); }
h1:focus { outline: none; }
li { padding: 8px 0; border-bottom: 1px solid var(--linea); }
li a { display: flex; align-items: center; min-height: var(--tactil); font-weight: 700; }
li p { overflow-wrap: anywhere; }
</style>
