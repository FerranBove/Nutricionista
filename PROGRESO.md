# Progreso de las fases 2 a 7

Si se corta la sesión, continuar por la primera fase sin marcar como publicada.

| Fase | Estado |
|---|---|
| 2. Objetivos y registro diario | publicada (29/12/2026) |
| 3. Historial | |
| 4. Pauta y tablero | |
| 5. Medidas | |
| 6. Platos y menús | |
| 7. Cierre | |

## Fase 2. Objetivos y registro diario

**Plan**
- Migración: `objetivos` y `registros_diarios`, con RLS, y `guardar_objetivos`.
- Dominio: versión vigente de cada objetivo, plantilla y evaluación de un día o una semana.
- Paciente: contadores de Hoy con datos reales, guardado automático con estado y reintento, días pasados.
- Nutricionista: pestaña Objetivos, con plantilla y versión desde un lunes.
- La comida y la cena de Hoy siguen con datos de muestra hasta la fase 4.

**Hecho:** todo lo del plan. El estado del guardado se ve en todas las pantallas del paciente. Si se cierra la sesión con algo sin guardar, se avisa.

**Revisión independiente:** sin fallos de RLS. Encontró tres formas de perder datos (una lectura que pisaba un guardado en curso, «El resto, cero» tras un borrado pendiente y la ficha abierta de domingo a lunes), corregidas y con tests.

**Decisiones**
- La base de datos acepta fechas hasta «hoy» en la zona horaria más adelantada del mundo, y versiones desde el lunes de la más atrasada. La web compara con la fecha local exacta.
- Lo que se apunta por veces se mide por suma, el cardio en días con unos minutos mínimos y la fuerza en días. El formulario no ofrece otras combinaciones, aunque la base de datos las admite.
- Un objetivo desactivado se ve como «Sin objetivo» y se puede seguir apuntando.
- Las semanas anteriores a los primeros objetivos no tienen objetivo.
- Con un máximo de cero, no tomar nada es estar `dentro`, no `al_limite`.
- Los días pasados llegan hasta 2020.

**Pendiente**
- Lo que no se ha podido guardar vive en memoria: si el móvil cierra la app sin conexión, se pierde. Guardarlo en el dispositivo es «uso sin conexión», fuera de esta versión.
- Un contador que ya se ha tocado no puede volver a «sin apuntar» (sí el cardio, vaciándolo).

**Qué probar**
- Nutricionista: Objectius, guardar la plantilla, cambiar algo para la semana que viene y quitarlo.
- Paciente: apuntar en Hoy y en días pasados, recargar, y apuntar en modo avión y reintentar.
- En iPhone: escribir los minutos de cardio y tocar directamente otro botón.
