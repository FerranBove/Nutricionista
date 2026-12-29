# Nutricionista

PWA para móvil y ordenador, con coste 0 €.

## Stack
- HTML, CSS y JavaScript (módulos ES) con Vite. Sin React ni TypeScript.
- Supabase (PostgreSQL, login y API) con `@supabase/supabase-js`.
- Cloudflare: cada push a `main` ejecuta `npx wrangler deploy`, que compila y publica `dist/`.

## Comandos
- `npm install`: instalar dependencias
- `npm run dev`: desarrollo local
- `npm run build`: compilar; debe pasar antes de cada commit

## Reglas
- Cambios de base de datos siempre con un archivo nuevo en `supabase/migrations/`. No editar los ya aplicados.
- Toda tabla nueva: RLS activado, políticas por usuario y `grant` explícito solo de lo necesario.
- Nunca poner claves secretas ni la contraseña de la base de datos en el código, en `.env.production` ni en ningún `VITE_*`.
- No insertar datos de usuarios con `innerHTML`; usar `textContent`.
- No añadir dependencias sin justificarlas.
- Textos de la interfaz en español.
