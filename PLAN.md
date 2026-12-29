# NutricionistaApp: plan funcional y técnico

Nombre provisional; bajo el icono del móvil se ve «Nutricionista», porque el largo se corta. Sustituye las hojas de papel que un nutricionista da a sus pacientes: objetivos diarios, menú semanal, tablero de proteínas y evolución de medidas.

## 1. Decisiones cerradas

- Dos perfiles: **nutricionista** (uno solo por ahora) y **paciente**. Los datos se guardan ya con `nutricionista_id` por si hubiera más.
- Etapa actual: una sola persona prueba los dos perfiles, con dos cuentas de correo distintas. Solo pacientes ficticios, aparte de la propia persona.
- Idiomas: catalán por defecto y castellano. En datos bilingües el catalán es obligatorio y el castellano opcional; si falta, se muestra el catalán.
- Peso y medidas: los introduce solo el nutricionista; el paciente los consulta.
- El nutricionista ve los registros del paciente en solo lectura. Se cargan al abrir la página, sin tiempo real.
- Cervezas, vino y refrescos comparten contador. Cubatas y destilados tienen el suyo.
- El marisco cuenta como «pescado blanco y marisco».
- Cada comida tiene **una sola proteína**.
- Las proteínas no comidas no pasan a la semana siguiente.
- La semana va de lunes a domingo.
- Móvil Android, iPhone y ordenador.

### Fuera de la primera versión
Calorías, IMC, valoraciones de salud, IA, chat, citas, pagos, notificaciones, uso sin conexión, lista de la compra y PDF.

## 2. Reglas de negocio

Van en `src/dominio/` como funciones puras, sin Vue ni Supabase, con tests.

### 2.1 Objetivos
Cada objetivo combina:
- `sentido`: `min` o `max`
- `periodo`: `dia` o `semana`
- `metrica`: `suma` (suma de valores) o `dias` (días que llegan al `umbral_diario`)
- `valor`

Plantilla inicial, editable para cada paciente:

| Tipo | Se apunta | sentido | periodo | metrica | valor | umbral |
|---|---|---|---|---|---|---|
| `verdura` | veces | min | semana | suma | 11 | |
| `fruta` | veces | min | dia | suma | 1 | |
| `chocolate` (10 g, negro > 70 %) | veces | max | dia | suma | 1 | |
| `dulce` (bollería, pastelería, dulces, galletas) | veces | max | semana | suma | 1 | |
| `salado` (picoteo, salsas, queso, chips, fritos) | veces | max | semana | suma | 2 | |
| `cerveza_vino_refresco` | veces | max | semana | suma | 4 | |
| `destilado` (cubatas) | veces | max | semana | suma | 1 | |
| `cardio` | minutos | min | semana | dias | 4 | 60 |
| `fuerza` | sí/no | min | semana | dias | 2 | 1 |

- **Sin dato no es cero.** Un día sin apuntar se muestra como «sin apuntar» y se avisa de cuántos faltan. El 0 se guarda solo si la persona lo indica. Sin apuntar se ve «–» (en cardio, el campo vacío). El botón − está desactivado si no hay nada que restar. El botón «El resto, cero» rellena con 0 lo no apuntado de ese día.
- Estados de un mínimo: `en_curso`, `conseguido`; `no_conseguido` solo cuando el periodo ha terminado.
- Estados de un máximo: `dentro`, `al_limite` (igual al máximo), `superado`.
- Con días sin apuntar en un periodo terminado, un máximo `dentro` y un mínimo `no_conseguido` se marcan como «datos incompletos». En el resumen del mes, también un máximo `al_limite`: uno más en un día sin apuntar ya lo superaría.
- Los objetivos diarios se resumen en la semana como «5 de 7 días».
- Los cambios de objetivos y de pauta empiezan siempre en lunes. Cada semana se evalúa con la versión vigente ese lunes; cambiarla no altera semanas anteriores.
- No se puede apuntar en fechas futuras. Sí modificar cualquier día pasado.

### 2.2 Verdura: contador rápido y registro detallado
- El contador rápido guarda las veces añadidas a mano.
- Una comida detallada guarda sus propias raciones de verdura (por defecto 1).
- Total = contador manual + raciones de las comidas detalladas. En pantalla se ve el total y de dónde sale («3, 1 de ellas de la comida»), para no apuntar dos veces.
- El botón − solo resta de la parte manual. Si ya es 0, enlaza a la comida.
- El resto de tipos solo usa el contador.
- «Lo he comido» sin más detalle no suma ninguna ración: sin dato no es cero, y sumarla sola haría apuntarla dos veces. Al abrir el detalle se propone 1.

### 2.3 Tablero semanal de proteínas
14 huecos: comida y cena de 7 días. La pauta fija cuántas raciones de cada proteína tocan por semana.

Para cada proteína:
- `comidas` = comidas registradas esa semana
- `colocadas` = tarjetas en huecos aún sin registrar
- `por_colocar` = max(0, pauta − comidas − colocadas)
- `exceso` = max(0, comidas − pauta)

Comportamiento:
1. La semana empieza con las proteínas del menú publicado. Sin menú, todas quedan por colocar.
2. Se puede mover una tarjeta a un hueco vacío o intercambiarla con otra. Una comida ya registrada no se mueve. Si una tarjeta «por colocar» se pone sobre otra, la que estaba queda por colocar. También se puede devolver una tarjeta a «por colocar».
3. «Lo he comido» registra la proteína prevista. «He comido otra cosa» permite elegir otra.
4. Al comer X en un hueco donde tocaba Y: Y pasa a por colocar. Si sobra una X colocada, se quita la que esté más tarde en la semana y su hueco queda libre, sugerido para Y. Ejemplo: el lunes tocaba pescado azul y se come huevo; se retira el último huevo previsto y el pescado puede ir en su lugar.
5. Si X supera la pauta, se registra igualmente y se muestra el exceso sin bloquear.
6. Deshacer o corregir un registro recalcula todo. Al deshacer, la tarjeta que tocaba vuelve a su hueco si sigue por colocar. El resto de posiciones no se restaura: esas tarjetas quedan por colocar.
7. Se puede registrar una comida sin proteína. La prevista vuelve a por colocar.
8. Huecos pasados sin registrar: se muestran como «sin apuntar» y permiten registrar. Su tarjeta cuenta como colocada y se puede mover.
9. En huecos futuros se pueden mover tarjetas, pero no registrar comidas.

Si la pauta de la semana en curso baja con el tablero ya iniciado, se retiran las tarjetas que sobran, empezando por el final de la semana.

Invariante a comprobar en tests: si no hay exceso, `comidas + colocadas + por_colocar = pauta` para cada proteína.

Pauta inicial: huevo 4, carne blanca 3, pescado blanco y marisco 2, legumbre 2, pescado azul 1, carne roja 1, queso 1. Suma 14. Si la suma es menor, se avisa y quedan huecos libres; si es mayor, no se puede guardar.

### 2.4 Cantidades
Por paciente y por comida o cena. En crudo y, cuando proceda, cocido.

| Alimento | Comida | Cena |
|---|---|---|
| Pasta | 80 g crudo / 200 g cocido | 60 / 150 |
| Arroz | 80 / 240 | 60 / 180 |
| Legumbre | 80 / 200 | sin definir |
| Patata | 350 g | 250 g |
| Boniato | sin definir | 250 g |
| Cuscús | 80 g crudo | sin definir |
| Pan | sin definir | 90 g |
| Carne blanca | 200 g | sin definir |
| Carne roja | 160 g | sin definir |
| Pescado blanco y marisco | 240 g | 240 g |
| Pescado azul | sin definir | 200 g |
| Huevo | sin definir | 2 unidades |
| Queso | sin definir | curado 40 g, semi 80 g, tierno 120 g, fresco 160 g |

- Verdura: mínimo 150 g por comida. Aceite de oliva: máximo 15 g por comida.
- **Todos los pesos son máximos, menos los de la verdura y la fruta, que son mínimos.** Donde se enseñe una cantidad de la pauta va «máx» o «mín» en pequeño delante del número.
- En desayuno y merienda los pesos están dentro de un texto libre: la marca se pone sola según el grupo, y de un intervalo queda el número que manda (fruta 120-200 g → «mín 120 g»). Si un grupo mezcla fruta o verdura con otras cosas no se marca nada, y se avisa al nutricionista, que ve en Pauta cómo le queda al paciente.
- Son valores de ejemplo editables. Si falta una cantidad, mostrar «sin definir»; **nunca inventarla ni copiarla de la otra comida**.
- La legumbre ocupa el hueco de proteína y también el de hidrato: no se añade otro hidrato por defecto.
- Se busca primero la cantidad del alimento concreto y, si no existe, la de su categoría.

### 2.5 Platos
Un plato no guarda gramos: guarda sus ingredientes, su proteína, su hidrato, para qué comida sirve y si es apto para táper. Los gramos se calculan con la pauta del paciente.

Ejemplo: «Fideuà de gambes i calamars» = pescado blanco y marisco + pasta + gamba, calamar, cebolla, tomate, ajo; solo comida.

Si al crear un plato falta un ingrediente en el diccionario, se crea desde la misma pantalla, sin guardar el plato a medias.

### 2.6 Generador de menús
En pantalla se llama «Rellenar el menú automáticamente». Funciona con reglas, en el navegador, con semilla para poder repetir resultados en los tests; el número no se enseña.

Obligatorio:
1. Usar exactamente las raciones de proteína de la pauta.
2. Excluir platos con alérgenos o alimentos a los que el paciente es alérgico.
3. Excluir platos cuyos ingredientes no estén completos si el paciente tiene alguna alergia.
4. Respetar si el plato es para comida, cena o ambas.
5. Mantener los huecos bloqueados por el nutricionista.
6. Si la ficha tiene contenido en «otras alergias», el generador no puede garantizar que el menú las respete: es texto libre y no se compara con los ingredientes. Debe avisarlo, mostrar ese texto y exigir una revisión manual antes de publicar.

Preferencias, por puntuación:
- no repetir plato en la semana, ni los del menú anterior
- no repetir proteína en comida y cena del mismo día
- legumbre a mediodía
- variar el hidrato
- evitar alimentos que no le gustan
- platos aptos para táper los días que lo necesite

Si ningún plato sirve para un hueco, se deja solo la proteína y se explica el motivo. Nunca se relaja una regla de alergias. Antes de publicar, el nutricionista debe confirmar que ha revisado el menú y las alergias; si algo de eso cambia mientras lo revisa, tiene que volver a hacerlo. Un paciente nunca ve borradores.

Un menú publicado se puede corregir (nombre, proteínas y platos) con la misma revisión de alergias; el paciente ve los cambios en Menú al momento y la versión anterior no se guarda. Si ya había iniciado la semana, sus tarjetas de Hoy y Semana no se tocan. La fecha no se cambia: para eso se despublica antes.

Un menú está publicado o sin publicar. Se puede editar, despublicar, volver a publicar (siempre con la revisión de alergias) y eliminar. Al despublicarlo o eliminarlo, el paciente deja de verlo, también en Menús anteriores, y sigue el anterior publicado, si lo hay; las comidas que ya apuntó se conservan. Solo hay uno publicado por lunes: al publicar otro, el que había queda sin publicar. Uno que ya se publicó para una semana pasada se puede volver a publicar con esa misma fecha.

Si una alergia, un plato o un alimento cambia después de publicar, se avisa al nutricionista de los pacientes afectados, y al paciente en Hoy y en Menú.

## 3. Pantallas

### Paciente (móvil primero)
Barra inferior: **Hoy · Semana · Menú · Evolución**. Perfil e idioma, arriba.

1. **Hoy**
   - Selector de día con acceso a días anteriores.
   - Comida y cena de hoy, con proteína prevista y «Lo he comido» / «Otra cosa».
   - Contadores − / + de los 9 tipos, con su objetivo y cómo va la semana. Cardio es solo un campo de minutos, con teclado numérico en el móvil y vacío si no hay nada apuntado. Fuerza es un interruptor.
   - Guardado automático, con estado visible y opción de reintentar. Los contadores se reintentan solos; un cambio del tablero que falla se deshace y se avisa para repetirlo, porque los siguientes dependen de él.
   - Detalle opcional de cada comida: proteína y cantidad, hidrato y cantidad, verdura en gramos y raciones, plato y nota.
2. **Semana**
   - Tablero de 14 huecos y zona «Por colocar».
   - Resumen por proteína: comidas, previstas y pendientes.
   - Mover: tocar tarjeta y tocar destino. Arrastrar solo como añadido en ordenador.
3. **Historial** (desde Hoy y Semana): vista de día, semana y mes. La semana es una tabla de 9 tipos por 7 días, como la hoja original; el mes muestra el cumplimiento por semanas.
4. **Menú**: menú publicado con cantidades, desayuno y merienda, consejos, tabla de cantidades por alimento, para comida y cena, en crudo y cocido, con un botón arriba para ir a ella y guía de alimentos por categoría. Desde aquí se abren los menús anteriores. El día de hoy va entero en otro color. Las cantidades salen también en Hoy, debajo de cada comida; las que falten en la pauta se avisan al nutricionista en Menús.
5. **Evolución**: peso, cintura máxima, cintura mínima y cadera, en gráfica y en tabla, con la diferencia respecto a la medición anterior y a la primera.
6. **Notas para la consulta**: lista sencilla para no olvidar preguntas.

### Nutricionista (ordenador primero, usable en móvil)
Navegación: **Pacientes · Platos · Alimentos**.

1. **Pacientes**: buscador, alta, archivo y borrado definitivo con confirmación. Archivar solo oculta de la lista: el paciente conserva el acceso. Borrar elimina la ficha y sus datos, pero no la cuenta de correo, que se queda sin ficha y se elimina desde el panel de Supabase.
2. **Ficha**, con pestañas:
   - *Resumen*: cumplimiento desde la última medición, notas del paciente y última evolución.
   - *Datos*: nombre, fecha de nacimiento (la edad se calcula), altura, teléfono, trabajo, deporte, alergias, «otras alergias» en texto libre (visible y destacado), alimentos que no le gustan, días de táper y notas privadas.
   - *Objetivos*
   - *Pauta*: raciones de proteína, cantidades, desayuno, merienda y consejos
   - *Menús*
   - *Medidas*
   - *Registros*: mismas vistas que el paciente, en solo lectura
   - *Acceso*: crear, copiar y anular la invitación. El enlace solo se puede copiar al crearlo, porque no se guarda; crear otro anula el anterior
3. **Platos**: listado con filtros y edición.
4. **Alimentos**: diccionario por categoría, con opción de añadir alimentos.

Pauta y objetivos se pueden crear desde la plantilla o duplicando la versión anterior.

## 4. Modelo de datos

Nombres en español, sin tildes. Salvo que se indique, `id uuid` y `created_at`.

**Personas**
- `perfiles`: `id` (= `auth.users.id`), `rol` (`nutricionista`, `paciente`), `nombre`, `idioma` (`ca`, `es`)
- `pacientes`: `nutricionista_id`, `usuario_id` (único, nulo hasta aceptar la invitación), `nombre`, `apellidos`, `fecha_nacimiento`, `altura_cm`, `telefono`, `trabajo`, `deporte`, `dias_taper` (smallint[], 1 = lunes), `otras_alergias` (texto libre), `archivado`
- `notas_privadas`: `paciente_id` (clave), `texto`. Tabla aparte porque el paciente no debe poder leerla.
- `invitaciones`: `paciente_id`, `token_hash`, `caduca_at` (7 días), `usada_at`, `anulada_at`
- `paciente_alergenos`: `paciente_id`, `alergeno_id`
- `paciente_alimentos`: `paciente_id`, `alimento_id`, `motivo` (`alergia`, `no_gusta`)

**Diccionarios** (`id text`, legible)
- `categorias_alimento`: `nombre_ca`, `nombre_es`, `grupo` (`proteina`, `hidrato`, `verdura`, `fruta`, `lacteo`, `grasa`, `otro`), `orden`
- `alergenos`: `nombre_ca`, `nombre_es`
- `alimentos`: `categoria_id`, `nombre_ca`, `nombre_es`, `nutricionista_id` (nulo = común)
- `alimento_alergenos`
- `tipos_registro`: `nombre_ca`, `nombre_es`, `descripcion_ca`, `descripcion_es`, `unidad` (`veces`, `minutos`, `si_no`), `orden`

**Objetivos y pauta**
- `objetivos`: `paciente_id`, `tipo_id`, `vigente_desde`, `activo`, `sentido`, `periodo`, `metrica`, `valor`, `umbral_diario`. Único por paciente, tipo y fecha.
- `pautas`: `paciente_id`, `vigente_desde`, `verdura_min_g`, `verdura_max_g`, `aceite_min_g`, `aceite_max_g`. Único por paciente y fecha. De la verdura solo se usa el mínimo y del aceite, el máximo.
- `pauta_proteinas`: `pauta_id`, `categoria_id`, `raciones`
- `pauta_cantidades`: `pauta_id`, `momento` (`comida`, `cena`), `categoria_id` o `alimento_id` (exactamente uno), `cantidad`, `cantidad_cocido`, `unidad` (`g`, `ml`, `unidad`)
- `pauta_tomas`: `pauta_id`, `toma` (`desayuno`, `merienda`), `grupo_ca`, `grupo_es`, `texto_ca`, `texto_es`, `orden`
- `pauta_consejos`: `pauta_id`, `texto_ca`, `texto_es`, `orden`

`vigente_desde` debe ser lunes: `check (extract(isodow from vigente_desde) = 1)`.

**Platos y menús**
- `platos`: `nutricionista_id`, `nombre_ca`, `nombre_es`, `preparacion_ca`, `preparacion_es`, `proteina_id`, `apto_comida`, `apto_cena`, `apto_taper`, `ingredientes_completos`, `archivado`
- `plato_alimentos`: `plato_id`, `alimento_id`, `papel` (`proteina`, `hidrato`, `verdura`, `otro`), `opcional`
- `menus`: `paciente_id`, `pauta_id`, `nombre`, `estado` (`publicado`; `borrador` o el antiguo `archivado` = sin publicar), `vigente_desde`, `publicado_at`
- `menu_huecos`: `menu_id`, `dia` (1-7), `momento`, `proteina_id`, `plato_id` (opcional), `bloqueado`. Único por menú, día y momento.

**Registros**
- `registros_diarios`: clave `paciente_id`, `fecha`, `tipo_id`; `valor` >= 0
- `comidas`: `paciente_id`, `fecha`, `momento`, `proteina_id` (opcional), `alimento_proteina_id`, `cantidad_proteina`, `unidad_proteina`, `alimento_hidrato_id`, `cantidad_hidrato`, `estado_hidrato` (`crudo`, `cocido`), `verdura_g`, `raciones_verdura`, `plato_id`, `nota`. Único por paciente, fecha y momento.
- `tablero_semanas`: clave `paciente_id`, `semana`; `version`, para que dos dispositivos no se pisen; indica que la semana ya se ha iniciado, para no volver a copiar el menú encima
- `tablero_huecos`: clave `paciente_id`, `fecha`, `momento`; `proteina_id` (la que tocaba, aunque ya se haya comido otra), `sugerida_id`
- `mediciones`: `paciente_id`, `fecha`, `peso_kg`, `cintura_max_cm`, `cintura_min_cm`, `cadera_cm`. Único por paciente y fecha. Al menos un valor.
- `notas_consulta`: `paciente_id`, `texto`, `tratada`

Los cambios que tocan varias tablas o filas (iniciar semana, registrar comida y recolocar tarjetas, guardar una pauta completa, publicar menú) se hacen con funciones SQL transaccionales, `security invoker`, para no dejar datos a medias. La excepción es `aceptar_invitacion` (apartado 5). La lógica de recolocación se calcula en `src/dominio/`; la función SQL valida y guarda.

## 5. Seguridad

| Datos | Paciente | Nutricionista |
|---|---|---|
| Su ficha, alergias, objetivos, pauta, mediciones | Leer lo suyo | Leer y escribir los de sus pacientes |
| Menús | Leer los suyos `publicado` | Leer y escribir |
| Platos | Leer los que estén en sus menús visibles | Leer y escribir los suyos |
| Registros, comidas y tablero | Leer y escribir lo suyo | Solo leer |
| Notas de consulta | Leer, añadir y borrar lo suyo | Leer y marcar como tratada |
| Notas privadas e invitaciones | Sin acceso | Leer y escribir |
| Diccionarios comunes | Leer | Leer; escribir solo alimentos propios |

- Funciones auxiliares en un esquema `privado` no expuesto: `es_mi_ficha(paciente_id)` y `es_mi_paciente(paciente_id)`, `security definer`, `set search_path = ''`, con permiso de ejecución solo para `authenticated`.
- Toda función lleva `search_path` vacío. Se revoca `execute` a `public`, `anon` y `authenticated`, y se concede solo a quien la necesite.
- `nutricionista_id` y `usuario_id` de una ficha no se pueden escribir desde la API: el primero sale de `auth.uid()` y el segundo lo pone `aceptar_invitacion`.
- Nadie puede cambiar su propio `rol`: dar `update` solo sobre `nombre` e `idioma`.
- La ruta por rol en la web es comodidad; quien protege es RLS.
- **Invitación:** token aleatorio de 32 bytes generado en el navegador. Se guarda solo su hash SHA-256. El enlace lo lleva detrás de `#`, para que no llegue a los registros del servidor. Una función `aceptar_invitacion(token)` comprueba hash, caducidad y uso, crea el perfil `paciente` y enlaza la ficha en una sola operación. Es `security definer`, porque nadie puede crear perfiles directamente. Bloquea la fila para que no se use dos veces a la vez, da el mismo error en todos los fallos, sirve para una cuenta que ya es paciente pero no tiene ficha y nunca cambia un rol.
- **Enlaces con `#`:** Supabase también puede usar el `#` en los de recuperar contraseña (`#access_token=…`, `#error=…`). La invitación tiene ruta y nombre propios, `/invitacion#invitacion=TOKEN`, y la recuperación usa otra ruta. El token se borra de la URL en cuanto se lee.
- Registrarse sin invitación válida no da acceso a nada, tampoco a los diccionarios.
- El primer nutricionista se crea a mano: registro normal y una sentencia en el SQL Editor que Claude prepara.
- La PWA solo guarda en caché los archivos de la web, nunca respuestas de Supabase.
- Al cerrar sesión se limpia el estado en memoria.

**Tests obligatorios de RLS** con PGlite, simulando `auth.users` y `auth.uid()`: paciente A no lee ni escribe lo de B; un paciente no puede cambiar su rol, sus objetivos ni sus mediciones; no ve borradores ni notas privadas; el nutricionista no puede modificar registros; `anon` no accede a nada; una invitación usada, anulada o caducada falla.

## 6. Técnica

- Vue 3 con `<script setup>`, `vue-router`, `vue-i18n`. JavaScript, sin TypeScript. Sin gestor de estado: composables.
- `chart.js`, cargado solo en Evolución.
- `vitest` y `@electric-sql/pglite` para tests.
- Fuente `@fontsource-variable/atkinson-hyperlegible-next`, servida desde la propia web.
- PWA con `registerType: 'prompt'`: avisar de que hay versión nueva, sin recargar mientras se apunta algo.
- Fechas de calendario como texto `AAAA-MM-DD` en hora local. No usar `toISOString()` para obtener el día: a medianoche daría el anterior.

```
src/
  dominio/       reglas puras y sus tests
  datos/         consultas a Supabase, una por área
  composables/   sesión, avisos, semana
  componentes/   piezas compartidas
  vistas/paciente/  vistas/nutricionista/  vistas/acceso/
  i18n/ca.json  i18n/es.json
supabase/migrations/
tests/bd/        tests de RLS y funciones SQL
docs/diccionario.md
```

## 7. Fases

Las fases 0 y 1 se aprobaron una a una. Las fases 2 a 7 se hacen seguidas, sin esperar el visto bueno entre ellas; el avance y las decisiones se apuntan en `PROGRESO.md`.

**Fase 0. Base y estilo.** Vue, rutas, idiomas, tests, estilos de `DESIGN.md`, icono nuevo y dos pantallas de muestra con datos ficticios: Hoy y Semana.
*Hecho cuando:* se ven bien a 360 px y 1280 px, se cambia de idioma y el usuario aprueba el estilo.

**Fase 1. Acceso y pacientes.** Registro, login, recuperar contraseña, roles, alta de pacientes, datos de la ficha, alergias, invitaciones. Diccionarios cargados. Borrar la tabla `comprobacion`. Va en dos pushes: A, base de datos; B, pantallas, que así se pueden probar en local.
*Hecho cuando:* se crea un paciente ficticio, se acepta su invitación desde una ventana privada y pasan los tests de RLS.

**Fase 2. Objetivos y registro diario.** Objetivos por paciente, contadores de Hoy y edición de días pasados.
*Hecho cuando:* se puede dejar de usar la hoja de papel.

**Fase 3. Historial.** Día, semana y mes, para paciente y nutricionista.

**Fase 4. Pauta y tablero.** Pauta completa, tablero semanal, registro detallado y guía de alimentos.
*Hecho cuando:* funciona el ejemplo del lunes (tocaba pescado azul, se come huevo).

**Fase 5. Medidas.** Alta, tabla, gráficas y resumen desde la última medición.

**Fase 6. Platos y menús.** Pantalla Alimentos, con los permisos para escribir los propios. Platos, menú manual, publicación y vista del paciente. Después, el generador.
*Hecho cuando:* el generador cumple todas las reglas obligatorias en tests con muchas semillas.

**Fase 7. Cierre.** Notas de consulta, resumen para la visita, exportar los datos de un paciente en JSON, accesibilidad y repaso en Android e iPhone.

**Más adelante:** lista de la compra, PDF, copiar menú entre pacientes, avisos y uso sin conexión.

## 8. Antes de usarlo con pacientes reales

Bloqueante. No basta con que la app funcione.
- Revisión legal del tratamiento de datos de salud: responsable, base jurídica, información y consentimiento, contratos de encargo con proveedores.
- Región del proyecto de Supabase dentro de la UE.
- Copias de seguridad automáticas y restauración probada.
- Proyecto de Supabase separado para pruebas.
- Servicio de correo propio y confirmación de email activada. Está desactivada solo durante las pruebas.
- Verificación en dos pasos para el nutricionista.
- Un profesional debe revisar diccionario, alérgenos y plantillas.
