# NutricionistaApp

PWA (web instalable) para móvil y ordenador: seguimiento entre un nutricionista y sus pacientes. Coste objetivo: 0 €, solo planes gratuitos.

## Leer antes de trabajar
- `PLAN.md`: qué hace la app, reglas de negocio, datos, seguridad y fases. Es la referencia.
- `DESIGN.md`: antes de tocar cualquier interfaz.
- `PROGRESO.md`: qué está hecho, qué se ha decidido y qué falta.
- `docs/diccionario.md`: alimentos, categorías y textos en catalán y castellano.

Si algo del código contradice estos documentos, o un documento contradice a otro, avisar en lugar de elegir en silencio. Si una decisión cambia, actualizar el documento en el mismo commit.

El usuario es programador, pero quiere que Claude escriba todo el código. Responder en español.

## Infraestructura

| Pieza | Servicio | Detalle |
|---|---|---|
| Código | GitHub | Repositorio `Nutricionista`, rama de producción `main` |
| Web | Cloudflare Workers (archivos estáticos) | Worker `nutricionista`, https://nutricionista.ferranboverexach.workers.dev |
| Base de datos, login y API | Supabase (PostgreSQL) | Proyecto `cvwhtlnurjtjdnoyebbu`, https://cvwhtlnurjtjdnoyebbu.supabase.co |

No hay servidor propio: el navegador habla directamente con Supabase. Por eso la seguridad de los datos depende de RLS, no del JavaScript.

### Qué pasa al hacer push a `main`
1. **Cloudflare** instala dependencias y ejecuta `npx wrangler deploy`, que lanza `npm run build` (definido en `wrangler.jsonc`) y publica `dist/`.
2. **Supabase**, mediante su integración con GitHub, aplica las migraciones nuevas de `supabase/migrations/`.

Los dos procesos son independientes y pueden acabar en cualquier orden. Los cambios de base de datos deben ser compatibles con la versión de la web ya publicada: primero añadir, y borrar o renombrar en un push posterior.

**Un push a `main` es publicar en producción.** No hay entorno de pruebas: el desarrollo local y las previews usan la misma base de datos que la web real.

## Stack
- Vue 3 (`<script setup>`), `vue-router` y `vue-i18n`, con Vite. JavaScript, sin TypeScript ni React.
- CSS propio con variables; sin Bootstrap ni Tailwind.
- `@supabase/supabase-js` para datos y login.
- `vite-plugin-pwa` para la instalación en el móvil y la caché.
- `vitest` y `@electric-sql/pglite` (PostgreSQL en memoria) para tests, sin Docker.
- Node 22.12 o superior.

## Estructura
- `src/`: ver el árbol en `PLAN.md`, apartado 6
- `src/dominio/`: reglas de negocio puras, sin Vue ni Supabase, siempre con tests
- `src/datos/`: único lugar con consultas a Supabase
- `src/supabase.js`: cliente único
- `supabase/migrations/`: cambios de base de datos en SQL
- `tests/bd/`: tests de RLS y funciones SQL; `base.js` imita los roles y permisos por defecto de Supabase
- `wrangler.jsonc`: despliegue; `name` debe seguir siendo `nutricionista`

## Comandos
- `npm install`: instalar dependencias
- `npm run dev`: desarrollo local (normalmente http://localhost:5173)
- `npm run build`: compilar
- `npm test`: todos los tests. Ejecutarlo desde PowerShell: en Git Bash falla con «failed to find the current suite» por la letra de unidad en minúscula
- `npm run preview`: probar la versión compilada, incluida la PWA

## Variables de entorno
- `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` son públicas: acaban en el JavaScript de la web.
- `.env.local`: desarrollo; no se sube a GitHub.
- `.env.production`: lo usa el build; sí se sube, a propósito.
- Si cambian, actualizar los dos archivos. No hay variables configuradas en Cloudflare.
- Nunca poner en el repositorio ni en un `VITE_*` la contraseña de la base de datos, claves `sb_secret_...` ni `service_role`. Si hace falta una, avisar al usuario y no pedirle que la pegue en el chat.

## Cómo trabajar
Las fases 2 a 7 se hacen seguidas, sin esperar el visto bueno entre ellas (decisión del 29/12/2026). `PROGRESO.md` dice por dónde va el trabajo: si se corta la sesión, continuar desde ahí.

En cada fase, por orden:
1. Escribir un plan breve en `PROGRESO.md`.
2. Implementar, con tests de las reglas y de RLS, incluido lo que NO se puede hacer.
3. Ejecutar `npm test` y `npm run build`. No seguir si algo falla, ni quitar o debilitar un test para que pase.
4. Lanzar un subagente que no haya escrito el código para revisar la fase contra `PLAN.md`: RLS, fechas, reglas de negocio, textos sin traducir y móvil. Corregir lo grave y repetir el paso 3.
5. Apuntar en `PROGRESO.md` lo hecho, las decisiones, lo pendiente y lo que debe probar el usuario.
6. Hacer commit, con mensaje claro en español, y push a `main`. Las migraciones, en un push anterior al de las pantallas que las usan.

Ante una duda menor, elegir lo más sencillo que cumpla `PLAN.md` y apuntarlo. Parar y preguntar solo si hay que borrar o transformar datos existentes, hace falta una clave o un servicio de pago, dos reglas de `PLAN.md` se contradicen o un fallo de seguridad sigue sin resolverse. Nunca `push --force`.

## Base de datos
- Todo cambio va en un archivo nuevo: `supabase/migrations/AAAAMMDDHHMMSS_descripcion.sql`, con fecha posterior a la última.
- No editar, renombrar ni borrar migraciones ya subidas. Para corregir una, crear otra.
- No cambiar la estructura desde el panel de Supabase; ahí solo se consultan o editan datos.
- Toda tabla nueva necesita, en la misma migración:
  1. `enable row level security`
  2. políticas por usuario con `(select auth.uid())`
  3. `grant` explícito a `authenticated` solo de lo necesario; a `anon`, solo si el dato es público
  4. índices en las columnas que usan las políticas y los filtros
- Avisar y pedir confirmación antes de una migración que borre o transforme datos.
- Toda función nueva: `set search_path = ''`, `revoke` de `execute` a `public`, `anon` y `authenticated`, y `grant` solo a quien la necesite.
- Toda política nueva lleva tests que prueben también lo que NO se puede hacer.

Ejemplo:

```sql
create table public.ejemplo (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nombre text not null,
  created_at timestamptz not null default now()
);
create index on public.ejemplo (user_id);
alter table public.ejemplo enable row level security;
revoke all on public.ejemplo from anon, authenticated;
grant select, insert, update, delete on public.ejemplo to authenticated;
create policy "Cada usuario gestiona lo suyo" on public.ejemplo
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
```

## Reglas de código
- Diseño mobile-first; comprobar también en escritorio.
- Catalán como idioma principal y castellano como segundo. Ningún texto visible escrito en los componentes: todo en `src/i18n/ca.json` y `es.json`, con las mismas claves.
- No usar `v-html` ni `innerHTML`.
- Fechas de calendario como `AAAA-MM-DD` en hora local; no usar `toISOString()` para obtener el día.
- Comprobar siempre `error` en las respuestas de Supabase y mostrar un mensaje comprensible.
- No añadir dependencias sin justificarlas.
- No ejecutar `npm audit fix --force`: cambia versiones de la herramienta de la PWA.
- Solo pacientes ficticios. Para usar datos reales de otras personas, cumplir antes el apartado 8 de `PLAN.md`.

## Si algo falla
- **La web no se actualiza:** mirar el log del build en Cloudflare. Si terminó bien, es la caché de la PWA: recargar o cerrar y abrir la app.
- **El build falla:** reproducirlo con `npm run build`. Subir siempre `package-lock.json` junto con `package.json`.
- **`permission denied for table`:** falta el `grant`.
- **La consulta devuelve vacío sin error:** suele ser una política RLS o que no hay sesión iniciada.
- **La tabla no existe:** comprobar en Supabase, Database > Migrations, si se aplicó la migración.
- **Supabase no responde:** el plan gratuito pausa el proyecto tras una semana con poca actividad; se reactiva desde el panel.
- **Volver atrás:** `git revert` del commit y push. Esto no deshace la base de datos; para eso hace falta una migración nueva.

## Límites gratuitos
- Supabase: 500 MB de base de datos, 1 GB de archivos y 5 GB de tráfico al mes. No contar con copias de seguridad automáticas.
- Cloudflare: archivos estáticos sin límite de peticiones.

## Estado
- Infraestructura funcionando: probada la lectura de Supabase desde la web publicada (29/12/2026).
- Fase 0 terminada y aprobada (29/12/2026).
- Fase 1 terminada y aprobada (29/12/2026).
- Fases 2 a 7: ver `PROGRESO.md`.
- Confirmación de email: debe estar desactivada en Supabase solo durante las pruebas.
- Hoy y Semana siguen con datos ficticios de `src/composables/useMuestra.js`, avisados en pantalla con «Dades de mostra», hasta las fases 2 y 4.

Mantener este archivo al día cuando cambie algo de lo anterior.
