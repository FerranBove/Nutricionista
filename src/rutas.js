import { createRouter, createWebHistory } from 'vue-router';
import { invitacion, recoger } from './composables/useEnlace.js';
import { preparar, useSesion } from './composables/useSesion.js';
import { redirigir } from './dominio/acceso.js';
import { leerFragmento } from './dominio/enlaces.js';
import VistaPerfil from './vistas/VistaPerfil.vue';
import VistaContrasena from './vistas/acceso/VistaContrasena.vue';
import VistaEntrar from './vistas/acceso/VistaEntrar.vue';
import VistaInvitacion from './vistas/acceso/VistaInvitacion.vue';
import VistaRecuperar from './vistas/acceso/VistaRecuperar.vue';
import VistaRegistro from './vistas/acceso/VistaRegistro.vue';
import VistaSinInvitacion from './vistas/acceso/VistaSinInvitacion.vue';
import FormularioAlimento from './vistas/nutricionista/FormularioAlimento.vue';
import FormularioFicha from './vistas/nutricionista/FormularioFicha.vue';
import FormularioPlato from './vistas/nutricionista/FormularioPlato.vue';
import VistaAlimentos from './vistas/nutricionista/VistaAlimentos.vue';
import VistaPlatos from './vistas/nutricionista/VistaPlatos.vue';
import FichaAcceso from './vistas/nutricionista/FichaAcceso.vue';
import FichaMedidas from './vistas/nutricionista/FichaMedidas.vue';
import FichaMenus from './vistas/nutricionista/FichaMenus.vue';
import FichaObjetivos from './vistas/nutricionista/FichaObjetivos.vue';
import FichaPauta from './vistas/nutricionista/FichaPauta.vue';
import FichaRegistros from './vistas/nutricionista/FichaRegistros.vue';
import FichaResumen from './vistas/nutricionista/FichaResumen.vue';
import VistaPaciente from './vistas/nutricionista/VistaPaciente.vue';
import VistaPacientes from './vistas/nutricionista/VistaPacientes.vue';
import VistaEvolucion from './vistas/paciente/VistaEvolucion.vue';
import VistaHistorial from './vistas/paciente/VistaHistorial.vue';
import VistaHoy from './vistas/paciente/VistaHoy.vue';
import VistaMenu from './vistas/paciente/VistaMenu.vue';
import VistaMenusAnteriores from './vistas/paciente/VistaMenusAnteriores.vue';
import VistaNotas from './vistas/paciente/VistaNotas.vue';
import VistaSemana from './vistas/paciente/VistaSemana.vue';

// meta.para: quién puede verla (dominio/acceso.js). meta.titulo: clave de i18n.
const paciente = (titulo) => ({ para: 'paciente', titulo });
const nutricionista = { para: 'nutricionista', titulo: 'nav.pacientes' };

export const rutas = createRouter({
  history: createWebHistory(),
  scrollBehavior: (a, de, guardada) => guardada ?? { top: 0 },
  routes: [
    // Solo reparte: el guard lleva a cada persona a su pantalla
    { path: '/', name: 'inicio', component: { render: () => null } },

    { path: '/entrar', name: 'entrar', component: VistaEntrar, meta: { para: 'anonimo', titulo: 'acceso.entrar' } },
    { path: '/registro', name: 'registro', component: VistaRegistro, meta: { para: 'anonimo', titulo: 'acceso.registro' } },
    { path: '/recuperar', name: 'recuperar', component: VistaRecuperar, meta: { para: 'anonimo', titulo: 'acceso.recuperar' } },
    { path: '/contrasena', name: 'contrasena', component: VistaContrasena, meta: { para: 'todos', titulo: 'acceso.nueva' } },
    { path: '/invitacion', name: 'invitacion', component: VistaInvitacion, meta: { para: 'todos', titulo: 'invitacion.titulo' } },
    { path: '/sin-invitacion', name: 'sin_invitacion', component: VistaSinInvitacion, meta: { para: 'sin_ficha', titulo: 'sin_invitacion.titulo' } },
    { path: '/perfil', name: 'perfil', component: VistaPerfil, meta: { para: 'con_cuenta', titulo: 'nav.perfil' } },

    { path: '/hoy', name: 'hoy', component: VistaHoy, meta: paciente('nav.hoy') },
    { path: '/semana', name: 'semana', component: VistaSemana, meta: paciente('nav.semana') },
    { path: '/historial', name: 'historial', component: VistaHistorial, meta: paciente('nav.historial') },
    { path: '/menu', name: 'menu', component: VistaMenu, meta: paciente('nav.menu') },
    { path: '/menu/anteriores', name: 'menus_anteriores', component: VistaMenusAnteriores, meta: { ...paciente('menu.anteriores'), seccion: 'menu' } },
    { path: '/menu/anteriores/:id', name: 'menu_anterior', component: VistaMenusAnteriores, props: true, meta: { ...paciente('menu.anteriores'), seccion: 'menu' } },
    { path: '/notas', name: 'notas', component: VistaNotas, meta: paciente('notas.titulo') },
    { path: '/evolucion', name: 'evolucion', component: VistaEvolucion, meta: paciente('nav.evolucion') },

    {
      path: '/pacientes', name: 'pacientes', component: VistaPacientes, meta: nutricionista,
      children: [
        { path: 'nuevo', name: 'paciente_nuevo', component: FormularioFicha },
        {
          path: ':id', component: VistaPaciente, props: true,
          children: [
            { path: '', name: 'ficha', component: FormularioFicha },
            { path: 'resumen', name: 'ficha_resumen', component: FichaResumen },
            { path: 'objetivos', name: 'ficha_objetivos', component: FichaObjetivos },
            { path: 'pauta', name: 'ficha_pauta', component: FichaPauta },
            { path: 'menus', name: 'ficha_menus', component: FichaMenus },
            { path: 'medidas', name: 'ficha_medidas', component: FichaMedidas },
            { path: 'registros', name: 'ficha_registros', component: FichaRegistros },
            { path: 'acceso', name: 'ficha_acceso', component: FichaAcceso }
          ]
        }
      ]
    },
    {
      path: '/platos', name: 'platos', component: VistaPlatos, meta: { para: 'nutricionista', titulo: 'nav.platos' },
      children: [
        { path: 'nuevo', name: 'plato_nuevo', component: FormularioPlato },
        { path: ':id', name: 'plato', component: FormularioPlato, props: true }
      ]
    },
    {
      path: '/alimentos', name: 'alimentos', component: VistaAlimentos, meta: { para: 'nutricionista', titulo: 'nav.alimentos' },
      children: [
        { path: 'nuevo', name: 'alimento_nuevo', component: FormularioAlimento },
        { path: ':id', name: 'alimento', component: FormularioAlimento, props: true }
      ]
    },
    { path: '/:resto(.*)*', redirect: '/' }
  ]
});

rutas.beforeEach(async (a) => {
  const recogido = recoger(a.hash);
  const { estado, recuperando, errorCarga } = useSesion();
  await preparar();
  // Supabase ya ha leído lo suyo: tampoco debe quedar en la dirección
  if (recogido || leerFragmento(a.hash)) return { path: a.path, query: a.query, replace: true };
  // App.vue enseña el error y deja reintentar sin cambiar de dirección
  if (errorCarga.value) return true;

  const destino = redirigir(
    { name: a.name, para: a.meta.para },
    { estado: estado.value, recuperando: recuperando.value, invitacion: Boolean(invitacion.value) }
  );
  return destino ? { name: destino, replace: true } : true;
});
