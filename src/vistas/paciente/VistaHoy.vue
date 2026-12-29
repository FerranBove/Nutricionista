<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import AvisoError from '../../componentes/AvisoError.vue';
import Contador from '../../componentes/Contador.vue';
import DetalleComida from '../../componentes/DetalleComida.vue';
import DialogoConfirmar from '../../componentes/DialogoConfirmar.vue';
import Icono from '../../componentes/Icono.vue';
import ListaCantidades from '../../componentes/ListaCantidades.vue';
import SelectorDia from '../../componentes/SelectorDia.vue';
import SelectorProteina from '../../componentes/SelectorProteina.vue';
import TarjetaProteina from '../../componentes/TarjetaProteina.vue';
import { anunciar } from '../../composables/useAnuncio.js';
import { useCantidades } from '../../composables/useCantidades.js';
import { useComidas } from '../../composables/useComidas.js';
import { useConflictos } from '../../composables/useConflictos.js';
import { mapaAlimentos, useDetalle } from '../../composables/useDetalle.js';
import { useFormato } from '../../composables/useFormato.js';
import { hoy } from '../../composables/useHoy.js';
import { useProgreso } from '../../composables/useProgreso.js';
import { useMisAlergias } from '../../composables/useMisAlergias.js';
import { usePlatos } from '../../composables/usePlatos.js';
import { useRegistros } from '../../composables/useRegistros.js';
import { useTablero } from '../../composables/useTablero.js';
import { lunesDe } from '../../dominio/fechas.js';
import { conflictosHueco } from '../../dominio/menus.js';
import { fechaValida } from '../../dominio/historial.js';
import { TIPOS, evaluarPeriodo, sinDato, vigentes } from '../../dominio/objetivos.js';
import { racionesDeVerdura, tieneDetalle, totalVerdura } from '../../dominio/tablero.js';

const { t } = useI18n();
const { nombreDe, nombreProteina, nombreHueco } = useFormato();
const datosTablero = useTablero();
const { errorLectura: errorTablero } = datosTablero;
const { describir } = useDetalle();
const { platoDe } = usePlatos();
const { lineas } = useCantidades();
const { explicar } = useConflictos();
const alergias = useMisAlergias();
// Lo que toca según el menú y cuánto: { plato, conflicto, lineas }. Sin las alergias leídas no se enseña nada como bueno.
function delMenu(h) {
  const plato_id = datosTablero.platoPrevisto(h);
  if (h.comida || !h.prevista && !plato_id) return null;
  if (!alergias.perfil.value) return plato_id && alergias.error.value ? { sinComprobar: true } : null;
  const plato = platoDe(plato_id);
  const hueco = { momento: h.momento, proteina_id: h.prevista, plato_id };
  const conflicto = explicar(conflictosHueco(hueco, plato, alergias.perfil.value, mapaAlimentos.value));
  return { plato, conflicto, lineas: conflicto || !datosTablero.pauta(lunes.value) ? [] : lineas(hueco, datosTablero.pauta(lunes.value)) };
}
const registros = useRegistros();
const { valor, apuntar, errorLectura } = registros;
const progreso = useProgreso();
const dialogoDeshacer = ref(null);
const { aviso, comer, deshacer, detallar } = useComidas(dialogoDeshacer);

// Desde el historial se puede venir a cambiar un día concreto
// La dirección manda: sin día, es hoy, aunque pase la medianoche
const ruta = useRoute();
const router = useRouter();
const dia = computed({
  get: () => fechaValida(ruta.query.dia, hoy.value),
  set: (d) => router.replace({ query: { ...ruta.query, dia: d === hoy.value ? undefined : d } })
});
const lunes = computed(() => lunesDe(dia.value));
const tablero = computed(() => datosTablero.tablero(lunes.value));
const huecosDe = (d) => (tablero.value?.huecos ?? []).filter((h) => h.fecha === d);
const comidas = computed(() => huecosDe(dia.value));
// El contador de verdura suma lo apuntado a mano y lo de las comidas detalladas
const deComidas = (d) => racionesDeVerdura(huecosDe(d));
const total = (d, tipo) => (tipo === 'verdura' ? totalVerdura(valor(d, tipo), deComidas(d)) : valor(d, tipo));

const leer = () => registros.leerSemana(lunes.value);
const leerTablero = () => datosTablero.leerSemana(lunes.value);
watch(lunes, () => { leer(); leerTablero(); }, { immediate: true });
alergias.cargar();
const alVolver = () => { if (document.visibilityState === 'visible') { registros.refrescar(dia.value); leerTablero(); alergias.cargar(); } };
document.addEventListener('visibilitychange', alVolver);
onBeforeUnmount(() => document.removeEventListener('visibilitychange', alVolver));

watch(dia, () => { aviso.value = ''; });

const objetivos = computed(() => vigentes(registros.versiones.value ?? [], lunes.value));
const contadores = computed(() =>
  TIPOS.map((tipo) => {
    const o = objetivos.value[tipo.id];
    const r = o && evaluarPeriodo(o, dia.value, hoy.value, (d) => total(d, tipo.id));
    return { ...tipo, estado: r?.estado ?? '', progreso: progreso(o, r) };
  })
);

const pendientes = computed(() => TIPOS.filter(({ id }) => sinDato(total(dia.value, id))));
function restoCero() {
  if (!pendientes.value.length) return;
  for (const { id } of pendientes.value) apuntar(dia.value, id, 0, true);
  anunciar(t('hoy.resto_hecho'));
}

// Los botones cambian al registrar: el foco pasa al primero de la misma comida
const lista = ref(null);
async function enfocar(hueco) {
  await nextTick();
  lista.value.querySelector(`[data-hueco="${hueco.clave}"] button`)?.focus();
}
function registrar(hueco, proteina) {
  comer(hueco, proteina);
  enfocar(hueco);
}
async function quitar(hueco) {
  if (await deshacer(hueco)) enfocar(hueco);
}
const detalle = ref(null);
function guardarDetalle(hueco, datos) {
  detallar(hueco, datos);
  enfocar(hueco);
}
// La verdura que viene de una comida se cambia en su detalle
const verComida = () => detalle.value.abrir(comidas.value.find((h) => h.comida?.detalle?.raciones_verdura));

const selector = ref(null);
let huecoElegido = null;
function otraCosa(hueco) {
  huecoElegido = hueco;
  selector.value.abrir(nombreHueco(hueco));
}

const etiqueta = (accion, h) =>
  t('comida.accion_en', {
    accion: t(`comida.${accion}`),
    momento: t(`momento.${h.momento}`),
    proteina: nombreProteina(h.comida ? h.comida.proteina : h.prevista)
  });
</script>

<template>
  <div class="hoy">
    <div class="principal">
      <SelectorDia v-model="dia" :hoy="hoy" />

      <section class="comidas" :aria-label="t('hoy.comidas')">
        <AvisoError :clave="errorTablero" />
        <button v-if="errorTablero" type="button" class="boton" @click="leerTablero">{{ t('comun.reintentar') }}</button>
        <p v-else-if="!tablero" class="secundario">{{ t('comun.cargando') }}</p>
        <ul v-if="tablero" ref="lista">
          <li v-for="h in comidas" :key="h.clave" :data-hueco="h.clave">
            <div class="titulo">
              <h2>{{ t(`momento.${h.momento}`) }}</h2>
              <span v-if="h.comida" class="hecho"><Icono nombre="hecho" />{{ t('comida.comido') }}</span>
              <span v-else-if="h.fecha < hoy" class="secundario">{{ t('comida.sin_apuntar') }}</span>
            </div>
            <div class="linea">
              <TarjetaProteina v-if="h.comida" class="tarjeta" :proteina="h.comida.proteina" comida />
              <TarjetaProteina v-else-if="h.prevista" class="tarjeta" :proteina="h.prevista" />
              <p v-else class="tarjeta nada">{{ t('comida.sin_prevision') }}</p>

              <div v-if="h.comida" class="acciones">
                <button type="button" class="boton" :aria-label="etiqueta('deshacer', h)" @click="quitar(h)">
                  {{ t('comida.deshacer') }}
                </button>
                <button type="button" class="boton" :aria-label="etiqueta('corregir', h)" @click="otraCosa(h)">
                  {{ t('comida.corregir') }}
                </button>
              </div>
              <div v-else class="acciones">
                <button v-if="h.prevista" type="button" class="boton boton-principal comer"
                  :aria-label="etiqueta('lo_he_comido', h)" @click="registrar(h, h.prevista)">
                  {{ t('comida.lo_he_comido') }}
                </button>
                <button type="button" class="boton" :aria-label="etiqueta('otra_cosa', h)" @click="otraCosa(h)">
                  {{ t('comida.otra_cosa') }}
                </button>
              </div>
            </div>
            <template v-if="delMenu(h)">
              <p v-if="delMenu(h).sinComprobar" class="secundario">{{ t('menu.no_cargado') }}</p>
              <p v-if="delMenu(h).plato" class="secundario">{{ t('comida.del_menu', { plato: nombreDe(delMenu(h).plato) }) }}</p>
              <p v-if="delMenu(h).conflicto" class="conflicto"><Icono nombre="aviso" /><span>{{ delMenu(h).conflicto }}. {{ t('menu.aviso_alergia') }}</span></p>
              <ListaCantidades v-if="delMenu(h).lineas" class="cantidades" :lineas="delMenu(h).lineas" />
            </template>
            <div v-if="h.comida" class="detalle">
              <p v-if="tieneDetalle(h.comida)" class="secundario">{{ describir(h.comida.detalle).join(' · ') }}</p>
              <button type="button" class="boton boton-texto" :aria-label="etiqueta(tieneDetalle(h.comida) ? 'cambiar_detalle' : 'anadir_detalle', h)"
                @click="detalle.abrir(h)">{{ t(tieneDetalle(h.comida) ? 'comida.cambiar_detalle' : 'comida.anadir_detalle') }}</button>
            </div>
          </li>
        </ul>
        <p v-if="aviso" class="aviso">{{ aviso }}</p>
      </section>
    </div>

    <section class="contadores" aria-labelledby="titulo-contadores">
      <div class="cabecera-contadores">
        <h2 id="titulo-contadores">{{ t('hoy.contadores') }}</h2>
        <RouterLink class="enlace" :to="{ name: 'historial', query: { vista: 'semana', fecha: dia } }">{{ t('nav.historial') }}</RouterLink>
      </div>
      <template v-if="registros.leida(lunes) && (tablero || errorTablero)">
        <Contador v-for="c in contadores" :key="c.id" :tipo="c.id" :unidad="c.unidad" :estado="c.estado"
          :progreso="c.progreso" :anadido="c.id === 'verdura' ? deComidas(dia) : 0" @ver-comida="verComida" :model-value="valor(dia, c.id)" @update:model-value="apuntar(dia, c.id, $event)" />
        <p v-if="!pendientes.length" class="completo secundario">{{ t('hoy.todo_apuntado') }}</p>
        <button v-else type="button" class="boton completo" @click="restoCero">{{ t('hoy.resto_cero') }}</button>
      </template>
      <p v-else-if="!errorLectura" class="secundario">{{ t('comun.cargando') }}</p>
      <AvisoError :clave="errorLectura" />
      <button v-if="errorLectura" type="button" class="boton completo" @click="leer">{{ t('comun.reintentar') }}</button>
    </section>

    <RouterLink class="enlace notas" :to="{ name: 'notas' }">{{ t('notas.titulo') }}</RouterLink>

    <DetalleComida ref="detalle" :pauta="datosTablero.pauta(lunes)" @guardar="guardarDetalle" />
    <DialogoConfirmar ref="dialogoDeshacer" :titulo="t('detalle.deshacer_titulo')" :texto="t('detalle.deshacer_texto')"
      :accion="t('comida.deshacer')" />
    <SelectorProteina ref="selector" @elegir="registrar(huecoElegido, $event)" />
  </div>
</template>

<style scoped>
.comidas { margin-top: 16px; }
li { padding: 8px 0; }
li h2 { font-size: 1rem; }
.linea { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 4px; }
.tarjeta { flex: 1 1 8rem; width: auto; min-width: 0; }
.nada {
  display: flex;
  align-items: center;
  min-height: 60px;
  padding: 8px 12px;
  border: 1px dashed var(--borde);
  border-radius: var(--radio-tarjeta);
}
.acciones { display: flex; gap: 8px; }
.acciones .boton { padding: 8px 10px; }
.detalle p { margin-top: 4px; overflow-wrap: anywhere; }
.detalle .boton { padding-left: 0; }
.titulo { display: flex; flex-wrap: wrap; align-items: center; gap: 0 12px; }
.cantidades { margin-top: 4px; }
.conflicto { display: flex; gap: 8px; margin-top: 4px; color: var(--superado); font-weight: 700; }
.conflicto svg { flex: none; }
/* Dos líneas, para que quepa junto a la tarjeta en el móvil */
.comer { max-width: 5.75rem; }
.hecho { display: flex; align-items: center; gap: 4px; color: var(--bien); font-weight: 700; }
.aviso { margin-top: 8px; padding: 12px; border-left: 4px solid var(--berenjena); background: var(--superficie); }

.contadores { margin-top: 24px; }
.cabecera-contadores {
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid var(--linea);
}
.cabecera-contadores a { display: flex; align-items: center; min-height: var(--tactil); }
.completo { margin-top: 16px; }
.notas { display: inline-flex; align-items: center; min-height: var(--tactil); margin-top: 16px; }

@media (min-width: 900px) {
  .hoy { display: grid; grid-template-columns: minmax(0, 5fr) minmax(0, 6fr); gap: 64px; align-items: start; }
  .contadores { grid-row: span 2; margin-top: 16px; }
  .hoy { row-gap: 0; grid-template-rows: auto 1fr; }
}
</style>
