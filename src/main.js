import './style.css';
import { supabase } from './supabase.js';

function mostrar(id, texto, ok) {
  const el = document.getElementById(id);
  el.textContent = texto;
  el.className = ok ? 'ok' : 'error';
}

mostrar('estado-web', 'Correcto', true);

const { data, error } = await supabase
  .from('comprobacion')
  .select('mensaje')
  .eq('id', 1)
  .maybeSingle();

if (error || !data) {
  mostrar('estado-bbdd', 'Error', false);
  document.getElementById('detalle').textContent =
    error?.message ?? 'La tabla existe, pero no devuelve ninguna fila.';
} else {
  mostrar('estado-bbdd', 'Correcto', true);
  document.getElementById('detalle').textContent = data.mensaje;
}
