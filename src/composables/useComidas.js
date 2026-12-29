import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { buscarHueco } from '../dominio/tablero.js';
import { lunesDe } from '../dominio/fechas.js';
import { anunciar } from './useAnuncio.js';
import { useFormato } from './useFormato.js';
import { useMuestra } from './useMuestra.js';

// Registrar y deshacer comidas, con el mismo aviso en Hoy y en Semana.
export function useComidas() {
  const { t } = useI18n();
  const { nombreProteina, nombreHueco } = useFormato();
  const muestra = useMuestra();
  const aviso = ref('');

  function comer(hueco, proteina) {
    const retirada = muestra.comer(hueco.clave, proteina);
    aviso.value = '';
    if (retirada) {
      const libre = buscarHueco(muestra.tablero(lunesDe(hueco.fecha)), retirada.clave);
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

  function deshacer(hueco) {
    muestra.borrarComida(hueco.clave);
    aviso.value = '';
    anunciar(t('comida.deshecha'));
  }

  return { aviso, comer, deshacer };
}
