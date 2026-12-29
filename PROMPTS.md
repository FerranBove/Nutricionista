# Prompts para VS Code

Abrir la carpeta `Nutricionista` y empezar una conversación nueva para cada fase.

## Fase 0 (empezar aquí, en modo plan)

```text
Lee CLAUDE.md, PLAN.md, DESIGN.md y docs/diccionario.md completos.
Vamos a hacer solo la fase 0 de PLAN.md.

Antes de escribir código:
1. Dime si ves contradicciones, huecos o riesgos en los documentos.
2. Hazme solo las preguntas que bloqueen esta fase.
3. Propón un plan breve: archivos, dependencias y cómo lo comprobarás.
Espera mi visto bueno.

Al implementar:
- Usa la skill frontend-design si está disponible, pero DESIGN.md manda.
- Convierte el proyecto actual a Vue sin romper el despliegue ni la PWA.
- Haz las pantallas Hoy y Semana con datos ficticios, sin tocar la base de datos.
- En Semana deben poder moverse las tarjetas tocando y con teclado, siguiendo
  las reglas 2.3 en src/dominio con tests.

Al terminar, ejecuta npm test y npm run build, arranca npm run dev y dime
qué debo revisar a 360 px y a 1280 px. Haz commit, pero no push.
```

## Resto de fases

Cambiar el número. Empezar también en modo plan.

```text
Lee CLAUDE.md, PLAN.md y DESIGN.md. Vamos a hacer solo la fase N.

Revisa primero cómo está el código y propón un plan breve con las
migraciones, pantallas, tests y casos límite. Espera mi visto bueno.

Al terminar:
- Comprueba uno a uno los criterios de «Hecho cuando» y dime cuáles
  has verificado tú y cuáles debo probar yo.
- Ejecuta npm test y npm run build.
- Actualiza la fase actual en CLAUDE.md.
- Haz commit, pero no push.
```

## Revisión, en una conversación nueva, antes del push de las fases 1, 2, 4 y 6

```text
Revisa los commits de la fase N como si no los hubieras escrito tú.
Compáralos con PLAN.md. Busca sobre todo: fallos de RLS que permitan ver o
cambiar datos de otra persona, claves expuestas, errores de fechas, reglas
de negocio mal aplicadas y textos sin traducir. No cambies nada: dame una
lista ordenada por gravedad, con el archivo y cómo reproducir cada fallo.
```
