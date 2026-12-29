import { useI18n } from 'vue-i18n';

// La frase que resume cómo va un objetivo, a partir de evaluarPeriodo.
export function fraseProgreso(t, o, r) {
  if (!o) return t('objetivo.ninguno');
  // Una semana de un objetivo diario: los días cumplidos
  if (r.cumplidos !== undefined) {
    const partes = [t('objetivo.dias_cumplidos', { n: r.cumplidos, v: r.dias })];
    if (r.faltan) partes.push(t('objetivo.faltan_dias', { n: r.faltan }, r.faltan));
    if (r.incompleto) partes.push(t('objetivo.incompleto'));
    return partes.join('. ');
  }
  const datos = { n: r.total, v: o.valor };
  // Un día pasado sin apuntar no es un cero
  if (o.periodo === 'dia' && r.incompleto) return `${t('comida.sin_apuntar')}. ${t('objetivo.incompleto')}`;
  const sinNada = o.sentido === 'max' && o.valor === 0 && r.total === 0;
  if (o.periodo === 'dia') return sinNada ? t('objetivo.cero') : t(`objetivo.dia.${r.estado}`, datos);

  const partes = [];
  if (sinNada) partes.push(t('objetivo.cero'));
  else if (r.estado === 'dentro') {
    const quedan = o.valor - r.total;
    partes.push(
      r.terminado
        ? t('objetivo.semana.dentro_terminado', datos)
        : t('objetivo.semana.dentro', { n: quedan }, quedan)
    );
  } else {
    // Los máximos en días comparten texto con los máximos por suma
    const grupo = o.metrica === 'dias' && o.sentido === 'min' ? 'dias' : 'semana';
    partes.push(t(`objetivo.${grupo}.${r.estado}`, datos));
  }
  if (r.faltan) partes.push(t('objetivo.faltan_dias', { n: r.faltan }, r.faltan));
  if (r.incompleto) partes.push(t('objetivo.incompleto'));
  return partes.join('. ');
}

export function useProgreso() {
  const { t } = useI18n();
  return (o, r) => fraseProgreso(t, o, r);
}
