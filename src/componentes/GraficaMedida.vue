<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useFormato } from '../composables/useFormato.js';
import { etiquetasEje } from '../dominio/mediciones.js';

// Una medida a lo largo del tiempo. Los mismos datos están en la tabla.
const { puntos, unidad, nombre } = defineProps({
  puntos: { type: Array, required: true }, // [{ fecha, valor }]
  unidad: { type: String, required: true },
  nombre: { type: String, required: true }
});
const { locale } = useI18n();
const { fechaMedia, fechaCorta, conUnidad } = useFormato();
const lienzo = ref(null);
const falla = ref(false);
let grafica = null;
let quitada = false;

const DIA = 864e5;
// Número de día sin horas de por medio: igual en cualquier zona horaria
function aDia(fecha) {
  const [a, m, d] = fecha.split('-').map(Number);
  return Date.UTC(a, m - 1, d) / DIA;
}
const variable = (nombreCss) => getComputedStyle(document.documentElement).getPropertyValue(nombreCss).trim();

function opciones() {
  const suave = variable('--tinta-suave');
  const linea = variable('--linea');
  const fuente = { family: getComputedStyle(document.body).fontFamily, size: 14 };
  const conFecha = new Map(puntos.map((p) => [aDia(p.fecha), p.fecha]));
  const unAno = puntos[0].fecha.slice(0, 4) === puntos.at(-1).fecha.slice(0, 4);
  return {
    responsive: true,
    maintainAspectRatio: false,
    animation: false,
    interaction: { mode: 'nearest', axis: 'x', intersect: false },
    scales: {
      x: {
        type: 'linear',
        min: aDia(puntos[0].fecha),
        max: aDia(puntos.at(-1).fecha),
        grid: { display: false },
        border: { color: linea },
        // Solo fechas en las que se midió: la primera, la última y las que quepan
        afterBuildTicks: (eje) => {
          const ancho = lienzo.value.parentElement.clientWidth - 70; // sin el eje vertical ni los márgenes
          eje.ticks = etiquetasEje([...conFecha.keys()], ancho, unAno ? 56 : 80).map((value) => ({ value }));
        },
        ticks: {
          color: suave, font: fuente, maxRotation: 0, autoSkip: false,
          callback: (v) => (conFecha.has(v) ? fechaCorta(conFecha.get(v), !unAno) : '')
        }
      },
      y: {
        grace: '20%',
        grid: { color: linea },
        border: { display: false },
        ticks: { color: suave, font: fuente, maxTicksLimit: 4, callback: (v) => new Intl.NumberFormat(`${locale.value}-ES`).format(v) }
      }
    },
    plugins: {
      legend: { display: false },
      tooltip: {
        displayColors: false,
        backgroundColor: variable('--tinta'),
        titleFont: fuente,
        bodyFont: { ...fuente, weight: 700 },
        callbacks: {
          title: ([p]) => fechaMedia(puntos[p.dataIndex].fecha, true),
          label: (p) => conUnidad(puntos[p.dataIndex].valor, unidad)
        }
      }
    }
  };
}
const datos = () => ({
  datasets: [{
    data: puntos.map((p) => ({ x: aDia(p.fecha), y: p.valor })),
    borderColor: variable('--berenjena'),
    backgroundColor: variable('--berenjena'),
    pointBorderColor: variable('--fondo'),
    borderWidth: 2,
    pointBorderWidth: 2,
    pointRadius: 5,
    pointHoverRadius: 7,
    pointHitRadius: 24,
    clip: false // los puntos de los extremos caen en el borde
  }]
});

onMounted(async () => {
  try {
    // Se descarga solo al entrar aquí
    const { Chart, LinearScale, LineController, LineElement, PointElement, Tooltip } = await import('chart.js');
    if (quitada) return;
    Chart.register(LinearScale, LineController, LineElement, PointElement, Tooltip);
    grafica = new Chart(lienzo.value, { type: 'line', data: datos(), options: opciones() });
  } catch (e) {
    console.error(e);
    falla.value = true;
  }
});
watch([() => puntos, locale], () => {
  if (!grafica) return;
  grafica.data = datos();
  grafica.options = opciones();
  grafica.update();
});
onBeforeUnmount(() => { quitada = true; grafica?.destroy(); });
</script>

<template>
  <!-- Sin la gráfica queda la tabla, que tiene los mismos datos -->
  <figure v-if="!falla">
    <figcaption>{{ nombre }} <span class="secundario">({{ unidad }})</span></figcaption>
    <div class="lienzo"><canvas ref="lienzo" role="img" :aria-label="nombre" /></div>
  </figure>
</template>

<style scoped>
figure { min-width: 0; margin: 0; }
figcaption { font-weight: 700; }
.lienzo { position: relative; height: 180px; margin-top: 4px; }
</style>
