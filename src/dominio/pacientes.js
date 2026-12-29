const normalizar = (texto) => texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

// Todas las palabras de la búsqueda deben aparecer, sin mirar tildes ni mayúsculas
export function contiene(texto, busqueda) {
  const donde = normalizar(texto);
  return normalizar(busqueda).split(/\s+/).every((palabra) => donde.includes(palabra));
}

// Un alimento con ese nombre en cualquiera de los dos idiomas
export const seLlama = (alimento, nombre) =>
  [alimento.nombre_ca, alimento.nombre_es].some((n) => n && normalizar(n.trim()) === normalizar(nombre.trim()));

export const nombreCompleto = (p) => `${p.nombre} ${p.apellidos ?? ''}`.trim();

export function filtrarPacientes(pacientes, busqueda, archivados) {
  return pacientes
    .filter((p) => p.archivado === archivados && contiene(nombreCompleto(p), busqueda))
    .sort((a, b) => nombreCompleto(a).localeCompare(nombreCompleto(b), 'ca'));
}

export function edad(nacimiento, hoy) {
  const [a, m, d] = nacimiento.split('-').map(Number);
  const [ah, mh, dh] = hoy.split('-').map(Number);
  return ah - a - (mh < m || (mh === m && dh < d) ? 1 : 0);
}

export function estadoInvitacion(invitaciones, ahora) {
  const pendiente = invitaciones.find((i) => !i.usada_at && !i.anulada_at);
  if (!pendiente) return { estado: 'ninguna' };
  return { estado: new Date(pendiente.caduca_at) > ahora ? 'pendiente' : 'caducada', invitacion: pendiente };
}

export const formularioVacio = () => ({
  nombre: '', apellidos: '', fecha_nacimiento: '', altura_cm: '', telefono: '', trabajo: '', deporte: '',
  dias_taper: [], otras_alergias: '', alergenos: [], alimentos_alergia: [], alimentos_no_gusta: [], notas_privadas: ''
});

// De la fila de Supabase, con sus tablas relacionadas, al formulario
export function aFormulario(fila) {
  const f = formularioVacio();
  for (const campo of ['nombre', 'apellidos', 'fecha_nacimiento', 'altura_cm', 'telefono', 'trabajo', 'deporte', 'otras_alergias']) {
    f[campo] = fila[campo] ?? '';
  }
  f.dias_taper = [...fila.dias_taper];
  f.alergenos = fila.paciente_alergenos.map((a) => a.alergeno_id);
  f.alimentos_alergia = fila.paciente_alimentos.filter((a) => a.motivo === 'alergia').map((a) => a.alimento_id);
  f.alimentos_no_gusta = fila.paciente_alimentos.filter((a) => a.motivo === 'no_gusta').map((a) => a.alimento_id);
  f.notas_privadas = fila.notas_privadas?.texto ?? '';
  return f;
}

// Del formulario a los parámetros de guardar_ficha: siempre todos
export function aParametros(id, f) {
  return {
    p_id: id,
    p_nombre: f.nombre,
    p_apellidos: f.apellidos,
    p_fecha_nacimiento: f.fecha_nacimiento || null,
    p_altura_cm: f.altura_cm === '' ? null : f.altura_cm,
    p_telefono: f.telefono,
    p_trabajo: f.trabajo,
    p_deporte: f.deporte,
    p_dias_taper: [...f.dias_taper].sort(),
    p_otras_alergias: f.otras_alergias,
    p_alergenos: f.alergenos,
    p_alimentos_alergia: f.alimentos_alergia,
    p_alimentos_no_gusta: f.alimentos_no_gusta,
    p_notas_privadas: f.notas_privadas
  };
}
