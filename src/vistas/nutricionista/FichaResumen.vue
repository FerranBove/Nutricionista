<script setup>
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import AvisoError from '../../componentes/AvisoError.vue';
import NotasConsulta from '../../componentes/NotasConsulta.vue';
import { useEnvio } from '../../composables/useEnvio.js';
import { useFormato } from '../../composables/useFormato.js';
import { hoy } from '../../composables/useHoy.js';
import { leerMediciones } from '../../datos/mediciones.js';
import { leerObjetivos } from '../../datos/objetivos.js';
import { leerRegistros } from '../../datos/registros.js';
import { leerComidas } from '../../datos/tablero.js';
import { sumarDias } from '../../dominio/fechas.js';
import { MEDIDAS, conDiferencias, cumplimientoDesde, medicionDeResumen, semanasDesde } from '../../dominio/mediciones.js';
import { TIPOS, vigentes } from '../../dominio/objetivos.js';
import { totalVerdura } from '../../dominio/tablero.js';

const { fila } = defineProps({ fila: { type: Object, required: true } });
defineEmits(['cambio']);
const { t } = useI18n();
const { fechaMedia, delDia, conUnidad, diferencia } = useFormato();
const SIN_MEDICION = 4; // semanas que se resumen si aún no hay mediciones
const MAXIMO = 26;

const datos = ref(null);
const { error, enviar } = useEnvio();
const leer = () =>
  enviar(async () => {
    const mediciones = await leerMediciones(fila.id);
    const ultima = medicionDeResumen(mediciones.map((m) => m.fecha), hoy.value);
    const semanas = ultima ? semanasDesde(ultima, hoy.value, MAXIMO) : semanasDesde('2020-01-06', hoy.value, SIN_MEDICION);
    let registros = {};
    let comidas = [];
    let versiones = [];
    if (semanas.length) {
      const rango = [semanas[0], sumarDias(semanas.at(-1), 6)];
      [registros, comidas, versiones] = await Promise.all([
        leerRegistros(fila.id, ...rango), leerComidas(fila.id, ...rango), leerObjetivos(fila.id)
      ]);
    }
    datos.value = { ultima, medicion: conDiferencias(mediciones)[0], semanas, registros, comidas, versiones };
  });
leer();

const raciones = computed(() => {
  const r = {};
  for (const c of datos.value.comidas) r[c.fecha] = (r[c.fecha] ?? 0) + (c.raciones_verdura ?? 0);
  return r;
});
function valor(dia, tipo) {
  const manual = datos.value.registros[dia]?.[tipo] ?? null;
  return tipo === 'verdura' ? totalVerdura(manual, raciones.value[dia] ?? 0) : manual;
}
const filas = computed(() =>
  TIPOS.map((x) => ({
    ...x,
    ...cumplimientoDesde(datos.value.semanas, hoy.value, (l) => vigentes(datos.value.versiones, l)[x.id], (d) => valor(d, x.id))
  })).filter((f) => f.total)
);
// Si hace mucho de la medición, solo se cuentan las últimas semanas, y hay que decirlo
const texto = computed(() => {
  const { ultima, semanas } = datos.value;
  if (!ultima) return 'resumen.sin_medicion';
  return semanas[0] > sumarDias(ultima, 6) ? 'resumen.recortado' : 'resumen.desde_medicion';
});
const medidas = computed(() => MEDIDAS.filter((m) => datos.value.medicion?.valores[m.id].valor != null));
</script>

<template>
  <NotasConsulta class="notas" :paciente-id="fila.id" />
  <AvisoError :clave="error" />
  <button v-if="error" type="button" class="boton" @click="leer">{{ t('comun.reintentar') }}</button>
  <p v-else-if="!datos" class="secundario">{{ t('comun.cargando') }}</p>
  <div v-if="datos" class="resumen">
    <section>
      <h2 id="titulo-cumplimiento">{{ t('resumen.cumplimiento') }}</h2>
      <p v-if="!datos.semanas.length" class="secundario">{{ t('resumen.sin_semanas', { fecha: delDia(datos.ultima, true) }) }}</p>
      <template v-else>
        <p class="secundario">
          {{ t(texto, {
            fecha: datos.ultima ? delDia(datos.ultima, true) : '', desde: delDia(datos.semanas[0], true), n: datos.semanas.length
          }, datos.semanas.length) }}
        </p>
        <p v-if="!filas.length">{{ t('resumen.sin_objetivos') }}</p>
        <table v-else aria-labelledby="titulo-cumplimiento">
          <thead>
            <tr>
              <th scope="col">{{ t('historial.tipo') }}</th>
              <th scope="col">{{ t('historial.cumplido') }}</th>
              <th scope="col">{{ t('historial.no_cumplido') }}</th>
              <th scope="col">{{ t('historial.incompleto') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="f in filas" :key="f.id">
              <th scope="row">{{ t(`tipo.${f.id}`) }}</th>
              <td>{{ t('semana.de', { n: f.cumplidas, v: f.total }) }}</td>
              <td>{{ f.falladas }}</td>
              <td>{{ f.incompletas }}</td>
            </tr>
          </tbody>
        </table>
      </template>
    </section>
    <section>
      <h2>{{ t('resumen.ultima') }}</h2>
      <p v-if="!medidas.length" class="secundario">{{ t('medidas.ninguna') }}</p>
      <template v-else>
        <p class="secundario">{{ fechaMedia(datos.medicion.fecha, true) }}</p>
        <dl>
          <div v-for="m in medidas" :key="m.id">
            <dt>{{ t(`medida.${m.id}`) }}</dt>
            <dd>
              <strong>{{ conUnidad(datos.medicion.valores[m.id].valor, m.unidad) }}</strong>
              <span v-if="datos.medicion.valores[m.id].anterior !== null" class="secundario">
                {{ t('resumen.respecto_anterior', { n: diferencia(datos.medicion.valores[m.id].anterior) }) }}
              </span>
            </dd>
          </div>
        </dl>
      </template>
    </section>
  </div>
</template>

<style scoped>
.notas { max-width: 46rem; margin-bottom: 32px; }
.resumen { display: grid; gap: 32px; max-width: 46rem; }
table { width: 100%; margin-top: 8px; border-collapse: collapse; font-variant-numeric: tabular-nums; }
th, td { padding: 10px 0 10px 8px; border-bottom: 1px solid var(--linea); text-align: right; vertical-align: baseline; }
th:first-child { padding-left: 0; text-align: left; }
thead th { font-size: 0.875rem; font-weight: 400; line-height: 1.2; color: var(--tinta-suave); vertical-align: bottom; }
dl, dd { margin: 0; }
dl div { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0 16px; padding: 10px 0; border-bottom: 1px solid var(--linea); }
dd { text-align: right; }
dd span { display: block; }
</style>
