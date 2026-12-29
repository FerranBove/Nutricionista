import { createRouter, createWebHistory } from 'vue-router';
import VistaHoy from './vistas/paciente/VistaHoy.vue';
import VistaSemana from './vistas/paciente/VistaSemana.vue';
import VistaProximamente from './vistas/paciente/VistaProximamente.vue';

export const rutas = createRouter({
  history: createWebHistory(),
  scrollBehavior: (a, de, guardada) => guardada ?? { top: 0 },
  routes: [
    { path: '/', redirect: '/hoy' },
    { path: '/hoy', name: 'hoy', component: VistaHoy },
    { path: '/semana', name: 'semana', component: VistaSemana },
    { path: '/menu', name: 'menu', component: VistaProximamente, props: { seccion: 'menu' } },
    { path: '/evolucion', name: 'evolucion', component: VistaProximamente, props: { seccion: 'evolucion' } },
    { path: '/:resto(.*)*', redirect: '/hoy' }
  ]
});
