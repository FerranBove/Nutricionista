# NutricionistaApp: diseño

## Idea
**El tablero de tarjetas con velcro, en digital.** Lo que se recuerda de la app son las tarjetas de proteína: cada una con su color y su dibujo, que se cogen y se colocan. Todo lo demás es sobrio para que destaquen.

De las apps de seguimiento de alimentación toma lo que la gente ya conoce: el día como pantalla principal, botones + grandes, progreso visible y barra inferior. No toma calorías, rankings ni rachas.

Carácter: práctico, claro, cercano. Se usa de pie en la cocina, con una mano y en diez segundos.

## Color

| Variable | Valor | Uso |
|---|---|---|
| `--fondo` | `#F6F5F9` | Fondo general |
| `--superficie` | `#FFFFFF` | Tarjetas y zonas activas |
| `--tinta` | `#2A1B33` | Texto |
| `--tinta-suave` | `#655A6E` | Texto secundario |
| `--linea` | `#DDD8E3` | Separadores decorativos |
| `--borde` | `#8C8296` | Bordes de campos y huecos vacíos |
| `--berenjena` | `#5B2A6F` | Color principal: botones, selección, foco |
| `--bien` | `#1F6B4A` | Conseguido, dentro |
| `--dia-actual` | `#E9DDF1` | Fondo del día de hoy en el menú, siempre con la palabra «Avui» |
| `--limite` | `#8A5200` | Al límite |
| `--superado` | `#A3263B` | Superado y errores |

Proteínas. Son fondos, siempre con texto `--tinta`:

| Categoría | Valor |
|---|---|
| Huevo | `#F6C945` |
| Carne blanca | `#F0B08C` |
| Carne roja | `#E58A93` |
| Pescado azul | `#7FB2E5` |
| Pescado blanco y marisco | `#BFD9E6` |
| Legumbre | `#B5CB7A` |
| Queso | `#F2A65A` |

- Sobre las tarjetas no se usa `--tinta-suave`: no llega a 4,5:1.
- Los colores de proteína se reservan para las proteínas.
- Nunca informar solo con color: siempre también con texto o icono.
- Solo tema claro en la primera versión.

## Tipografía
Una sola familia: **Atkinson Hyperlegible Next Variable**. Se eligió porque sus números y letras se distinguen muy bien de un vistazo.

- Título de pantalla: 28 px, 700
- Título de sección: 20 px, 700
- Texto: 16 px, 400, interlineado 1,5
- Texto secundario: 14 px, 400. Es el mínimo.
- Cifra de contador: 28 px, 700, con números tabulares

Usar `rem`. Los campos de formulario, a 16 px o más, para que iPhone no haga zoom.

## Forma y espacio
- Espaciado: 4, 8, 12, 16, 24, 32, 48 px.
- Radios según función: tarjeta de proteína 14 px, botones y campos 8 px, bloques de contenido 0.
- Las listas de contadores son **filas separadas por líneas**, no una tarjeta por fila.
- Sombra solo en la tarjeta que se está moviendo.
- Zonas táctiles de 48 × 48 px. Excepción: las cabeceras de las tablas del historial miden 48 px de alto, pero menos de ancho, porque siete columnas no caben a 360 px; hay otra vía, las vistas y las flechas. Respetar `safe-area-inset`.
- Todo alineado a la izquierda. Números de tablas a la derecha, salvo en el historial, centrados bajo su día.

## Pantallas clave

### Hoy (móvil)
```
                               (perfil)
Dimarts 29 de desembre            ‹  ›
dl  [dt]  dc  dj  dv  ds  dg

DINAR  ✓ Menjat
[ Carn blanca ✓ ]   (Desfés) (Corregeix)
SOPAR
[ Ou ]     (M'ho he menjat) (Altra cosa)

Verdura                    −   2   +
Portes 5 de 11 aquesta setmana
----------------------------------------
Fruita                     −   1   +
Fet avui
----------------------------------------
Cervesa, vi i refrescos    −   –   +
En queden 3 aquesta setmana
----------------------------------------
Cardio                        [ 45 ] min
1 de 4 dies

Avui · Setmana · Menú · Evolució
```
Los textos en mayúsculas del esquema son solo para leerlo mejor; en la app van en minúscula normal.

- Las flechas cambian de semana. Van junto a la fecha porque con los siete días no caben a 360 px. Margen lateral en móvil: 12 px, para que cada día mida 48 px.
- «–» significa sin apuntar. El 0 solo aparece si la persona lo indica.
- El botón − se ve desactivado si no hay nada que restar.
- Cardio es un solo campo de minutos, sin atajos; vacío si no hay nada apuntado.
- Los botones de comida son acciones («M'ho he menjat»). El estado («Menjat», con marca) va aparte, junto al título, y siempre se puede deshacer.

### Semana
- **Móvil:** 7 filas (días) por 2 columnas (comida y cena), para que quepa sin desplazar en horizontal. «Por colocar» queda fija encima de la barra inferior.
- **Ordenador:** 7 columnas por 2 filas, igual que el tablero físico.
- Hueco vacío: borde discontinuo y botón para colocar.
- Tarjeta comida: marca de verificación y dibujo atenuado, sin bajar el contraste del texto.
- Tarjeta seleccionada: borde berenjena de 3 px; los destinos posibles se señalan.

### Nutricionista
Más denso, orientado a teclado y tablas. Lista de pacientes a la izquierda y ficha a la derecha en ordenador. Mismos colores y componentes.

## Dibujos
- Siete iconos SVG propios para las proteínas: trazo de 2 px en `--tinta`, relleno plano, misma perspectiva.
- Originales: no copiar los de las tarjetas del nutricionista ni su logotipo.
- Resto de iconos: un único juego, solo donde ayuden.
- Icono de la app: una tarjeta ligeramente girada sobre fondo berenjena. Legible a 48 px.

## Movimiento
- La tarjeta se desplaza a su sitio en unos 180 ms. Es la única animación con protagonismo.
- El número del contador cambia sin animación.
- Respetar `prefers-reduced-motion`.

## Textos
- Catalán primero, tono cercano, de tú. Frases cortas.
- Informar sin juzgar. «Has passat el màxim d'aquesta setmana (3 de 2)», nunca «Has fallat».
- Sin rojo a pantalla completa, caras tristes, rachas ni felicitaciones exageradas.
- En Evolución, mostrar los cambios de peso con color neutro: subir o bajar no es bueno ni malo por sí mismo.
- Los botones dicen lo que hacen: «Publica el menú», no «Accepta».
- Pantallas vacías: decir qué falta y ofrecer el siguiente paso.
- Errores: qué ha pasado y cómo seguir. «No s'ha desat. Torna-ho a provar.»

## Evitar
- Verde con hojas, fotos de ensaladas y degradados.
- Fondo crema con letra de palo y acento terracota.
- Todo en tarjetas redondeadas idénticas con sombra gris.
- Etiquetas en mayúsculas sobre cada título.
- Emojis como iconos.

## Accesibilidad mínima
- Contraste 4,5:1 en texto y 3:1 en controles.
- Foco visible: 3 px berenjena con separación.
- El tablero se maneja entero con teclado y con lector de pantalla, sin arrastrar.
- Los contadores anuncian nombre y valor.
- Usable con el texto ampliado al 200 %.
- Lo que recibe el foco nunca queda tapado por la barra inferior.
- Si se quita o se mueve el elemento con el foco, el foco pasa al vecino o al título.
