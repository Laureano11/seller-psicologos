# Una carpeta por agente, editable desde el hub — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Mover todas las instrucciones de los agentes a `agentes/<nombre>/*.md`, hacer que los agentes las lean de ahí en cada uso y poder verlas y editarlas desde el hub.

**Architecture:** Un módulo `src/agentes.ts` es la única puerta a los archivos (leer, listar, guardar con historial y escritura atómica, rellenar variables). Vendedor, Analista y Buscador leen por él; el hub suma `/agentes` y `/agentes/:nombre` con un formulario por archivo. La tabla `manual_versions` deja de usarse.

**Tech Stack:** TypeScript (ESM, `tsx`), Hono + JSX para el hub, Vitest, Postgres (pg-mem en tests), Docker Compose.

**Spec:** `docs/superpowers/specs/2026-12-01-agentes-carpetas-design.md`

## Global Constraints

- Los seis agentes, en este orden: `buscador`, `vendedor`, `analista`, `agenda`, `orquestador`, `gateway`.
- Nombre de archivo editable: `^[a-z0-9-]+\.md$` y que ya exista en `agentes/<nombre>/`. El hub no crea ni borra archivos.
- Historial: antes de cada guardado, la versión actual se copia a `agentes/<nombre>/historial/<archivo-sin-.md>.<ISO con : y . cambiados por ->.md`. `agentes/*/historial/` va en `.gitignore`.
- Escritura atómica: archivo temporal en la misma carpeta + `renameSync`.
- Los comentarios HTML (`<!-- … -->`) se quitan antes de mandar un prompt al modelo; el hub muestra y guarda el archivo crudo.
- Variables `{nombre}` entre llaves: se reemplazan solo las claves pasadas; el resto queda tal cual; los valores insertados no se vuelven a escanear.
- Los textos se mueven tal cual, salvo el objetivo del Vendedor: "Tu objetivo es vender; la reunión es opcional, solo si la persona la quiere." → "Tu objetivo es conseguir que la persona empiece la prueba gratis de PsycoPy; la reunión es opcional, solo si la persona la quiere." y "para venderles un CRM" → "para que prueben gratis un CRM".
- Config: `CONTENT_DIR`/`contentDir` pasa a `AGENTES_DIR`/`agentesDir`, por defecto `agentes`.
- Los tests nunca escriben en `agentes/` del repo: copian la carpeta a un temporal (helper de la Tarea 1).
- Baseline: `npx vitest run` → 18 archivos, 201 tests en verde. Cada tarea termina con la suite entera en verde.

## Review Focus

1. Un `textarea` del navegador manda `\r\n`: el archivo guardado tiene solo `\n`.
2. Guardar un texto vacío o solo espacios: se rechaza con un error visible y el archivo queda igual (sin entrada en el historial).
3. Nombres maliciosos o inválidos (`..%2Fpackage.json`, `historial`, `ficha.MD`, un archivo que no existe, un agente fuera de la lista): 404, nada escrito.
4. Contenido con `</textarea><script>` se muestra escapado en la página del agente.
5. Un valor con llaves (por ejemplo una respuesta de Lauri que dice `{estilo}`) se inserta literal, sin ser reemplazado.

---

### Task 1: Módulo `src/agentes.ts`

**Files:**
- Create: `src/agentes.ts`
- Create: `tests/helpers/agentes.ts`
- Test: `tests/agentes.test.ts`

**Interfaces:**
- Produces (en `src/agentes.ts`):
  - `export const AGENTES = ['buscador','vendedor','analista','agenda','orquestador','gateway'] as const; export type Agente = typeof AGENTES[number];`
  - `export function esAgente(x: string): x is Agente`
  - `export class ArchivoInvalidoError extends Error` (agente fuera de lista, nombre inválido o inexistente)
  - `export class ArchivoFaltanteError extends Error` — mensaje contiene `agentes/<agente>/<archivo>`
  - `export function leerCrudo(dir: string, agente: Agente, archivo: string): string` — texto tal cual; lanza `ArchivoFaltanteError` si no existe.
  - `export function leerArchivo(dir: string, agente: Agente, archivo: string): string` — `leerCrudo` sin comentarios HTML y con `trim()`.
  - `export function listarArchivos(dir: string, agente: Agente): { archivo: string; modificado: Date; caracteres: number }[]` — solo `.md` del primer nivel (no `historial/`), `ficha.md` primero y el resto alfabético; carpeta inexistente → `[]`.
  - `export function guardarArchivo(dir: string, agente: Agente, archivo: string, texto: string, now?: Date): void` — valida (lanza `ArchivoInvalidoError`), normaliza `\r\n`→`\n`, rechaza vacío/espacios con `ArchivoInvalidoError('No se puede guardar un archivo vacío')`, copia al historial y escribe atómico.
  - `export function rellenar(plantilla: string, vars: Record<string, string>): string` — un solo `replace(/\{(\w+)\}/g, …)`.
- Produces (en `tests/helpers/agentes.ts`): `export function copiaAgentes(): string` — `cpSync('agentes', tmp, { recursive: true })` y devuelve el temporal. Hasta la Tarea 2 la carpeta `agentes/` no existe: el helper crea un temporal vacío si no hay origen.

- [ ] **Step 1: Escribir `tests/agentes.test.ts`** con una carpeta temporal armada a mano (`vendedor/ficha.md`, `vendedor/estilo.md`):
  - `leerArchivo quita comentarios y espacios` → `'<!-- x -->\nHola\n'` da `'Hola'`.
  - `leerArchivo de un archivo que no existe lanza ArchivoFaltanteError con la ruta` → `toThrow('agentes/vendedor/nada.md')`.
  - `listarArchivos pone ficha.md primero e ignora historial/` → `['ficha.md','estilo.md']` aunque exista `historial/estilo.2026….md`.
  - `guardarArchivo guarda, normaliza CRLF y copia la versión anterior` → contenido `'a\nb'` tras guardar `'a\r\nb'`; `historial/` tiene un archivo con el texto viejo; nombre empieza con `estilo.2026-12-01T`.
  - `guardarArchivo rechaza vacío sin tocar nada` → `'  \n'` lanza `ArchivoInvalidoError`; texto igual; no existe `historial/`.
  - `guardarArchivo rechaza nombres inválidos` → `'../x.md'`, `'historial'`, `'ficha.MD'`, `'nuevo.md'` (no existe) y agente `'otro'` lanzan `ArchivoInvalidoError`; nada escrito.
  - `rellenar reemplaza solo claves conocidas y no reescanea valores` → `rellenar('{a} {nombre}', { a: '{nombre}' })` da `'{nombre} {nombre}'` y `rellenar('{a}{b}', { a: '{b}', b: 'X' })` da `'{b}X'`.
- [ ] **Step 2:** `npx vitest run tests/agentes.test.ts` → FAIL (módulo inexistente).
- [ ] **Step 3:** Implementar `src/agentes.ts` y `tests/helpers/agentes.ts` según Interfaces (`node:fs` sincrónico).
- [ ] **Step 4:** `npx vitest run` → todo en verde (201 + nuevos).
- [ ] **Step 5:** Commit `feat(agentes): módulo para leer, listar y guardar instrucciones con historial`.

---

### Task 2: Carpetas `agentes/`, config, Docker y Buscador

**Files:**
- Move (`git mv`): `content/buscador-instrucciones.md`→`agentes/buscador/instrucciones.md`, `content/buscador-consultas.md`→`agentes/buscador/consultas.md`, `content/manual-ventas.md`→`agentes/vendedor/manual-ventas.md`, `content/producto-crm.md`→`agentes/vendedor/producto.md`, `content/estilo.md`→`agentes/vendedor/estilo.md`, `content/apertura.md`→`agentes/vendedor/apertura.md`. Borrar `content/`.
- Create: `agentes/<cada uno>/ficha.md` (6 fichas).
- Create: `agentes/vendedor/{conversacion,mensaje-libre,apertura-prompt,respuesta-lauri,seguimiento}.md`, `agentes/analista/{propuesta-apertura,mejora-manual}.md` (los usan las Tareas 3 y 4; se crean acá para que la estructura quede completa).
- Modify: `src/config.ts:28,99`, `src/buscador.ts:52`, `src/agents/buscador/corrida.ts:19,49-50`, `src/agents/buscador/extract.ts:65-80`, `Dockerfile`, `docker-compose.yml`, `.gitignore`
- Test: `tests/buscador-extract.test.ts`, `tests/buscador-corrida.test.ts`, `tests/config.test.ts`

**Interfaces:**
- Consumes: `leerCrudo`, `Agente` (Tarea 1).
- Produces: `Config.agentesDir: string`; `loadInstructions(agentesDir: string): string` y `loadQueries(agentesDir: string): string[]` leen `agentesDir/buscador/instrucciones.md` y `consultas.md` (mismos respaldos `DEFAULT_*` si faltan); `CorridaDeps.agentesDir` reemplaza `contentDir`.
- Produces (contenido de los prompts nuevos, con un comentario HTML al principio que lista sus variables):
  - `conversacion.md`: el texto de `buildSystemPrompt` (`src/agents/vendedor/decision.ts:57-81`) con `{ownerName}`, `{estilo}`, `{manual}`, `{producto}`, `{faq}`, `{ficha}` y `{hoy}{horarios}` donde hoy está `${hoy}${slots}`; con el objetivo nuevo (Global Constraints). El comentario advierte que los nombres de las acciones no se pueden cambiar.
  - `mensaje-libre.md`: el texto de `buildTextPrompt` (`decision.ts:32-46`) con `{ownerName}`, `{estilo}`, `{producto}`, `{faq}`, `{ficha}`; "para que prueben gratis un CRM".
  - `apertura-prompt.md`: `Sos {ownerName} y escribís el primer mensaje de WhatsApp a un psicólogo para que pruebe gratis un CRM.\n\nESTILO:\n{estilo}\n\nFicha del prospecto:\n{ficha}\n\nPlantilla de apertura (adaptala a la persona, manteniendo la idea):\n{plantilla}` (la ficha y la plantilla pasan del mensaje de usuario al prompt; el mensaje de usuario queda "Escribí solo el mensaje.").
  - `respuesta-lauri.md`: `[Instrucción interna] {ownerName} respondió tu consulta "{pregunta}": "{respuesta}". Redactá la respuesta para el prospecto, en el estilo de {ownerName}. Solo el mensaje.`
  - `seguimiento.md`: `[Instrucción interna] No respondió. Escribí un seguimiento muy breve, amable y sin presionar. Solo el mensaje.`
  - `propuesta-apertura.md`: el `system` de `src/learning/analysis.ts:71-74` con `{manual}` y `{estilo}`.
  - `mejora-manual.md`: el `system` de `analysis.ts:103-105`.
  - Fichas: título, idea, función, cuándo actúa, ajustes del `.env` que usa, tomados de `Business.MD` Parte 1 (marcadas como plantilla genérica).

- [ ] **Step 1:** Actualizar tests: en `buscador-extract.test.ts` los archivos se escriben en `<tmp>/buscador/instrucciones.md` y `consultas.md`, y el test "los archivos de content/ coinciden con los defaults" pasa a leer `'agentes'` (`los archivos de agentes/buscador/ coinciden con los defaults`); en `buscador-corrida.test.ts` `contentDir` → `agentesDir`; en `config.test.ts`, `agentesDir` por defecto es `'agentes'` y `AGENTES_DIR=/x` da `'/x'`.
- [ ] **Step 2:** `npx vitest run tests/buscador-extract.test.ts tests/buscador-corrida.test.ts tests/config.test.ts` → FAIL.
- [ ] **Step 3:** Mover y crear los archivos; cambiar config, Buscador (`src/buscador.ts` usa `'agentes'`), `Dockerfile` (`COPY agentes ./agentes` y `chown` de `/app/agentes` en vez de `content`), `docker-compose.yml` (`./agentes:/app/agentes` en `worker` y `hub`, sin `:ro`; quitar `content`), `.gitignore` (`agentes/*/historial/`). `src/worker.ts:18` pasa `config.agentesDir` a `seedKnowledge` (la Tarea 4 cambia qué lee).
- [ ] **Step 4:** Mientras las Tareas 3 y 4 no estén, `seedKnowledge` sigue leyendo nombres viejos: ajustar en `src/db/repo.ts:434-444` las rutas a `vendedor/manual-ventas.md`, `vendedor/producto.md`, `vendedor/estilo.md`, `vendedor/apertura.md` y el test de `repo.test.ts:169` a esa estructura. `npx vitest run` → todo en verde. `grep -rn "content/" src tests Dockerfile docker-compose.yml` → sin resultados.
- [ ] **Step 5:** Commit `refactor(agentes): una carpeta por agente con fichas y prompts; Buscador lee agentes/buscador`.

---

### Task 3: Vendedor lee sus archivos

**Files:**
- Modify: `src/agents/vendedor/knowledge.ts`, `src/agents/vendedor/decision.ts:30-82`, `src/agents/vendedor/vendedor.ts:58-65,213-221,243-251`
- Test: `tests/vendedor.test.ts`

**Interfaces:**
- Consumes: `leerArchivo`, `rellenar` (Tarea 1); `Config.agentesDir` y los archivos de `agentes/vendedor/` (Tarea 2).
- Produces:
  - `type VendedorPrompts = { conversacion: string; mensajeLibre: string; aperturaPrompt: string; respuestaLauri: string; seguimiento: string }`
  - `type Knowledge = { ventas: string; producto: string; estilo: string; faq: {question:string;answer:string}[]; prompts: VendedorPrompts }`
  - `loadKnowledge(db: Db, agentesDir: string): Promise<Knowledge>` — manuales y prompts desde archivos (en cada llamada), FAQ desde la base.
  - `buildSystemPrompt(k, prospect, ownerName, ctx?)` y `buildTextPrompt(k, prospect, ownerName)` mantienen su firma y rellenan `k.prompts.conversacion` / `k.prompts.mensajeLibre`.

- [ ] **Step 1:** En `tests/vendedor.test.ts`, `config.agentesDir = copiaAgentes()` en `beforeEach`. Tests nuevos:
  - `el prompt de conversación sale del archivo` → escribir `conversacion.md` = `'OBJ {ownerName} {estilo}'` y `estilo.md` = `'ESTILO-X'`; el `system` que recibe el LLM falso es `'OBJ Lauri ESTILO-X'`.
  - `un cambio en el archivo rige en la siguiente respuesta sin reiniciar` → dos respuestas, cambiando `estilo.md` entre medio; el segundo `system` contiene el texto nuevo.
  - `el prompt por defecto busca la prueba gratis` → con la copia real, el `system` contiene `'conseguir que la persona empiece la prueba gratis'` y no `'Tu objetivo es vender'`.
  - `la respuesta de Lauri con llaves se inserta literal` → `answerEscalation(id, 'usá {estilo}')`; el último mensaje al LLM contiene `'"usá {estilo}"'`.
  - `si falta conversacion.md falla con la ruta` → borrar el archivo; la respuesta al prospecto lanza o registra un error que contiene `'agentes/vendedor/conversacion.md'` y no se encola mensaje.
- [ ] **Step 2:** `npx vitest run tests/vendedor.test.ts` → FAIL.
- [ ] **Step 3:** Implementar. `vendedor.ts` usa `loadKnowledge(db, config.agentesDir)` y `rellenar(k.prompts.aperturaPrompt | respuestaLauri | seguimiento, …)`; los tests existentes que dependían de manuales en la base ahora leen la copia.
- [ ] **Step 4:** `npx vitest run` → todo en verde.
- [ ] **Step 5:** Commit `feat(vendedor): instrucciones desde agentes/vendedor; objetivo: conseguir la prueba gratis`.

---

### Task 4: Analista, aprobación de mejoras, siembra y pipeline

**Files:**
- Modify: `src/learning/analysis.ts:68-122`, `src/learning/proposals.ts:6-20`, `src/hub/app.tsx:150`, `src/db/repo.ts` (sección manuales y `seedKnowledge`), `src/hub/pipeline.tsx:42,109-113`
- Test: `tests/learning.test.ts`, `tests/repo.test.ts`, `tests/pipeline.test.ts`, `tests/hub.test.ts`

**Interfaces:**
- Consumes: `leerArchivo`, `rellenar`, `guardarArchivo`, `listarArchivos` (Tarea 1); `loadKnowledge(db, agentesDir)` (Tarea 3).
- Produces:
  - `approveProposal(db: Db, id: number, agentesDir: string): Promise<void>` — `kind === 'manual'` → `guardarArchivo(agentesDir, 'vendedor', 'manual-ventas.md', proposedContent)`.
  - `seedKnowledge(db: Db, agentesDir: string)` — solo crea la primera variante activa desde `vendedor/apertura.md` (sin comentarios HTML) si no hay ninguna.
  - Se eliminan `getActiveManual`, `addManualVersion`, `listManualVersions` y su tipo si quedan sin uso (la tabla queda en `schema.sql`).
  - `ManualInfo` en el pipeline se arma con `listarArchivos(config.agentesDir, 'vendedor')` para `manual-ventas.md`, `producto.md` y `estilo.md` (`chars` = `caracteres`, `createdAt` = `modificado`).

- [ ] **Step 1:** Tests:
  - `learning.test.ts`: `config.agentesDir = copiaAgentes()`, y `MANUAL VIEJO` se escribe en `vendedor/manual-ventas.md` en vez de en la base. `manual crea nueva versión activa de ventas` pasa a `aprobar el manual escribe el archivo y guarda el anterior en el historial` (archivo = `'MANUAL NUEVO'`, `historial/` con `'MANUAL VIEJO'`); `rechazar no cambia nada` lee el archivo. Nuevo: `el prompt del analista sale de analista/mejora-manual.md` (texto propio en el archivo → aparece en `system`).
  - `repo.test.ts:169`: `seedKnowledge crea 1 variante activa desde vendedor/apertura.md; no duplica`; se quitan las aserciones de manuales.
  - `pipeline.test.ts` y `hub.test.ts`: `config.agentesDir = copiaAgentes()`; donde se esperaban tamaños de manuales, se esperan los de los archivos.
- [ ] **Step 2:** `npx vitest run tests/learning.test.ts tests/repo.test.ts tests/pipeline.test.ts` → FAIL.
- [ ] **Step 3:** Implementar; `app.tsx:150` llama `approveProposal(db, id, config.agentesDir)`.
- [ ] **Step 4:** `npx vitest run` → todo en verde. `grep -rn "getActiveManual\|addManualVersion\|listManualVersions" src tests` → sin resultados.
- [ ] **Step 5:** Commit `feat(analista): prompts desde agentes/analista; las mejoras aprobadas se escriben en el archivo`.

---

### Task 5: Páginas de agentes en el hub

**Files:**
- Create: `src/hub/agentes.tsx`
- Modify: `src/hub/views.tsx:240-246` (`ICONS` y `NAV`), `src/hub/app.tsx`
- Test: `tests/hub-agentes.test.ts`

**Interfaces:**
- Consumes: `AGENTES`, `esAgente`, `listarArchivos`, `leerCrudo`, `leerArchivo`, `guardarArchivo`, `ArchivoInvalidoError` (Tarea 1); `listVariants(db, status)` (existente); `Layout` y el helper `chrome(path)` de `app.tsx`.
- Produces:
  - `NAV` suma `['/agentes', 'Agentes']` entre Pipeline y Mejoras, con su ícono.
  - `GET /agentes`: tarjeta por agente con nombre, primera línea no vacía de `ficha.md` (sin `#`) y cantidad de archivos; enlace a `/agentes/:nombre`.
  - `GET /agentes/:nombre`: agente inválido → 404. Un `<form method="post" action="/agentes/:nombre/:archivo">` por archivo con nombre, fecha de modificación (`fmt`), `<textarea name="texto">` con `leerCrudo` y botón **Guardar**. En `vendedor`, además, las variantes `activa` y `candidata` en solo lectura con enlace a `/mejoras`. `?guardado=<archivo>` muestra el aviso `Guardado: <archivo>`; `?error=` usa el `error` de `Layout`.
  - `POST /agentes/:nombre/:archivo`: `guardarArchivo(config.agentesDir, …, body.texto)`; éxito → redirect `/agentes/:nombre?guardado=<archivo>`; `ArchivoInvalidoError` por texto vacío → redirect con `?error=No se puede guardar un archivo vacío`; agente o archivo inválido → 404.
  - Los componentes de la página van en `src/hub/agentes.tsx` con el CSS existente (clases de tarjetas y botones de `views.tsx`); estilos nuevos mínimos solo para el `textarea` (ancho completo, fuente `var(--mono)`, alto ~16 líneas).

- [ ] **Step 1:** `tests/hub-agentes.test.ts` (mismo armado que `tests/hub.test.ts`, con `agentesDir = copiaAgentes()`):
  - `GET /agentes lista los seis agentes` → 200 y contiene los seis nombres.
  - `GET /agentes/vendedor muestra sus archivos y las variantes` → contiene `conversacion.md`, `manual-ventas.md` y el texto de una variante activa sembrada.
  - `GET /agentes/otro da 404`.
  - `POST guarda, normaliza CRLF y redirige con aviso` → `form({ texto: 'a\r\nb' })` a `/agentes/vendedor/estilo.md` → 302 a `/agentes/vendedor?guardado=estilo.md`; archivo = `'a\nb'`; la página siguiente contiene `Guardado: estilo.md`.
  - `POST con texto vacío no guarda y muestra error` → archivo igual; redirect con `error`.
  - `POST con nombres inválidos da 404 y no escribe` → `/agentes/vendedor/..%2F..%2Fpackage.json`, `/agentes/vendedor/historial`, `/agentes/vendedor/nuevo.md`, `/agentes/otro/ficha.md`.
  - `POST sin origin (CSRF) es rechazado` → 403 y archivo igual.
  - `el contenido se muestra escapado` → guardar `'</textarea><script>x</script>'` y el HTML de la página no contiene `<script>x</script>`.
- [ ] **Step 2:** `npx vitest run tests/hub-agentes.test.ts` → FAIL.
- [ ] **Step 3:** Implementar rutas y vistas.
- [ ] **Step 4:** `npx vitest run` → todo en verde. Levantar el hub localmente (`npx tsx src/hub/server.ts` con una base disponible, o el test de render) y revisar `/agentes/vendedor` a ancho de escritorio y de teléfono.
- [ ] **Step 5:** Commit `feat(hub): página Agentes para ver y editar las instrucciones de cada agente`.

---

### Task 6: Documentación

**Files:**
- Modify: `README.md`, `CONFIGURACION.md`, `Business.MD`, `src/agents/buscador/README.md`

- [ ] **Step 1:** Reemplazar toda mención a `content/` y a los nombres viejos de archivo por la nueva estructura (`grep -rn "content/\|producto-crm\|buscador-instrucciones\|buscador-consultas" *.md *.MD src` → sin resultados fuera de `docs/superpowers/`).
- [ ] **Step 2:** `CONFIGURACION.md` §6 pasa a "Instrucciones de los agentes (`agentes/`)": se editan desde el hub en **Agentes** o directo en los archivos; las versiones anteriores quedan en `historial/`. §7: la carpeta `agentes/` del servidor tiene que pertenecer al usuario 1000 (`sudo chown -R 1000:1000 agentes`). Nota del Buscador: si editás sus instrucciones en el hub del servidor, sumá `agentes/buscador/` al `rsync` hacia la Mac.
- [ ] **Step 3:** `Business.MD`: en la ficha del Vendedor, el objetivo "conseguir la prueba gratis" figura como ✅ en los prompts; el pendiente #1 de §7 queda marcado como hecho en los prompts (siguen pendientes la acción `enviar_prueba` y el resto).
- [ ] **Step 4:** `npx vitest run` → todo en verde.
- [ ] **Step 5:** Commit `docs: instrucciones de los agentes en agentes/ y edición desde el hub`.
