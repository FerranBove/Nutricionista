import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { leerDiccionarios } from '../datos/diccionarios.js';
import { useFormato } from './useFormato.js';

// Compartidos: casi no cambian
const alimentos = ref([]);
const categorias = ref([]);

export async function cargarAlimentos() {
  const d = await leerDiccionarios();
  alimentos.value = d.alimentos;
  categorias.value = d.categorias;
}

// El detalle de una comida en frases cortas
export function useDetalle() {
  const { t } = useI18n();
  const { nombreDe, conUnidad } = useFormato();
  const nombreAlimento = (id) => nombreDe(alimentos.value.find((a) => a.id === id) ?? { nombre_ca: id });

  function describir(d) {
    const frases = [];
    const junto = (...partes) => frases.push(partes.filter(Boolean).join(', '));
    if (d.alimento_proteina_id || d.cantidad_proteina) {
      junto(d.alimento_proteina_id && nombreAlimento(d.alimento_proteina_id),
        d.cantidad_proteina && conUnidad(d.cantidad_proteina, d.unidad_proteina));
    }
    if (d.alimento_hidrato_id || d.cantidad_hidrato) {
      junto(d.alimento_hidrato_id && nombreAlimento(d.alimento_hidrato_id),
        d.cantidad_hidrato && `${conUnidad(d.cantidad_hidrato, 'g')} ${t(`cantidad.${d.estado_hidrato}`)}`);
    }
    if (d.verdura_g !== null || d.raciones_verdura !== null) {
      junto(t('tipo.verdura'), d.verdura_g !== null && conUnidad(d.verdura_g, 'g'),
        d.raciones_verdura !== null && t('detalle.raciones_n', { n: d.raciones_verdura }, d.raciones_verdura));
    }
    if (d.nota) frases.push(d.nota);
    return frases;
  }
  return { alimentos, categorias, nombreAlimento, describir };
}
