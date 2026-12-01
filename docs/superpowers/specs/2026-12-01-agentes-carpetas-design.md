# Una carpeta por agente, editable desde el hub

Estado: aprobado · 2026-12-01

## Intención

Lauri quiere el sistema **bien modulado**: cada agente en su propia carpeta con su nombre y **todas** sus instrucciones adentro, y poder **verlas y editarlas desde el hub**. Por ahora alcanza con plantillas genéricas; el contenido real se completa después. Una pantalla "bonita" (historial visible, comparación de versiones) queda para más adelante.

## Objetivos

1. Carpeta `agentes/<nombre>/` para cada pieza: `buscador`, `vendedor`, `analista`, `agenda`, `orquestador`, `gateway`.
2. Todo lo que un agente con IA lee como instrucción vive en un archivo de su carpeta, incluidos los prompts que hoy están escritos en el código.
3. Los archivos son **la única fuente**: los agentes los leen cada vez que trabajan, así que un cambio rige en el próximo uso, sin reiniciar.
4. El hub muestra cada agente con sus archivos y permite editarlos y guardarlos.
5. Cada guardado conserva la versión anterior en `agentes/<nombre>/historial/`.

## No objetivos

- Pantalla de historial, comparación de versiones o "volver a una versión" (después).
- Cambiar el contenido de las instrucciones: los textos se mueven tal cual, **con una sola excepción** pedida por Lauri: el objetivo del Vendedor pasa de "vender" a **"conseguir la prueba gratis"** (ver abajo). El resto de los 8 cambios de la prueba gratis (Business.MD §7: `enviar_prueba`, `en_prueba`, check-in, traspaso, etc.) es otro trabajo.
- Sincronizar `agentes/buscador/` con la Mac (se documenta con `rsync`, sin código).
- Validar que un prompt editado "esté bien escrito".

## Antiobjetivos (sería un fracaso aunque funcione)

- Que el hub muestre algo distinto de lo que el agente usa de verdad.
- Que desde el hub se pueda leer o escribir cualquier archivo fuera de `agentes/<nombre>/*.md`.
- Que un guardado a medias deje un archivo vacío o cortado.

## Enfoques considerados

- **A. Archivos como única fuente (elegido).** Hub y agentes leen y escriben los `.md` de cada carpeta; la copia en la base deja de usarse; historial en archivos. Simple y coherente con "cada agente en su carpeta". Contra: el historial no se ve en el hub todavía.
- **B. La base como fuente y las carpetas como plantillas iniciales.** Ya tiene versiones, pero las carpetas quedan desactualizadas apenas se edita algo y el Buscador (en la Mac, sin base) no podría leer sus instrucciones.
- **C. Archivos más una copia de cada versión en la base.** Historial visible, pero dos fuentes que sincronizar y más código del que hace falta hoy.

Lauri eligió **A**.

## Estructura

```
agentes/
  buscador/
    ficha.md            qué hace, cuándo corre, qué ajustes usa
    instrucciones.md    ← content/buscador-instrucciones.md
    consultas.md        ← content/buscador-consultas.md
  vendedor/
    ficha.md
    conversacion.md     prompt principal (hoy buildSystemPrompt en decision.ts), con sus reglas de acciones
    mensaje-libre.md    prompt para redactar texto suelto (hoy buildTextPrompt)
    apertura-prompt.md  prompt del primer mensaje (hoy en vendedor.ts startConversation)
    respuesta-lauri.md  instrucción para transmitir una respuesta de Lauri (hoy en vendedor.ts)
    seguimiento.md      instrucción del seguimiento por no respuesta (hoy en vendedor.ts)
    manual-ventas.md    ← content/manual-ventas.md
    producto.md         ← content/producto-crm.md
    estilo.md           ← content/estilo.md
    apertura.md         ← content/apertura.md (plantilla inicial de la apertura, ver más abajo)
  analista/
    ficha.md
    propuesta-apertura.md  prompt de la nueva apertura (hoy en analysis.ts)
    mejora-manual.md       prompt de la mejora del manual (hoy en analysis.ts)
  agenda/ficha.md
  orquestador/ficha.md
  gateway/ficha.md
  <nombre>/historial/   versiones anteriores, creada al primer guardado (ignorada por git)
```

`content/` desaparece. Las fichas son plantillas genéricas armadas con lo que dice `Business.MD` Parte 1 (idea, función, cuándo actúa, ajustes del `.env`).

### Variables en los prompts

Los prompts que hoy se arman en el código pasan a ser texto con variables entre llaves, que el código reemplaza al usarlos: `{ownerName}`, `{estilo}`, `{manual}`, `{producto}`, `{faq}`, `{ficha}`, `{hoy}`, `{horarios}`, `{pregunta}`, `{respuesta}`, etc. Se reemplazan solo las variables conocidas de cada prompt; cualquier otra llave queda tal cual (así `{nombre}` de la apertura y `{ciudad}` del Buscador siguen funcionando como hoy). Cada archivo empieza con un comentario HTML que lista sus variables y, en `conversacion.md`, advierte que los nombres de las acciones (`responder`, `escalar_pregunta`, …) no se pueden cambiar porque el código los espera. Los comentarios HTML se quitan antes de mandar el prompt al modelo.

## Cómo leen los agentes

- Un módulo nuevo (`src/agentes.ts`) con:
  - `leerArchivo(agente, archivo)`: lee el `.md` en cada llamada (sin caché) y quita los comentarios HTML.
  - `listarAgentes()` / `listarArchivos(agente)`: para el hub.
  - `guardarArchivo(agente, archivo, texto)`: copia la versión actual a `historial/<archivo>.<fecha-hora>.md` y escribe la nueva de forma atómica (archivo temporal + `rename`).
  - Validación: `agente` en la lista fija de seis nombres; `archivo` con forma `^[a-z0-9-]+\.md$` y que **ya exista** en la carpeta (el hub no crea ni borra archivos).
- **Vendedor:** `loadKnowledge` deja de leer la base y lee `manual-ventas.md`, `producto.md` y `estilo.md` de la carpeta; las FAQ siguen en la base (son datos que se acumulan con las respuestas de Lauri). Los prompts salen de los archivos de arriba con sus variables.
- **Analista:** sus dos prompts salen de su carpeta. Al aprobar una mejora del manual, `approveProposal` llama a `guardarArchivo('vendedor', 'manual-ventas.md', …)`, así queda en el archivo y con historial.
- **Buscador:** lee `agentes/buscador/instrucciones.md` y `consultas.md`. Se mantienen sus respaldos actuales en el código por si falta el archivo.
- Si falta un archivo obligatorio del Vendedor o del Analista, el agente falla con un error claro que nombra el archivo (no inventa un prompt).

### Objetivo del Vendedor

En los prompts del Vendedor (`conversacion.md`, `mensaje-libre.md`, `apertura-prompt.md`) el objetivo deja de ser vender: "Tu objetivo es vender; la reunión es opcional…" pasa a "Tu objetivo es conseguir que la persona empiece la prueba gratis de PsycoPy; la reunión es opcional, solo si la persona la quiere.", y "para venderles un CRM" pasa a "para que prueben gratis un CRM". No se agregan acciones ni estados nuevos: si la persona acepta probar, por ahora usa `listo_para_cerrar` (traspaso a Lauri), como hoy.

### La apertura (decisión de Claude, aprobada)

Las aperturas son variantes con estadísticas en la base (prueba A/B activa contra candidata). Editar el texto de una variante en uso arruinaría sus números, así que:
- `agentes/vendedor/apertura.md` sigue siendo solo la plantilla con la que se crea la primera variante.
- La página del Vendedor en el hub muestra, además de sus archivos, las variantes activa y candidata **solo para leer**, con un enlace a `/mejoras`, donde ya se gestionan.

### La base

- `seedKnowledge` deja de copiar los manuales; solo crea la primera variante de apertura desde `agentes/vendedor/apertura.md`.
- La tabla `manual_versions` queda en el esquema sin usarse (no se borra nada). `pipeline.tsx`, que hoy muestra el tamaño de cada manual desde esa tabla, pasa a leerlo de los archivos.

## Hub

- Enlace nuevo "Agentes" en la navegación.
- `GET /agentes`: lista de los seis agentes; por cada uno, su nombre, la primera línea de su ficha y cuántos archivos tiene.
- `GET /agentes/:nombre`: un bloque por archivo, con el nombre, la fecha de última modificación, un `textarea` con el contenido y un botón **Guardar**. En el Vendedor, también las variantes de apertura (solo lectura).
- `POST /agentes/:nombre/:archivo`: guarda con `guardarArchivo`, protegido con la misma contraseña y el mismo CSRF que el resto del hub, y vuelve a la página con un aviso "Guardado".
- Estilo: el sistema visual actual del hub (Kairos), sin nada nuevo.

## Docker y documentación

- `docker-compose.yml`: `./agentes:/app/agentes` en `worker` (escribe al aprobar mejoras) y en `hub` (escribe al guardar), ambos con escritura. Se quita el montaje de `content`.
- `Dockerfile`: `COPY agentes ./agentes` y `chown` para `node`. En el servidor, la carpeta `agentes/` del host tiene que pertenecer al usuario 1000 (se documenta).
- `config.ts`: `CONTENT_DIR` pasa a ser `AGENTES_DIR` (por defecto `agentes`).
- `.gitignore`: `agentes/*/historial/`.
- Se actualizan las rutas en `README.md`, `CONFIGURACION.md`, `Business.MD` y `src/agents/buscador/README.md`, más una nota: si editás el Buscador en el hub del servidor, sumá `agentes/buscador/` al `rsync` hacia la Mac.

## Pruebas

- `src/agentes.ts`: lectura, guardado con historial, escritura atómica y rechazo de nombres inválidos (`../`, archivos inexistentes, agentes fuera de la lista).
- Hub: listar, ver y guardar; rechazo sin CSRF o con un archivo inválido.
- Vendedor y Analista: los prompts salen de los archivos con las variables reemplazadas; aprobar una mejora del manual escribe el archivo.
- Se actualizan los tests existentes que usaban `content/` o `manual_versions` (`repo`, `learning`, `buscador-*`, `vendedor`, `pipeline`, `hub`).
- Los tests corren contra una carpeta temporal, nunca contra `agentes/` del repo.

## Lo que queda a criterio de quien implemente

- Nombres exactos de funciones y variables de los prompts, y el formato de la fecha en el historial.
- La redacción de las fichas genéricas.
- El detalle visual de las páginas, dentro del sistema actual del hub.
