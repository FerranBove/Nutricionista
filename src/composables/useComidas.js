import { ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { lunesDe } from '../dominio/fechas.js';
import { buscarHueco, tieneDetalle } from '../dominio/tablero.js';
import { anunciar } from './useAnuncio.js';
import { useFormato } from './useFormato.js';
import { useTablero } from './useTablero.js';

// Registrar, detallar y deshacer comidas, con el mismo aviso en Hoy y en Semana.
// `dialogo` es la referencia a un <DialogoConfirmar>, para no perder un detalle sin querer.
export function useComidas(dialogo) {
  const { t } = useI18n();
  const { nombreProteina, nombreHueco } = useFormato();
  const datos = useTablero();
  const aviso = ref('');
  // Si no se ha guardado, el tablero ha vuelto atrás y el aviso ya no es cierto
  watch(datos.errorGuardado, (error) => { if (error) aviso.value = ''; });

  function comer(hueco, proteina) {
    const retirada = datos.comer(hueco.clave, proteina);
    aviso.value = '';
    if (retirada) {
      const libre = buscarHueco(datos.tablero(lunesDe(hueco.fecha)), retirada.clave);
      aviso.value = t(retirada.sugerida ? 'comida.retirada_sugerida' : 'comida.retirada', {
        proteina: nombreProteina(retirada.proteina),
        hueco: nombreHueco(libre),
        sugerida: nombreProteina(retirada.sugerida)
      });
    }
    const hecho = t('comida.registrada', {
      momento: t(`momento.${hueco.momento}`),
      proteina: nombreProteina(proteina)
    });
    anunciar(`${hecho} ${aviso.value}`);
  }

  // Indica si se ha deshecho
  async function deshacer(hueco) {
    if (tieneDetalle(hueco.comida) && !(await dialogo.value.preguntar())) return false;
    datos.borrarComida(hueco.clave);
    aviso.value = '';
    anunciar(t('comida.deshecha'));
    return true;
  }

  function detallar(hueco, detalle) {
    anunciar(t(datos.detallar(hueco.clave, detalle) ? 'detalle.hecho' : 'error.tablero_cambiado'));
  }

  return { aviso, comer, deshacer, detallar };
}
