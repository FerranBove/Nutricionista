<script setup>
import { computed, nextTick, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { useEnvio } from '../composables/useEnvio.js';
import { useFormato } from '../composables/useFormato.js';
import { hoy } from '../composables/useHoy.js';
import { useProgreso } from '../composables/useProgreso.js';
import { cargarAlimentos, useDetalle } from '../composables/useDetalle.js';
import { leerObjetivos } from '../datos/objetivos.js';
import { leerRegistros } from '../datos/registros.js';
import { leerComidas } from '../datos/tablero.js';
import { aDate, diasDeSemana, lunesDe, sumarDias } from '../dominio/fechas.js';
import {
  PRIMER_DIA, cumplimiento, fechaValida, hayAnterior, haySiguiente, mover, rango, semanasDelMes
} from '../dominio/historial.js';
import { TIPOS, evaluarPeriodo, evaluarSemana, sinDato, vigentes } from '../dominio/objetivos.js';
import { MOMENTOS, totalVerdura } from '../dominio/tablero.js';
import AvisoError from './AvisoError.vue';
import Icono from './Icono.vue';
import IconoProteina from './IconoProteina.vue';
import TarjetaProteina from './TarjetaProteina.vue';

const { pacienteId, antes } = defineProps({
  pacienteId: { type: String, required: true },
  // Algo que deba terminar antes de leer: el paciente puede tener cosas sin guardar
  antes: { type: Function, default: null }
});
const { t } = useI18n();
const { fechaLarga, delDia, alDia, mayuscula, fechaCorta, mesLargo, diaCorto, diaLargo, nombreProteina } = useFormato();
const { describir } = useDetalle();
cargarAlimentos().catch((e) => console.error(e)); // solo para los nombres del detalle
const progreso = useProgreso();
const ruta = useRoute();
const router = useRouter();

const VISTAS = ['dia', 'semana', 'mes'];
const vista = computed(() => (VISTAS.includes(ruta.query.vista) ? ruta.query.vista : 'semana'));
const fecha = computed(() => fechaValida(ruta.query.fecha, hoy.value));
const lunes = computed(() => lunesDe(fecha.value));
const dias = computed(() => diasDeSemana(lunes.value));
const semanas = computed(() => semanasDelMes(fecha.value));

// Hoy no se escribe en la dirección: si pasa la medianoche, sigue siendo hoy
const ir = (v, f) => router.push({ query: { ...ruta.query, vista: v, fecha: f === hoy.value ? undefined : f } });
// Al entrar desde una tabla, el botón desaparece: el foco pasa al título
const cabecera = ref(null);
async function entrar(v, f) {
  await ir(v, f);
  await nextTick();
  cabecera.value.focus();
}
const siguiente = computed(() => haySiguiente(vista.value, fecha.value, hoy.value));
const anterior = computed(() => hayAnterior(vista.value, fecha.value));
function saltar(pasos) {
  if (pasos < 0 ? anterior.value : siguiente.value) ir(vista.value, mover(vista.value, fecha.value, pasos, hoy.value));
}
const deOtroAno = (f) => f.slice(0, 4) !== hoy.value.slice(0, 4);
const titulo = computed(() => {
  if (vista.value === 'dia') return fechaLarga(fecha.value, deOtroAno(fecha.value));
  if (vista.value === 'mes') return mesLargo(fecha.value);
  const domingo = sumarDias(lunes.value, 6);
  const cruza = lunes.value.slice(0, 4) !== domingo.slice(0, 4);
  return t('semana.rango', {
    desde: mayuscula(delDia(lunes.value)), hasta: alDia(domingo, cruza || deOtroAno(domingo))
  });
});

const lectura = useEnvio();
const datos = ref(null); // { desde, hasta, registros, versiones, comidas }
let peticion = 0;
async function leer() {
  const [desde, hasta] = rango(vista.value, fecha.value);
  const esta = ++peticion;
  lectura.error.value = '';
  try {
    await antes?.();
    const [registros, versiones, comidas] = await Promise.all([
      leerRegistros(pacienteId, desde, hasta), leerObjetivos(pacienteId), leerComidas(pacienteId, desde, hasta)
    ]);
    // Si se ha cambiado de fecha mientras tanto, esta respuesta ya no sirve
    if (esta === peticion) datos.value = { desde, hasta, registros, versiones, comidas };
  } catch (e) {
    if (esta === peticion) await lectura.enviar(() => { throw e; });
  }
}
watch(() => rango(vista.value, fecha.value).join(), leer, { immediate: true });
defineExpose({ leer });
const listo = computed(() => {
  const [desde, hasta] = rango(vista.value, fecha.value);
  return datos.value && datos.value.desde <= desde && datos.value.hasta >= hasta;
});

const comidaDe = (dia, momento) => datos.value.comidas.find((c) => c.fecha === dia && c.momento === momento);
function valor(dia, tipo) {
  const manual = datos.value.registros[dia]?.[tipo] ?? null;
  if (tipo !== 'verdura') return manual;
  return totalVerdura(manual, MOMENTOS.reduce((s, m) => s + (comidaDe(dia, m)?.raciones_verdura ?? 0), 0));
}
const objetivosDe = (l) => vigentes(datos.value.versiones, l);

function enTexto(v, unidad) {
  if (sinDato(v)) return '–';
  if (unidad === 'si_no') return t(v ? 'contador.si' : 'contador.no');
  return String(v);
}
function enPalabras(v, unidad) {
  if (sinDato(v)) return t('contador.sin_apuntar');
  return unidad === 'minutos' ? `${v} ${t('contador.min')}` : enTexto(v, unidad);
}

const filasDia = computed(() =>
  TIPOS.map((x) => {
    const o = objetivosDe(lunes.value)[x.id];
    const r = o && evaluarPeriodo(o, fecha.value, hoy.value, (d) => valor(d, x.id));
    return { ...x, valor: valor(fecha.value, x.id), estado: r?.estado, texto: progreso(o, r) };
  })
);
const filasSemana = computed(() =>
  TIPOS.map((x) => {
    const o = objetivosDe(lunes.value)[x.id];
    const r = o && evaluarSemana(o, lunes.value, hoy.value, (d) => valor(d, x.id));
    return { ...x, estado: r?.estado, texto: progreso(o, r) };
  })
);
const filasMes = computed(() =>
  TIPOS.map((x) => ({
    ...x,
    semanas: semanas.value.map((l) => ({ lunes: l, ...cumplimiento(objetivosDe(l)[x.id], l, hoy.value, (d) => valor(d, x.id)) }))
  }))
);
const ICONOS = { cumplido: 'hecho', no_cumplido: 'aviso', incompleto: 'duda', en_curso: 'reloj' };
</script>

<template>
  <div class="historial">
    <div class="vistas" role="group" :aria-label="t('historial.vista')">
      <button v-for="v in VISTAS" :key="v" type="button" :aria-pressed="v === vista" @click="ir(v, fecha)">
        {{ t(`historial.${v}`) }}
      </button>
    </div>
    <div class="fecha">
      <h2 ref="cabecera" tabindex="-1" aria-live="polite">{{ titulo }}</h2>
      <button type="button" class="boton-icono" :aria-label="t('historial.anterior')" :aria-disabled="!anterior"
        @click="saltar(-1)"><Icono nombre="anterior" /></button>
      <button type="button" class="boton-icono" :aria-label="t('historial.siguiente')" :aria-disabled="!siguiente"
        @click="saltar(1)"><Icono nombre="siguiente" /></button>
    </div>

    <AvisoError :clave="lectura.error.value" />
    <button v-if="lectura.error.value" type="button" class="boton" @click="leer">{{ t('comun.reintentar') }}</button>
    <p v-else-if="!listo" class="secundario">{{ t('comun.cargando') }}</p>

    <template v-else-if="vista === 'dia'">
      <ul class="comidas">
        <li v-for="m in MOMENTOS" :key="m">
          <h3>{{ t(`momento.${m}`) }}</h3>
          <template v-if="comidaDe(fecha, m)">
            <TarjetaProteina :proteina="comidaDe(fecha, m).proteina_id" comida />
            <p v-for="(frase, i) in describir(comidaDe(fecha, m))" :key="i" class="secundario">{{ frase }}</p>
          </template>
          <p v-else class="secundario">{{ t('comida.sin_apuntar') }}</p>
        </li>
      </ul>
      <dl>
        <div v-for="f in filasDia" :key="f.id" class="linea">
          <dt>{{ t(`tipo.${f.id}`) }}<span class="secundario" :class="f.estado">{{ f.texto }}</span></dt>
          <dd :aria-label="enPalabras(f.valor, f.unidad)">
            {{ enTexto(f.valor, f.unidad) }}<template v-if="f.unidad === 'minutos' && f.valor !== null"> {{ t('contador.min') }}</template>
          </dd>
        </div>
      </dl>
      <slot name="dia" :fecha="fecha" />
    </template>

    <table v-else-if="vista === 'semana'">
      <caption class="solo-lector">{{ titulo }}</caption>
      <thead>
        <tr>
          <th scope="col"><span class="solo-lector">{{ t('historial.tipo') }}</span></th>
          <th v-for="d in dias" :key="d" scope="col">
            <button v-if="d <= hoy" type="button" :aria-label="fechaLarga(d)" @click="entrar('dia', d)">
              {{ diaCorto(d) }}<strong>{{ aDate(d).getDate() }}</strong>
            </button>
            <span v-else class="futuro"><span aria-hidden="true">{{ diaCorto(d) }}</span><span class="solo-lector">{{ diaLargo(d) }}</span><strong>{{ aDate(d).getDate() }}</strong></span>
          </th>
        </tr>
      </thead>
      <tbody v-for="f in filasSemana" :key="f.id">
        <tr>
          <th scope="rowgroup">{{ t(`tipo.${f.id}`) }}</th>
          <td v-for="d in dias" :key="d">
            <template v-if="d <= hoy">
              <span aria-hidden="true">{{ enTexto(valor(d, f.id), f.unidad) }}</span>
              <span class="solo-lector">{{ enPalabras(valor(d, f.id), f.unidad) }}</span>
            </template>
          </td>
        </tr>
        <tr class="resultado"><td colspan="8" :class="f.estado">{{ f.texto }}</td></tr>
      </tbody>
      <tbody>
        <tr v-for="m in MOMENTOS" :key="m" class="proteinas">
          <th scope="row">{{ t(`momento.${m}`) }}</th>
          <td v-for="d in dias" :key="d">
            <template v-if="comidaDe(d, m)">
              <IconoProteina v-if="comidaDe(d, m).proteina_id" :proteina="comidaDe(d, m).proteina_id" />
              <Icono v-else nombre="hecho" />
              <span class="solo-lector">{{ nombreProteina(comidaDe(d, m).proteina_id) }}</span>
            </template>
            <template v-else-if="d <= hoy">
              <span aria-hidden="true">–</span><span class="solo-lector">{{ t('comida.sin_apuntar') }}</span>
            </template>
          </td>
        </tr>
      </tbody>
    </table>

    <template v-else>
      <table class="mes">
        <caption class="secundario">{{ t('historial.mes_ayuda') }}</caption>
        <thead>
          <tr>
            <th scope="col"><span class="solo-lector">{{ t('historial.tipo') }}</span></th>
            <th v-for="l in semanas" :key="l" scope="col">
              <button v-if="l <= hoy && l >= PRIMER_DIA" type="button" :aria-label="t('historial.semana_del', { fecha: delDia(l) })"
                @click="entrar('semana', l)">{{ fechaCorta(l) }}</button>
              <span v-else class="futuro">{{ fechaCorta(l) }}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="f in filasMes" :key="f.id">
            <th scope="row">{{ t(`tipo.${f.id}`) }}</th>
            <td v-for="s in f.semanas" :key="s.lunes" :class="s.estado">
              <template v-if="ICONOS[s.estado]">
                <Icono :nombre="ICONOS[s.estado]" />
                <span class="cifra">{{ s.n }}/{{ s.v }}</span>
                <span class="solo-lector">, {{ t(`historial.${s.estado}`) }}</span>
              </template>
              <template v-else-if="s.estado !== 'futura'">
                <span aria-hidden="true">–</span><span class="solo-lector">{{ t(`historial.${s.estado}`) }}</span>
              </template>
            </td>
          </tr>
        </tbody>
      </table>
      <ul class="leyenda secundario">
        <li v-for="(icono, estado) in ICONOS" :key="estado" :class="estado"><Icono :nombre="icono" />{{ t(`historial.${estado}`) }}</li>
        <li>– {{ t('historial.sin_nada') }}</li>
      </ul>
    </template>
  </div>
</template>

<style scoped>
.historial { max-width: 46rem; }
.vistas { display: grid; grid-template-columns: repeat(3, 1fr); max-width: 24rem; border: 1px solid var(--berenjena); border-radius: var(--radio-control); overflow: hidden; }
.vistas button { min-height: var(--tactil); border: 0; background: var(--superficie); color: var(--berenjena); font-weight: 700; }
.vistas button[aria-pressed='true'] { background: var(--berenjena); color: var(--superficie); }
.vistas button:focus-visible { outline-offset: -5px; outline-color: currentColor; }
.fecha { display: flex; align-items: center; gap: 8px; margin: 12px 0; }
.fecha h2 { flex: 1; min-width: 0; }

.linea { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 12px 0; border-bottom: 1px solid var(--linea); }
dl, dd { margin: 0; }
dt { font-weight: 700; }
dt span { display: block; font-weight: 400; }
dd { flex: none; font-size: 1.25rem; font-weight: 700; font-variant-numeric: tabular-nums; }

table { width: 100%; border-collapse: collapse; table-layout: fixed; }
th, td { padding: 6px 0; text-align: center; font-variant-numeric: tabular-nums; }
th:first-child { width: 29%; padding-right: 4px; font-size: 0.875rem; line-height: 1.25; text-align: left; overflow-wrap: break-word; hyphens: auto; }
thead th { font-weight: 400; font-size: 0.875rem; }
thead button, .futuro { display: block; width: 100%; min-height: var(--tactil); padding: 0; border: 0; background: none; }
thead button { color: var(--berenjena); text-decoration: underline; text-underline-offset: 3px; }
thead strong { display: block; }
.futuro { padding-top: 4px; color: var(--tinta-suave); }
.resultado td { padding: 0 0 8px; border-bottom: 1px solid var(--linea); font-size: 0.875rem; line-height: 1.35; text-align: left; color: var(--tinta-suave); }

.comidas { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin-bottom: 12px; }
.comidas h3 { margin-bottom: 4px; font-size: 1rem; }
.comidas p { margin-top: 4px; overflow-wrap: anywhere; }
.proteinas td svg { width: 28px; height: 28px; margin: 0 auto; }

.mes tbody tr { border-bottom: 1px solid var(--linea); }
.mes caption { padding-bottom: 8px; text-align: left; }
.mes td svg { width: 1.25rem; height: 1.25rem; margin: 0 auto; }
.cifra { font-size: 0.875rem; }
.leyenda { display: flex; flex-wrap: wrap; gap: 4px 16px; margin-top: 12px; }
.leyenda li { display: flex; align-items: center; gap: 4px; }
.leyenda svg { width: 1.125rem; height: 1.125rem; }

/* El color acompaña siempre a un texto o a un icono */
.resultado .conseguido, dt .conseguido, .cumplido { color: var(--bien); }
.resultado .al_limite, dt .al_limite, .incompleto { color: var(--limite); }
.resultado .superado, dt .superado, .no_cumplido { color: var(--superado); }
.en_curso { color: var(--tinta-suave); }
</style>
