<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import AvisoError from '../../componentes/AvisoError.vue';
import DialogoConfirmar from '../../componentes/DialogoConfirmar.vue';
import Icono from '../../componentes/Icono.vue';
import SelectorProteina from '../../componentes/SelectorProteina.vue';
import TarjetaProteina from '../../componentes/TarjetaProteina.vue';
import { anunciar } from '../../composables/useAnuncio.js';
import { useComidas } from '../../composables/useComidas.js';
import { useFormato } from '../../composables/useFormato.js';
import { hoy } from '../../composables/useHoy.js';
import { useTablero } from '../../composables/useTablero.js';
import { aDate, diasDeSemana, lunesDe } from '../../dominio/fechas.js';
import { PROTEINAS } from '../../dominio/pauta.js';
import { MOMENTOS, buscarHueco, resumen, sugerenciaDe } from '../../dominio/tablero.js';

const { t } = useI18n();
const { nombreProteina, nombreHueco, diaCorto, diaLargo, delDia, alDia, mayuscula } = useFormato();
const datos = useTablero();
const { errorLectura } = datos;
const dialogoDeshacer = ref(null);
const { aviso, comer, deshacer } = useComidas(dialogoDeshacer);

const lunes = computed(() => lunesDe(hoy.value));
const leer = () => datos.leerSemana(lunes.value);
watch(lunes, () => { seleccion.value = null; aviso.value = ''; leer(); });
leer();
const alVolver = () => { if (document.visibilityState === 'visible') leer(); };
document.addEventListener('visibilitychange', alVolver);
onBeforeUnmount(() => document.removeEventListener('visibilitychange', alVolver));

const tablero = computed(() => datos.tablero(lunes.value));
const dias = computed(() =>
  diasDeSemana(lunes.value).map((fecha) => ({
    fecha,
    huecos: (tablero.value?.huecos ?? []).filter((h) => h.fecha === fecha)
  }))
);
const filas = computed(() => (tablero.value ? PROTEINAS.map((id) => ({ id, ...resumen(tablero.value, id) })) : []));
const bandeja = computed(() => filas.value.filter((f) => f.porColocar > 0));

// Selección: { clave } de un hueco o { proteina } de la bandeja
const seleccion = ref(null);
const huecoSel = computed(() =>
  tablero.value && seleccion.value?.clave ? buscarHueco(tablero.value, seleccion.value.clave) : null
);
const enMano = computed(() => {
  if (seleccion.value?.proteina) return seleccion.value.proteina;
  return huecoSel.value?.comida ? null : (huecoSel.value?.prevista ?? null);
});
const esLibre = (h) => !h.comida && !h.prevista;
const esDestino = (h) => Boolean(enMano.value) && !h.comida && h.clave !== seleccion.value.clave;

const ayuda = computed(() => {
  const h = huecoSel.value;
  if (!seleccion.value) return bandeja.value.length || !datos.hayPlan(lunes.value) ? '' : t('semana.todo_colocado');
  if (!h) return t('semana.ayuda_bandeja', { proteina: nombreProteina(enMano.value) });
  if (h.comida) return t('semana.ayuda_comida', { hueco: nombreHueco(h) });
  if (h.prevista) return t('semana.ayuda_mover', { proteina: nombreProteina(h.prevista) });
  const pregunta = t('semana.ayuda_libre', { hueco: nombreHueco(h) });
  return bandeja.value.length ? pregunta : `${pregunta} ${t('semana.ayuda_libre_nada')}`;
});
const verBandeja = computed(
  () => !seleccion.value || seleccion.value.proteina || (huecoSel.value && esLibre(huecoSel.value))
);

const raiz = ref(null);
const botonHueco = (clave) => raiz.value.querySelector(`[data-hueco="${clave}"]`);
const botonBandeja = (p) => raiz.value.querySelector(`[data-bandeja="${p}"]`);

function seleccionar(nueva) {
  seleccion.value = nueva;
  if (nueva) anunciar(ayuda.value);
}
function cancelar() {
  if (!seleccion.value) return;
  const { clave, proteina } = seleccion.value;
  seleccion.value = null;
  anunciar(t('semana.cancelado'));
  nextTick(() => (clave ? botonHueco(clave) : botonBandeja(proteina))?.focus());
}

// La tarjeta se desplaza desde donde estaba hasta su sitio
async function deslizar(viajes) {
  const salidas = viajes.map(([desde]) => desde?.getBoundingClientRect());
  await nextTick();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  viajes.forEach(([, clave], i) => {
    const tarjeta = botonHueco(clave)?.querySelector('.tarjeta');
    if (!tarjeta || !salidas[i]) return;
    const llegada = tarjeta.getBoundingClientRect();
    const x = salidas[i].left - llegada.left;
    const y = salidas[i].top - llegada.top;
    const sombra = '0 8px 20px rgb(42 27 51 / 0.35)';
    tarjeta.animate(
      [
        { transform: `translate(${x}px, ${y}px)`, boxShadow: sombra, zIndex: 3 },
        { transform: 'none', boxShadow: sombra, zIndex: 3 }
      ],
      { duration: 180, easing: 'ease-out' }
    );
  });
}

function llevar(destino) {
  const { clave, proteina } = seleccion.value;
  const llevada = enMano.value;
  const otra = destino.prevista;
  aviso.value = '';
  let movimiento;
  if (clave) {
    const viajes = [[botonHueco(clave), destino.clave]];
    if (otra) viajes.push([botonHueco(destino.clave), clave]);
    movimiento = deslizar(viajes);
    datos.mover(clave, destino.clave);
  } else {
    movimiento = deslizar([[botonBandeja(proteina), destino.clave]]);
    datos.colocar(proteina, destino.clave);
  }
  seleccion.value = null;
  const nombres = { proteina: nombreProteina(llevada), hueco: nombreHueco(destino), otra: nombreProteina(otra) };
  let texto = t(clave && otra ? 'semana.intercambiada' : 'semana.colocada', nombres);
  if (!clave && otra) texto += ` ${t('semana.devuelta', { proteina: nombreProteina(otra) })}`;
  anunciar(texto);
  movimiento.then(() => botonHueco(destino.clave)?.focus({ preventScroll: true }));
}

function tocarHueco(h) {
  if (seleccion.value?.clave === h.clave) return cancelar();
  if (esDestino(h)) return llevar(h);
  // Con un hueco libre elegido, tocar una tarjeta la trae a ese hueco
  if (huecoSel.value && esLibre(huecoSel.value) && h.prevista && !h.comida) {
    const destino = huecoSel.value;
    seleccion.value = { clave: h.clave };
    return llevar(destino);
  }
  seleccionar({ clave: h.clave });
}

function tocarBandeja(proteina) {
  if (seleccion.value?.proteina === proteina) return cancelar();
  const destino = huecoSel.value;
  if (destino && esLibre(destino)) {
    seleccion.value = { proteina };
    return llevar(destino);
  }
  seleccionar({ proteina });
}

// Acciones sobre el hueco elegido: al acabar, el foco vuelve a él
function sobreHueco(accion) {
  const h = huecoSel.value;
  seleccion.value = null;
  accion(h);
  nextTick(() => botonHueco(h.clave)?.focus());
}
const comerPrevista = () => sobreHueco((h) => comer(h, h.prevista));
async function deshacerComida() {
  const h = huecoSel.value;
  if (!(await deshacer(h))) return;
  seleccion.value = null;
  nextTick(() => botonHueco(h.clave)?.focus());
}
const dejarPendiente = () =>
  sobreHueco((h) => {
    aviso.value = '';
    datos.retirar(h.clave);
    anunciar(t('semana.devuelta', { proteina: nombreProteina(h.prevista) }));
  });

const selector = ref(null);
let huecoElegido = null;
function abrirSelector() {
  huecoElegido = huecoSel.value;
  selector.value.abrir(nombreHueco(huecoElegido));
}
function comerElegida(proteina) {
  seleccion.value = null;
  comer(huecoElegido, proteina);
  nextTick(() => botonHueco(huecoElegido.clave)?.focus());
}

function etiquetaHueco(h) {
  const partes = [];
  if (h.comida) partes.push(nombreProteina(h.comida.proteina), t('comida.comido'));
  else {
    const sugerida = sugerenciaDe(tablero.value, h);
    partes.push(h.prevista ? nombreProteina(h.prevista) : t('semana.libre'));
    if (sugerida) partes.push(t('semana.sugerida', { proteina: nombreProteina(sugerida) }));
    if (h.fecha < hoy.value) partes.push(t('comida.sin_apuntar'));
  }
  if (seleccion.value?.clave === h.clave) partes.push(t('semana.seleccionada'));
  if (esDestino(h)) partes.push(t('semana.destino'));
  return `${nombreHueco(h)}: ${partes.join(', ')}`;
}
</script>

<template>
  <div ref="raiz" @keydown.esc="cancelar">
    <h1>{{ t('semana.titulo') }}</h1>
    <p class="secundario">
      {{ t('semana.rango', { desde: mayuscula(delDia(dias[0].fecha)), hasta: alDia(dias[6].fecha) }) }}
    </p>
    <RouterLink class="enlace historial" :to="{ name: 'historial' }">{{ t('nav.historial') }}</RouterLink>
    <AvisoError :clave="errorLectura" />
    <button v-if="errorLectura" type="button" class="boton" @click="leer">{{ t('comun.reintentar') }}</button>
    <p v-else-if="!tablero" class="secundario">{{ t('comun.cargando') }}</p>
    <p v-else-if="!datos.hayPlan(lunes)" class="aviso">{{ t('menu.sin_pauta') }}</p>
    <p v-if="aviso" class="aviso">{{ aviso }}</p>

    <template v-if="tablero">
    <section class="tablero" :aria-label="t('semana.tablero')">
      <div class="momentos" aria-hidden="true">
        <span v-for="m in MOMENTOS" :key="m">{{ t(`momento.${m}`) }}</span>
      </div>
      <ol>
        <li v-for="d in dias" :key="d.fecha" :class="{ actual: d.fecha === hoy }"
          :aria-current="d.fecha === hoy ? 'date' : undefined">
          <h2>
            <span aria-hidden="true">{{ diaCorto(d.fecha) }}</span>
            <span class="solo-lector">{{ diaLargo(d.fecha) }}</span>
            <strong>{{ aDate(d.fecha).getDate() }}</strong>
          </h2>
          <button v-for="h in d.huecos" :key="h.clave" type="button" class="hueco" :data-hueco="h.clave"
            :class="{ destino: esDestino(h), elegido: seleccion?.clave === h.clave }"
            :aria-pressed="seleccion?.clave === h.clave" :aria-label="etiquetaHueco(h)" @click="tocarHueco(h)">
            <TarjetaProteina v-if="h.comida || h.prevista" :proteina="h.comida ? h.comida.proteina : h.prevista"
              :comida="Boolean(h.comida)" :seleccionada="seleccion?.clave === h.clave">
              <span v-if="!h.comida && h.fecha < hoy" class="nota">{{ t('comida.sin_apuntar') }}</span>
            </TarjetaProteina>
            <span v-else class="libre">
              <Icono nombre="mas" />
              <span>{{ sugerenciaDe(tablero, h)
                ? t('semana.sugerida', { proteina: nombreProteina(sugerenciaDe(tablero, h)) })
                : t('semana.libre') }}</span>
            </span>
          </button>
        </li>
      </ol>
    </section>

    <section v-if="datos.hayPlan(lunes) || seleccion" class="bandeja" aria-labelledby="titulo-bandeja">
      <h2 id="titulo-bandeja" :class="{ 'solo-lector': seleccion }">{{ t('semana.por_colocar') }}</h2>
      <p v-if="ayuda">{{ ayuda }}</p>
      <ul v-if="verBandeja && bandeja.length" class="tarjetas">
        <li v-for="f in bandeja" :key="f.id">
          <button type="button" :data-bandeja="f.id" :aria-pressed="seleccion?.proteina === f.id"
            :aria-label="`${nombreProteina(f.id)}, ${t('semana.tarjetas', { n: f.porColocar }, f.porColocar)}`"
            @click="tocarBandeja(f.id)">
            <TarjetaProteina :proteina="f.id" :seleccionada="seleccion?.proteina === f.id">
              <span v-if="f.porColocar > 1" class="nota">× {{ f.porColocar }}</span>
            </TarjetaProteina>
          </button>
        </li>
      </ul>
      <div v-if="seleccion" class="acciones">
        <template v-if="huecoSel?.comida">
          <button type="button" class="boton" @click="deshacerComida">{{ t('comida.deshacer') }}</button>
          <button type="button" class="boton" @click="abrirSelector">{{ t('comida.corregir') }}</button>
        </template>
        <template v-else-if="huecoSel">
          <template v-if="huecoSel.fecha <= hoy">
            <button v-if="huecoSel.prevista" type="button" class="boton boton-principal" @click="comerPrevista">
              {{ t('comida.lo_he_comido') }}
            </button>
            <button type="button" class="boton" @click="abrirSelector">
              {{ t(huecoSel.prevista ? 'comida.otra_cosa' : 'semana.registrar') }}
            </button>
          </template>
          <button v-if="huecoSel.prevista" type="button" class="boton" @click="dejarPendiente">
            {{ t('semana.quitar') }}
          </button>
        </template>
        <button type="button" class="boton boton-texto" @click="cancelar">{{ t('semana.cancelar') }}</button>
      </div>
    </section>

    <section v-if="datos.hayPlan(lunes)" class="resumen" aria-labelledby="titulo-resumen">
      <h2 id="titulo-resumen">{{ t('semana.resumen') }}</h2>
      <div class="tabla" tabindex="0" role="region" aria-labelledby="titulo-resumen">
        <table>
          <thead>
            <tr>
              <th scope="col">{{ t('semana.proteina') }}</th>
              <th scope="col">{{ t('semana.comidas') }}</th>
              <th scope="col">{{ t('semana.previstas') }}</th>
              <th scope="col">{{ t('semana.pendientes') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="f in filas" :key="f.id">
              <th scope="row">
                <span class="nombre">
                  <span class="muestra" :style="{ background: `var(--p-${f.id})` }" />
                  <span>{{ nombreProteina(f.id) }}</span>
                </span>
              </th>
              <td>
                {{ t('semana.de', { n: f.comidas, v: f.pauta }) }}
                <span v-if="f.exceso" class="exceso">{{ t('semana.exceso', { n: f.exceso }) }}</span>
              </td>
              <td>{{ f.colocadas }}</td>
              <td>{{ f.porColocar }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
    </template>

    <DialogoConfirmar ref="dialogoDeshacer" :titulo="t('detalle.deshacer_titulo')" :texto="t('detalle.deshacer_texto')"
      :accion="t('comida.deshacer')" />
    <SelectorProteina ref="selector" @elegir="comerElegida" />
  </div>
</template>

<style scoped>
.historial { display: inline-flex; align-items: center; min-height: var(--tactil); }
.aviso { margin-top: 12px; padding: 12px; border-left: 4px solid var(--berenjena); background: var(--superficie); }

/* Móvil: una fila por día */
.tablero { --dia: min(2.25rem, 48px); margin-top: 12px; }
.momentos, .tablero li {
  display: grid;
  grid-template-columns: var(--dia) repeat(2, minmax(0, 1fr));
  gap: 8px;
}
.momentos span { font-size: 0.875rem; font-weight: 700; }
.momentos span:first-child { grid-column: 2; }
.tablero li { padding: 4px 0; }
.tablero li h2 {
  align-self: center;
  padding: 4px 0;
  border-radius: var(--radio-control);
  font-size: 0.875rem;
  font-weight: 400;
  line-height: 1.25;
  text-align: center;
}
.tablero li h2 strong { display: block; font-size: 1rem; }
.tablero .actual h2 { background: var(--berenjena); color: var(--superficie); }

.hueco, .tarjetas button {
  display: flex;
  width: 100%;
  min-width: 0;
  padding: 0;
  border: 0;
  border-radius: var(--radio-tarjeta);
  background: none;
}
.hueco { container-type: inline-size; scroll-margin: 5rem 0 16rem; }
/* Con el texto ampliado, el dibujo pasa encima para no partir los nombres */
@container (max-width: 7em) {
  .hueco :deep(.tarjeta), .libre { flex-direction: column; align-items: flex-start; }
  .hueco :deep(.nombre) { max-width: 100%; font-size: min(0.875rem, 17cqi); }
  .hueco :deep(.hecho) { left: auto; right: 6px; top: 6px; bottom: auto; }
}
.elegido { z-index: 2; }
.libre {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-height: 60px;
  padding: 8px;
  border: 2px dashed var(--borde);
  border-radius: var(--radio-tarjeta);
  color: var(--tinta-suave);
  font-size: 0.875rem;
  line-height: 1.2;
  text-align: left;
}
.libre svg { flex: none; }
.libre span { min-width: 0; overflow-wrap: break-word; }
.elegido .libre { border: 3px solid var(--berenjena); color: var(--berenjena); }
.destino :deep(.tarjeta) { outline: 2px dashed var(--berenjena); outline-offset: 1px; }
.destino .libre { border-color: var(--berenjena); background: var(--superficie); color: var(--berenjena); }
.hueco:focus-visible { outline-offset: 4px; }
.nota { display: block; font-weight: 400; }

/* Se queda encima de la barra inferior hasta llegar a su sitio */
.bandeja {
  position: sticky;
  z-index: 4;
  bottom: calc(var(--alto-nav) + env(safe-area-inset-bottom));
  max-height: 45dvh;
  margin: 12px calc(var(--margen) * -1) 0;
  padding: 8px var(--margen) 12px;
  overflow-y: auto;
  border-top: 2px solid var(--berenjena);
  background: var(--superficie);
}
.bandeja h2 { font-size: 1rem; }
.bandeja p { line-height: 1.35; }
/* El margen interior deja sitio al borde de la tarjeta elegida */
.tarjetas { display: flex; gap: 12px; margin: 0 -6px; padding: 6px; overflow-x: auto; }
.tarjetas li { flex: 0 0 9.5rem; }
.acciones { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 8px; }
.acciones .boton { padding: 8px 12px; }
.acciones .boton-texto:only-child { padding-left: 0; }

.resumen { margin-top: 32px; }
.tabla { overflow-x: auto; }
.tabla:focus-visible { outline-offset: -3px; }
table { width: 100%; margin-top: 8px; border-collapse: collapse; }
th, td { padding: 10px 0 10px 8px; border-bottom: 1px solid var(--linea); text-align: right; vertical-align: top; }
thead th { font-size: 0.875rem; font-weight: 400; line-height: 1.2; color: var(--tinta-suave); vertical-align: bottom; }
th:first-child { padding-left: 0; text-align: left; }
tbody th { font-weight: 700; line-height: 1.3; }
td { font-variant-numeric: tabular-nums; }
.nombre { display: flex; gap: 8px; }
/* Centrado con la primera línea del nombre */
.muestra { flex: none; width: 12px; height: 12px; margin-top: calc((1.3em - 12px) / 2); border-radius: 3px; }
.exceso { display: block; font-size: 0.875rem; color: var(--superado); }

/* Ordenador: siete columnas, como el tablero físico */
@media (min-width: 900px) {
  .tablero { display: grid; grid-template-columns: 4rem minmax(0, 1fr); gap: 12px; margin-top: 24px; }
  .momentos, .tablero li { display: grid; grid-template: subgrid / minmax(0, 1fr); grid-row: 1 / span 3; gap: 12px; padding: 0; }
  .tablero { grid-template-rows: auto minmax(104px, auto) minmax(104px, auto); }
  .momentos span { align-self: center; font-size: 1rem; }
  .momentos span:first-child { grid-area: 2 / 1; }
  .momentos span:last-child { grid-area: 3 / 1; }
  .tablero ol { display: grid; grid-template: subgrid / repeat(7, minmax(0, 1fr)); grid-row: 1 / span 3; gap: 12px; }
  .tablero li h2 { padding: 4px 8px; font-size: 1rem; text-align: left; }
  .tablero li h2 strong { display: inline; margin-left: 6px; }
  .hueco :deep(.tarjeta) { flex-direction: column; align-items: flex-start; }
  .libre { flex-direction: column; align-items: flex-start; }
  .hueco :deep(.hecho) { left: auto; right: 8px; top: 8px; bottom: auto; }

  .bandeja { position: static; max-height: none; min-height: 9.5rem; margin: 24px 0 0; padding: 16px; }
  .bandeja h2 { font-size: 1.25rem; }
  .tarjetas { flex-wrap: wrap; }
  .resumen { max-width: 44rem; }
}
</style>
