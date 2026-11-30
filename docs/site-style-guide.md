# El Índice — la guía de estilo del sitio público

La landing (`/`) y el acceso (`/login`) mandan en el diseño de Lumen. El
panel de la aplicación usa la misma paleta, las mismas tipografías y las
mismas esquinas: hay **un solo diseño** en el producto, el de «El Índice».
Este documento explica cómo se construye, para que nadie tenga que adivinar
por qué un botón tiene el borde que tiene.

## Los tokens

Viven en `frontend/src/styles.css`, en `:root` y en `.dark`. El sitio público y
el panel los comparten: no hay dos paletas ni dos juegos de variables. Lo que
sí es particular del sitio vive en `frontend/src/features/site/site.css`, dentro
de la clase de ámbito `.idx-site` (la retícula del cuaderno y la medida de las
columnas).

| Token | Valor | Para qué |
| --- | --- | --- |
| `--bg` | `#FCFCFD` | Fondo de página |
| `--paper` | `#F3F4F7` | Bandas alternas, cabeceras de tabla |
| `--paper-2` | `#EAECF1` | Chips neutros, zonas inertes |
| `--ink` | `#0A0D13` | Títulos y texto principal |
| `--ink-2` | `#565E6E` | Texto secundario |
| `--ink-3` | `#8B93A3` | Etiquetas, unidades, metadatos |
| `--line` | `#DFE3EA` | Separadores |
| `--line-2` | `#C6CCD8` | Bordes de control, chips |
| `--brand` | `#1A4CF0` | El único color de marca (`#4C7BFF` en oscuro) |
| `--brand-soft` | `rgba(26,76,240,.08)` | Fondo de la fila al pasar el cursor |
| `--head-bg` | `#0A0D13` | La banda oscura de la cabecera de las tablas |
| `--radius` | `0.375rem` | El radio de los controles rectangulares |
| `--maxw` | `1220px` | El ancho del contenido |

El tema oscuro es una **preferencia personal**: vive en `localStorage`
(`lumen-theme`), la clase `.dark` se pone en `<html>` y los tokens cambian de
valor. El sitio y el panel la respetan por igual.

El tema de Tailwind los expone como utilidades (`src/styles.css`):

```css
@theme inline {
  --color-paper: var(--paper);
  --color-ink: var(--ink);
  --color-brand: var(--brand);
  --radius-idx: 4px;
}
```

`bg-paper`, `text-ink`, `border-line`, `bg-brand`, `rounded-idx`. El panel usa
además `surface-card` (la tarjeta sin sombra), `table-head-band` (la banda
oscura de la cabecera) y `code-cell` (las referencias en monoespaciada).

## Las piezas del panel

Todo lo que se dibuja en el panel se arma con las piezas de
`frontend/src/components/ui-kit.tsx`. Son las mismas para los cuatro roles:
la vista del docente habla el mismo idioma que la de la plataforma y la del
administrador.

| Pieza | Qué es |
| --- | --- |
| `PageHeader` | El título de la vista, su bajada y la acción de la pantalla (una sola). |
| `StatCard` | La cifra: la etiqueta, el número, su explicación y **la línea de color al pie** que la marca. |
| `MiniStat` | La cifra corta dentro de una tarjeta: el icono, la línea y su explicación. |
| `SectionCard` | La tarjeta: cabecera con título y bajada, cuerpo y acciones a la derecha. |
| `Callout` | La nota que se queda dentro de una tarjeta (info, éxito, aviso, peligro). |
| `RowList` / `RowLine` | Las filas de una lista dentro de una tarjeta: la línea, su explicación y lo que va a la derecha. |
| `Chip` / `StatusPill` | El estado: un punto y la palabra, nunca el color solo. |
| `Toolbar` / `SearchField` | La barra de una tabla: la búsqueda, los filtros y el contador. |
| `SegmentedControl` | El interruptor de estados de una tabla, con la cuenta de cada uno. |
| `PanelTable` | La tabla: cabecera de tinta, `caption`, `th scope` y, en móvil, una ficha por fila. |
| `Pagination` | El pie de una lista larga. |
| `EmptyState` / `EmptyHint` | La lista vacía: el icono, la causa y la salida. |
| `ActionList` | Los atajos de una pantalla. |
| `LinkAction` | El enlace que abre otra vista desde una fila. |
| `ModuleHead` | La cabeza de un módulo de creación: la nota que lo nombra, el título y las dos acciones que lo cierran. |
| `Button` con `to` | El botón que en realidad es un enlace: abre otra vista y no ejecuta nada. |

La **línea de color al pie de la tarjeta de cifras** es lo que distingue una
cifra de otra antes de leerla: es el acento de la figura (marca, verde,
ámbar o tinta) y por eso cambia con el tono del tema oscuro.

La retícula, la paleta y la tipografía no se tocan al armar una vista nueva:
se pide en `styles.css` y en `site.css`, y se compone con estas piezas.

## Los módulos de creación

Crear contenido —una tarea, una evaluación— **no es un diálogo**: es una
página propia, con su dirección, para que el docente pueda volver a ella y
para que el trabajo que escribe no quepa en una caja modal.

El módulo tiene tres columnas, en este orden:

1. **Los datos** — título, curso, fecha límite, material.
2. **Lo que ve el estudiante** — la vista previa, en vivo, mientras escribe.
3. **El editor** — las consignas y los criterios.

La columna del medio es la razón del módulo: el docente lee la tarea como la
va a leer el estudiante, sin salir de la pantalla. En pantallas angostas la
vista previa baja debajo de las otras dos.

Cada módulo de creación se apoya en `ModuleHead` y en las piezas de archivo
(`FileDrop` y `FileChip`, en
`frontend/src/features/teacher/activities/file-pieces.tsx`).

La tarea guarda **consignas y criterios** en la descripción, separados por un
título (`Criterios de evaluación`). `features/teacher/task-content.ts` es el
único lugar que sabe dónde está la costura: el que escribe y el que lee
usan la misma función.

## La hoja de revisión

Calificar no es una tabla: es una **hoja**. Cuando el docente abre "Ver" en la
lista de tareas o de evaluaciones, se abre una hoja ancha
(`features/teacher/activities/review-sheet.tsx`) con dos cosas:

1. **La barra de estudiantes**, agrupados por estado (por calificar, ya
   calificadas, sin entregar), con el estudiante que se está leyendo marcado.
2. **Lo que respondió el estudiante**, al lado de **lo que era verdad**: la
   respuesta va en un bloque, la clave en otro, y la pregunta dice si quedó
   correcta, incorrecta o sin responder.

La hoja se lee de dos en dos preguntas, como se lee una hoja de papel: una
pregunta, su respuesta y la verdad, antes de la siguiente. El paginador es de
estudiantes y de preguntas, y cada estudiante recuerda en qué página quedó.

**El pie de la hoja califica.** En la lista hay **una sola acción por fila**:
"Calificar N" cuando hay entregas esperando nota, "Ver" cuando no la hay. Las
dos abren la misma hoja, así que no tiene sentido ofrecer dos botones que
hacen lo mismo. En el pie de la hoja está *Calificar a {estudiante}* (o *Editar la
nota de*), que abre la nota y el comentario. En una tarea es un número y un
comentario; en una evaluación son los puntos de cada respuesta abierta, porque
las de opción múltiple y las de verdadero o falso ya las corrigió el servidor
contra las claves.

Una evaluación **sin preguntas abiertas** también se puede calificar: el
servidor ya corrigió las cerradas, y lo que el docente hace es cerrar el
intento con ese resultado. La hoja se queda en el estudiante recién calificado,
para que lea la nota que acaba de asignar antes de pasar al siguiente.

## Los mensajes

El módulo de mensajes (`components/chat-panel.tsx`) es el hilo de una
conversación: la lista de las conversaciones a la izquierda, el hilo a la
derecha, y el pie que escribe.

- **El hilo se lee como un chat**: el mensaje más antiguo arriba y el más
  reciente abajo, pegado al campo de escritura. El servidor manda los
  mensajes al revés (el más reciente primero, como toda lista de cosas
  nuevas), y el panel los da vuelta.
- **El campo de escritura es un cuadro que crece**, no una línea: un mensaje
  no siempre cabe en una línea.
- **La lista de contactos dice con quién se habla**: el docente ve la materia
  que dicta cada colega, y el estudiante ve a sus docentes y a sus
  compañeros de clase.

**Un mensaje que el docente escribe a la administración del colegio también
llega al escritorio de soporte** ("Soporte y auditoría" del rol plataforma):
el equipo de Lumen es quien responde, y lo hace en el hilo del caso que el
mensaje abre. Lo que el equipo responde allí **vuelve a la conversación**,
así que el docente lo lee en "Mensajes".

## El material y los archivos

Un archivo se muestra siempre con la misma fila (`features/files/file-attachment.tsx`):
su tipo en una casilla, su nombre y tres acciones —**Leer** (el texto de un
.txt, un .md o un .csv, dentro de la app), **Abrir** (un PDF o una imagen, en
otra pestaña) y **Descargar** (a la computadora, con su nombre).

El material que el docente adjunta a una tarea **viaja con la tarea**: lo ve
todo el curso, junto a las consignas, y el docente lo vuelve a leer en la hoja
de revisión ("Material que le entregaste"). Es la hoja con los ejercicios: un
PDF, un documento o un texto.

Antes de publicar, el archivo todavía está en el navegador del docente, y
"Vista del estudiante" lo muestra como lo verá el estudiante: el texto leído
dentro de la app, el PDF dibujado en la página con el enlace para abrirlo en
otra pestaña, y el nombre del documento cuando su formato no se puede dibujar
(`features/files/local-file.tsx`).

**El estudiante entrega un archivo, no solo texto plano**: hay materias donde
les piden cargar la tarea hecha o varios ejercicios. La entrega puede llevar
un archivo (PDF, DOCX, imagen o texto, hasta 50 MB), y el comentario de texto
es opcional. Lo que el estudiante entrega como archivo lo ve el docente en la
hoja de revisión, con la misma fila de archivo.

## Las fórmulas

Un enunciado de matemáticas se escribe en LaTeX dentro del texto
(`features/math/`): `$...$` para una fórmula en la línea y `$$...$$` para una
fórmula aparte. KaTeX la dibuja. El texto que no es fórmula sigue siendo texto.

```
¿Cuál es el resultado de $\frac{1}{2} + \frac{1}{4}$?
```

## El contenido nuevo

Crear contenido para una materia **sí es un diálogo**
(`features/teacher/activities/new-content-dialog.tsx`): es una pieza corta —
un título, un tipo y un recurso—, no un módulo. El tipo elige el campo:
enlace (URL), texto (cuerpo) o archivo (se adjunta). Un archivo se sube al
material del curso, de modo que el contenido queda disponible para el curso y
no solo en el navegador del docente.

## La grilla de calificaciones

La grilla (`features/teacher/grade-grid.tsx`) tiene una fila por estudiante y
tres cosas sobre su trabajo:

- **Actividades**: cuántas de las tareas y evaluaciones de la materia ya tienen
  nota, y cuántas faltan;
- **Promedio**: el promedio de lo calificado, en la escala colombiana (0 a 5),
  para poder compararlo con la nota del periodo;
- **Nota del periodo**: la nota que el docente registra y que es la que se
  publica. Se guarda al salir del campo.

La nota del periodo no es lo mismo que el promedio: el promedio sale del
trabajo, la nota es la decisión del docente.

## Las listas y su paginación

Las listas del panel se cortan siempre igual: **diez filas por página**, con
el pie que dice cuántas hay (`Mostrando 1–10 de 37`) y los botones para
moverse. Es el mismo corte de las listas del administrador y de la
plataforma, y el pie se esconde solo cuando todo cabe en una página.

La lista del docente se corta en el navegador (`features/teacher/use-paginated.ts`),
porque el servidor le manda la lista entera; las del administrador se cortan
en el servidor.

Las tablas del panel se dibujan siempre con `PanelTable`: cabecera de tinta,
`<caption>`, `<th scope="col">` y, en móvil, una ficha por fila.

## La retícula

La página lleva un cuaderno muy tenue detrás de todo, fijo y sin capturar el
puntero. Vive en `.idx-site::before`, no en `body::before`: el panel no la
pide y no debe pagar por ella.

## Las reglas

- **Botones rectangulares**, radio del diseño. Tres variantes: sólido tinta
  (`solid`), contorno (`outline`) y acento azul (`accent`). **Una sola
  acción primaria por pantalla.**
- **Tipografía:** Space Grotesk para el texto, IBM Plex Mono para las
  etiquetas, las referencias y las cifras. Los títulos llevan
  `letter-spacing` negativo.
- **Kicker de sección:** monoespaciada, versalitas, con el identificador del
  índice (`IDX-001`) y una línea que se estira hasta el borde.
- **Tablas:** cabecera en tinta con texto blanco (la clase `table-head-band`),
  filas con `hover` en `--brand-soft`, bordes hairline, `<caption>` y
  `<th scope="col">`. Es el mismo patrón en el sitio y en el panel.
- **Marcas de corte:** los paneles tipo spec llevan una L de 14 px en
  `--accent` al 50 % en dos esquinas opuestas.
- **Sin sombras difusas:** las superficies se separan por borde.
- **Sin degradados decorativos:** el único color de marca es el azul.

## El contenido

Todo el texto visible de la landing sale de `GET /v1/public/site`. La fila de
`site_content` con la clave `landing` guarda el copy y las cifras; el
catálogo de material vive en `materials` y `material_schools`, y lo administra
el rol de plataforma desde `/super/catalogo`.

El copy de la landing lo escribe una migración
(`backend/migrations/20261126010000_landing_copy.sql`), no la semilla: así
una base nueva y una base que ya existe muestran la misma página. Los
bloques que no se publican **no están en el copy**: la página dibuja la
cobertura por tamaño de colegio solo cuando el copy la trae, de modo que
volver a publicarla no necesita un redespliegue.

El frontend no tiene constantes de contenido: `src/features/site/types.ts`
describe el contrato y los componentes renderizan lo que llega. Cuando el
equipo de plataforma edita la fila, la página cambia sin redesplegar.

**Los nombres de los colegios del catálogo son una decisión de publicación.**
No se sacan de la tabla de tenants: se escriben a mano, uno por uno, para que
publicar un cliente sea siempre un acto explícito. La pantalla de acceso
muestra filas de ejemplo (`Colegio Alfa`, `Colegio Beta`…), nunca clientes
reales.

**El acceso no tiene puerta de registro.** Nadie se registra solo: el colegio
habla con el equipo de plataforma y el equipo da de alta el colegio desde
`POST /v1/platform/schools`, con un enlace de activación para el
administrador. La pantalla de acceso ofrece, como mucho, escribir al equipo.

## Los iconos

SVG en línea, sin emoji. El logo es un `<svg aria-hidden="true">` y la marca
viaja como texto al lado. Los ficheros de `public/` (favicon, imagen de
compartir) se generan con scripts:

```bash
npm run favicon   # el icono del panel
npm run icons     # el sol del sitio público
npm run og        # la imagen de compartir (1200x630)
```

## Accesibilidad

- El primer elemento enfocable de la landing es el enlace de salto.
- Todos los controles tienen foco visible (`focus-visible` con el azul de
  acento).
- Los estados del catálogo se distinguen **por texto**, no solo por color.
- Los errores del formulario se anuncian con `aria-live="polite"` y se
  asocian al campo con `aria-describedby`.
- Las preguntas son `<details>` nativos: funcionan con el teclado sin una
  línea de JavaScript.
- `prefers-reduced-motion` desactiva las transiciones del sitio y del panel.
- El foco es visible en toda la aplicación (`focus-visible` con el azul de
  marca), también en el menú de usuario, que responde a las flechas.

## Responsive

| Ancho | Qué pasa |
| --- | --- |
| ≥ 1200 px | La tabla del índice muestra las cinco columnas |
| 1024–1199 px | Igual, con menos aire; el hero pasa a una columna si no cabe |
| 768–1023 px | La tabla oculta «Área» y «Estado»; el estado viaja bajo el título |
| < 768 px | La tabla se convierte en fichas apiladas; la navegación colapsa |

**Nunca hay scroll horizontal**, desde 320 px. Hay una prueba end to end que
lo comprueba.

## La tipografía

Space Grotesk e IBM Plex Mono se auto-alojan (`@fontsource`), solo el
subconjunto latino, con `font-display: swap`. La landing no depende de un CDN.
