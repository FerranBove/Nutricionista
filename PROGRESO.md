# Progreso de las fases 2 a 7

Fases 2 a 7 publicadas. Queda lo que debe probar el usuario: ver «Qué probar» de cada fase y el repaso en móviles de la fase 7.

| Fase | Estado |
|---|---|
| 2. Objetivos y registro diario | publicada (29/12/2026) |
| 3. Historial | publicada (29/12/2026) |
| 4. Pauta y tablero | publicada (29/12/2026) |
| 5. Medidas | publicada (29/12/2026) |
| 6. Platos y menús | publicada (29/12/2026) |
| 7. Cierre | publicada (29/12/2026); falta el repaso en móviles reales |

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

## Fase 3. Historial

**Plan**
- Dominio: semanas de un mes y cumplimiento de cada objetivo en una semana.
- Una sola pantalla con día, semana y mes, para el paciente (desde Hoy y Semana) y para el nutricionista (pestaña Registros, solo lectura).
- Semana: tabla de 9 tipos por 7 días. Mes: cumplimiento por semanas.
- La vista y la fecha van en la dirección, para que funcione «atrás».
- Sin cambios en la base de datos. Las comidas se añadirán en la fase 4.

**Hecho:** todo lo del plan. Desde la vista de día, el paciente puede ir a cambiarlo.

**Revisión independiente:** sin fallos de permisos. Se han corregido: Hoy se quedaba en el día abierto desde el historial, el mes daba por cumplido un máximo justo en el límite con días sin apuntar y el historial no se actualizaba al guardarse algo pendiente. También el año en fechas de otros años y el foco del teclado.

**Decisiones**
- El mes agrupa por semanas enteras: una semana a caballo sale en los dos meses.
- Un objetivo diario sale «En curso» hasta el domingo, aunque ya haya un día fallado.
- En el mes, un máximo justo en el límite con días sin apuntar es «Faltan datos» (aclarado en `PLAN.md`).
- El nutricionista ve las mismas frases que el paciente («Llevas 4 de 11»).

**Qué probar**
- Paciente: Historial desde Hoy, pasar de mes a semana y a día, cambiar un día y volver atrás.
- Nutricionista: pestaña Registros de un paciente con datos.

## Fase 4. Pauta y tablero

**Plan**
- Migración: pauta (raciones, cantidades, desayuno, merienda y consejos), tablero semanal y comidas, con RLS, `guardar_pauta` y `guardar_tablero`. Va en un push anterior al de las pantallas.
- El tablero se calcula con la pauta hasta el primer cambio; entonces se guardan sus 14 huecos. Un número de versión evita que dos dispositivos se pisen.
- Nutricionista: pestaña Pauta, con plantilla y versión desde un lunes, como Objetivos.
- Paciente: Hoy y Semana con datos reales, detalle opcional de cada comida, verdura de las comidas en el contador, y Menú con cantidades, desayuno, merienda, consejos y guía de alimentos.
- Historial: comidas y total de verdura.
- Quitar los datos de muestra.

**Decisiones**
- «Me lo he comido» sin detalle no suma verdura. Al abrir el detalle se propone 1 ración (decidido lo que `PLAN.md` 2.2 dejaba pendiente).
- Si un cambio del tablero no se puede guardar, el tablero vuelve a lo guardado y se avisa: no queda en espera, porque los cambios siguientes dependen de él.
- Sin pauta se puede registrar qué se come, pero no hay tarjetas ni resumen.
- Semana enseña solo la semana actual. Las comidas de semanas pasadas se corrigen desde Hoy.
- Al corregir la proteína se conserva el resto del detalle. Deshacer una comida con detalle pide confirmación.
- El detalle no rellena la cantidad: enseña la de la pauta al lado, o «sin definir».
- Objetivos y Pauta comparten `EditorVersiones.vue`.
- El límite de 14 raciones lo comprueba `guardar_pauta`; saltándose la web, un nutricionista solo podría pasarlo en sus propios pacientes.

**Hecho:** todo lo del plan. Funciona el ejemplo del lunes: tocaba pescado azul, se come huevo, se retira el último huevo previsto y se sugiere el pescado en su hueco.

**Revisión independiente:** sin fallos de RLS. Encontró que una lectura pedida durante un guardado podía dejar en pantalla un tablero antiguo y guardarlo encima. Corregido y con tests, igual que: cerrar sesión perdiendo un cambio fallido, tarjetas de más al bajar la pauta, detalle perdido si fallaba el guardado y valor anterior anunciado por el lector de pantalla.

**Qué probar**
- Nutricionista: Pauta, guardar la plantilla, cambiar raciones y cantidades, y otra versión para la semana que viene.
- Paciente: en Semana, colocar tarjetas y hacer el ejemplo del lunes; deshacerlo. En Hoy, apuntar una comida con detalle y ver el contador de verdura. Menú, en los dos idiomas.
- La misma cuenta en el móvil y en el ordenador a la vez.

## Fase 5. Medidas

**Plan**
- Migración: `mediciones`, que escribe solo el nutricionista y lee el paciente. En un push anterior al de las pantallas.
- Nutricionista: pestaña Medidas (alta, corrección y borrado) y pestaña Resumen (cumplimiento desde la última medición y última evolución).
- Paciente: Evolución, con una gráfica por medida y una tabla con la diferencia respecto a la anterior y a la primera, en color neutro.
- `chart.js`, previsto en `PLAN.md`, se descarga solo al abrir una gráfica.

**Decisiones**
- Cuatro gráficas pequeñas, una por medida, en lugar de una con dos escalas. Solo salen si hay dos valores o más.
- Una medición por día. Si falta una medida, se compara con la última vez que sí se tomó.
- El Resumen cuenta semanas enteras y terminadas desde la última medición, como mucho 26. Si desde esa medición aún no ha terminado ninguna, parte de la anterior: así no queda vacío al apuntar la de hoy en plena visita. Sin mediciones, las 4 últimas.
- En el Resumen, una semana sin nada apuntado cuenta como «Falten dades»; en el mes sale «–». La regla es la misma.
- `chart.js` va en un archivo aparte (160 kB) que se descarga al abrir una gráfica. Si falla, queda la tabla.

**Hecho:** todo lo del plan. Las notas del paciente se añaden al Resumen en la fase 7.

**Revisión independiente:** sin fallos graves ni de RLS. Corregido: lo escrito durante un guardado se perdía, la lista podía quedar sin la medición recién guardada, el error al borrar no se veía en el móvil, las fechas de la gráfica se pisaban y otros detalles de foco, lector de pantalla y apóstrofos en catalán («de l'1», «de l'11»).

**Pendiente:** probar la gráfica en un iPhone y en un Android reales (fase 7).

**Qué probar**
- Nutricionista: Mesures, apuntar tres mediciones con fechas distintas, corregir una y borrar otra. Después, Resum.
- Paciente: Evolució, en móvil y ordenador, y en los dos idiomas.

## Fase 6. Platos y menús

**Plan**
- Migración: permisos para escribir alimentos propios, `platos`, `plato_alimentos`, `menus`, `menu_huecos`, `plato_id` en `comidas`, y las funciones para guardar y publicar. Un disparador impide publicar un menú con alérgenos aunque no se pase por la web. En un push anterior al de las pantallas.
- Reglas en `src/dominio/menus.js`: conflictos con las alergias, cantidades de un plato según la pauta y generador con semilla, con tests de 200 semillas por caso.
- Nutricionista: Aliments y Plats en la navegación, y pestaña Menús en la ficha (a mano o con el generador, borrador, publicar, duplicar, archivar).
- Paciente: el menú publicado con cantidades, el plato en Hoy, y el tablero que empieza con las proteínas del menú.

**Decisiones de la base de datos**
- En una semana vale el último menú publicado que ya ha empezado. Publicar otro para el mismo lunes archiva el anterior.
- Publicar exige que las alergias de la ficha y los huecos sean los mismos que se revisaron; si han cambiado en otro dispositivo, hay que volver a revisar. No se puede publicar cambiando el estado a mano (segunda migración, `20261230000000`).
- Lo publicado no se edita: se duplica a un borrador nuevo. (Cambiado después: ver «Cambios tras las primeras pruebas».)
- Un ingrediente opcional cuenta igual que los demás para las alergias. «Otras alergias» cuenta como alergia: exige platos con todos los ingredientes.
- Un plato o un alimento en uso no se puede borrar. Los platos se pueden archivar.
- `personas.test.js` comprobaba que un paciente recibía `permission denied` al cambiar alimentos. Ahora existe ese permiso para los alimentos propios del nutricionista y RLS deja el cambio sin efecto: el test comprueba que afecta a 0 filas, que nada cambia y que tampoco puede añadirlos. No es más débil.

**Decisiones de las pantallas**
- Un menú hecho a mano puede no cuadrar con las raciones de la pauta: se avisa, pero no se impide.
- Sin pauta, el tablero usa las raciones del menú.
- El número de propuesta (la semilla) se ve en pantalla, pero no se guarda. (Quitado después.)
- Al guardar un plato, un alimento o una ficha se nombra a los pacientes con un menú publicado que deja de ser seguro. No se bloquea el guardado: hay que corregirles el menú.
- Si lo publicado choca con una alergia añadida después, el paciente ve el aviso en Hoy y en Menú.
- El plato se ve en Hoy y en Menú, no en Semana: en el móvil no cabe.

**Hecho:** todo lo del plan. 256 tests y recorridos en navegador de las fases 2 a 6 con una base de datos simulada.

**Revisión independiente:** 2 fallos graves y 11 menores, todos corregidos. Los graves: Hoy ofrecía sin avisar un plato al que el paciente es alérgico, y con la red lenta se podía guardar un alimento antes de cargar sus alérgenos y borrarlos. También: se podía publicar algo distinto de lo revisado, un plato se duplicaba al escribir durante el guardado y no se avisaba de los pacientes afectados por un cambio.

**Pendiente**
- Volver a leer los datos al regresar a la app desde segundo plano está hecho, pero sin test automático.
- Si se borrara un hueco del borrador en el mismo instante en que se publica, podría quedar un menú con 13 huecos. No afecta a las alergias.

**Qué probar**
- Nutricionista: crear un alimento con un alérgeno y dos o tres platos; en una ficha con pauta, Menús, generar, bloquear un hueco, volver a generar, guardar y publicar.
- Añadir a esa ficha una alergia que choque con un plato publicado: debe salir el nombre del paciente.
- Paciente: Menú, Avui (con el aviso de la alergia) y Setmana, que empieza con las proteínas del menú.

## Fase 7. Cierre

**Plan**
- Migración: `notas_consulta`. En un push anterior al de las pantallas.
- Paciente: Notas para la consulta, desde Hoy y Evolución. Nutricionista: las ve y las marca como comentadas en el Resumen, que es la hoja para la visita.
- Nutricionista: exportar los datos de un paciente en JSON, desde Datos.
- Lecturas largas por páginas, para que el historial y la exportación no se corten en 1000 filas.
- Accesibilidad: teclado, foco, nombres accesibles, contraste y texto al 200 % en todas las pantallas. El repaso en Android e iPhone reales queda para el usuario.

**Decisiones**
- Las notas no se editan: el paciente las añade y las borra, y el nutricionista solo cambia la marca. Así nadie altera lo que ha escrito el otro.
- La exportación la hace el nutricionista. Sus notas privadas quedan fuera salvo que marque la casilla.
- No se exporta con cambios de la ficha sin guardar: el archivo lleva lo guardado.
- El archivo no lleva las invitaciones, el nombre y el idioma de la cuenta, el número de versión del tablero ni las fechas internas de creación, salvo la de las notas. Sí dice si incluye las notas privadas.

**Hecho:** todo lo del plan salvo el repaso en móviles reales. 268 tests, recorridos en navegador de las fases 2 a 7 y un repaso automático de accesibilidad (axe) de 23 pantallas a 360 px.

**Accesibilidad, corregido:** con el tabulador, el foco quedaba debajo de la barra inferior; Pauta, Medidas y Evolución se salían de la pantalla con el texto al 200 %; faltaba el título principal en los paneles de plato y alimento. axe no encuentra fallos de contraste, nombres ni etiquetas. Sus únicos avisos son controles que la barra inferior tapa en parte hasta que se desplaza la página.

**Revisión independiente:** ningún fallo grave ni fuga de datos; 3 medios y 11 menores. Corregidos los medios (la exportación se cortaba en 1000 filas en algunas lecturas, y el foco y el nombre de los botones al marcar notas) y los menores, salvo el que sigue.

**Pendiente**
- Con muchas notas sin comentar, el cumplimiento queda muy abajo en el Resumen del móvil. Se deja así: las notas van primero a propósito.
- Repaso en un Android y un iPhone reales.
- Antes de usar datos de personas reales: el apartado 8 de `PLAN.md`. Supabase gratuito no hace copias de seguridad automáticas.

**Qué probar**
- Paciente: Notes per a la consulta, desde Avui o Evolució. Añadir dos y borrar una.
- Nutricionista: Resum, marcar la nota como comentada. Dades, descargar el archivo con y sin notas privadas.
- En un Android y un iPhone:
  1. Instalar la app, abrirla desde el icono y comprobar que la sesión sigue iniciada al cerrarla y volver a abrirla.
  2. Avui: los botones + y −, y el teclado numérico en Cardio. La barra inferior no debe tapar nada ni chocar con la franja del iPhone.
  3. Setmana: mover una tarjeta tocando.
  4. Evolució: las gráficas, y tocar un punto.
  5. Sin conexión: apuntar algo, ver el aviso y reintentar al volver.
  6. El enlace de invitación, abierto desde WhatsApp o el correo.
  7. Con el texto del sistema al máximo, recorrer las cuatro secciones.

## Cambios tras las primeras pruebas (29/12/2026)

**Pedido por el usuario**
- Crear un ingrediente que no existe sin salir del plato.
- Que se entienda el «Generador» de menús.
- Poder editar un menú ya publicado.
- Que el paciente vea el histórico de menús.

**Decisiones**
- Al buscar un ingrediente sale «Crear «…»». Se abre un diálogo con los mismos datos que en Alimentos y, al guardarlo, queda en el plato y en el diccionario.
- El generador se llama ahora «Rellenar el menú automáticamente» y explica qué hace. «Fijo» pasa a «Mantener al rellenar». Se quita el número de propuesta: en su lugar, «Probar otra combinación» y «Volver a lo que había».
- Un menú publicado se corrige en el sitio (migración `20261230020000`), también si empezó hace semanas. Sustituye a la decisión de la fase 6 «Lo publicado no se edita». Vuelve a exigir la revisión y a comprobar las alergias, y la versión anterior no se guarda.
- Al corregir no se puede cambiar la fecha ni rellenar automáticamente, para no reemplazar por error lo que el paciente ya sigue.
- Si el paciente ya había apuntado un plato que se quita del menú, lo sigue viendo en esa comida.
- Si el paciente ya ha iniciado la semana, corregir el menú no mueve sus tarjetas de Hoy y Semana, porque puede haberlas recolocado. La pantalla lo avisa.
- Dos correcciones desde dispositivos distintos no se pisan: la segunda tiene que volver a abrir el menú.
- «Menús anteriores» enseña los que ya no valen, con sus fechas, y los que el nutricionista retiró.

**Pedido después**
- Que el paciente vea las cantidades de cada alimento en cada comida. Ya salían en Menú, pero solo si la pauta las tenía: con la plantilla, muchas quedan «sin definir». Ahora salen también en Hoy, se ven más, incluyen la verdura de cada comida y, si falta alguna en la pauta, se avisa al nutricionista en Menús con un enlace a Pauta. Sigue sin inventarse ninguna ni copiarse la de la otra comida.
- Que el día de hoy destaque en el menú: va entero en otro color, con la palabra «Avui».

**Revisión independiente** (de los cuatro primeros puntos): ningún fallo grave; 4 medios y 8 menores. Corregidos, salvo uno que se deja así: un menú archivado antes de empezar aparece en «Menús anteriores» como retirado, porque no se guarda cuándo se archivó. Las cantidades y el color del día se hicieron después y no han pasado por el revisor; sí por los tests y los recorridos.

**Qué probar**
- Plats: buscar un ingrediente que no exista y crearlo desde ahí.
- Menús de un paciente: rellenar uno nuevo automáticamente, y editar uno publicado.
- Si sale el aviso de cantidades que faltan, añadirlas en Pauta y mirar el menú como paciente.
- Paciente: Menú (día de hoy en otro color, cantidades y Menús anteriors) y Avui (cantidades debajo de cada comida).

**El paciente no veía las cantidades: causa.** No tenía ninguna pauta guardada. La pestaña Pauta sale rellena con la plantilla y parecía ya guardada.
- Pauta y Objetivos dicen «Todavía no se ha guardado: el paciente no ve nada de esto» hasta que se guardan, y avisan si lo guardado empieza la semana que viene.
- En Menús se avisa si un menú publicado no tiene pauta, con enlace para guardarla.
- El paciente ve arriba de Menú el botón «Ver la tabla de cantidades» y una tabla por alimento con comida y cena, que ahora incluye verdura y aceite. Si la pauta empieza más adelante, se le dice y la puede mirar ya.
- Con el texto al 200 % la tabla se desplaza dentro de su recuadro, sin mover la página.
- Comprobado con 277 tests y los recorridos de las pantallas. Sin revisión independiente.

## Menús: sin archivar (29/12/2026)
Pedido: quitar archivar; que se puedan editar, eliminar, despublicar y publicar.
- Migración `20261230030000`. Un menú está publicado o sin publicar. No transforma datos: los que estaban archivados salen como «Sin publicar» y el paciente deja de verlos en «Menús anteriores».
- «Publicar» desde la lista abre el menú con la revisión de alergias delante. A mano, por la API, sigue sin poderse.
- «Eliminar» pide confirmación y no se puede deshacer. Las comidas del paciente no se tocan.
- Se mantienen «Ver» y «Duplicar».
- Si el paciente tiene la app abierta y apunta un plato de un menú recién despublicado, la comida se guarda sin el nombre del plato.
- Si un menú ha cambiado en otro dispositivo, no se publica ni se elimina sin haber visto cómo está ahora.
- Comprobado: 283 tests, recorridos y revisión independiente (0 graves, 3 medios y 5 menores, corregidos).

## Cantidades: máximo o mínimo (29/12/2026)
Pedido: indicar al paciente si cada peso es máximo o mínimo. Todos son máximos, menos verdura y fruta.
- «máx» o «mín» en pequeño delante de cada cantidad: Menú, Hoy, menús anteriores, detalle de una comida y textos de desayuno y merienda (`src/dominio/topes.js`).
- La verdura pide solo el mínimo y el aceite solo el máximo; antes eran intervalos. Sin migración: de las pautas guardadas se enseña el número que vale, y el otro se vacía al volver a guardarlas.
- La fruta solo tiene cantidades en los textos de desayuno y merienda. Pauta enseña debajo de cada texto cómo lo verá el paciente.
- Los consejos son texto libre y no se marcan.
