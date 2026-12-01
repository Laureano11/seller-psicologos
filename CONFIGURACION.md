# Configuración pendiente

Checklist de todo lo que tenés que configurar vos para que el sistema funcione de verdad.
Todo se carga en el archivo `.env`, en la raíz del repo. Ese archivo **nunca se sube a GitHub**.
Copiá `.env.example` como `.env` y completalo.

```bash
cp .env.example .env
```

---

## 1. Datos obligatorios (sin estos no arranca)

| Variable | Qué poner |
|---|---|
| `OWNER_WA_ID` | Tu número de WhatsApp en formato internacional, sin `+` ni espacios. Ej: `5491123456789`. A este número te llegan los avisos. |
| `OWNER_NAME` | Cómo firmás (por defecto `Lauri`). |
| `HUB_USER` | Usuario para entrar al hub (solo se usa si hay contraseña). |
| `HUB_PASSWORD` | **Opcional.** Vacía = el hub no pide contraseña: sirve en tu computadora, porque solo escucha en `127.0.0.1`. **Antes de publicarlo en internet (paso 7) es obligatorio poner una**, de mínimo 10 caracteres. Generá una con `openssl rand -base64 18`. |

## 2. Modelos de IA del Vendedor y el Analista (gratis)

Necesitás al menos una de las dos claves; lo ideal son las dos, para tener respaldo. **El Buscador no las usa** (ver §3).

| Variable | Dónde se saca |
|---|---|
| `GOOGLE_GENERATIVE_AI_API_KEY` | https://aistudio.google.com/apikey → "Create API key" (Gemini, plan gratuito). |
| `GROQ_API_KEY` | https://console.groq.com/keys → "Create API Key" (gratuito). |

Para elegir qué modelo usa cada agente están `LLM_VENDEDOR` y `LLM_ANALISTA`.
El formato es una lista `proveedor:modelo` separada por comas; el orden es el orden de respaldo.

**Para pasar a modelos pagos más adelante:**
1. Completá `ANTHROPIC_API_KEY` o `OPENROUTER_API_KEY`.
2. Cambiá esas líneas, por ejemplo: `LLM_VENDEDOR=anthropic:claude-sonnet-5-5,google:gemini-2.5-flash`.

No hay que tocar código.

## 3. Buscador (en tu Mac, sin claves)

El Buscador **no necesita ninguna clave ni variable**. Corre en tu Mac, fuera de Docker: lanza un agente de Claude (`claude -p`, con tu sesión de Claude Code) que busca psicólogos con un navegador propio (perfil `browser_profile/`, nunca tu Chrome personal) y los guarda en `data/prospectos.json`.

Lo único que necesitás:
1. Node 24 y `npm install` (una vez).
2. Google Chrome instalado.
3. Claude Code instalado y logueado: corré `claude` una vez en la terminal y entrá con tu cuenta.

Después:
- A mano: `npm run buscador` (hasta 10 nuevos por corrida; `npm run buscador -- 20` para otro máximo).
- Cada hora, solo: instalá el `launchd` como explica [`src/agents/buscador/README.md`](src/agents/buscador/README.md).

El worker lee `data/prospectos.json` cada 10 minutos y carga a la base a los que tienen WhatsApp y no están en el No Llame ni dados de baja. Qué busca y cómo se edita en dos archivos de texto (ver §6): `agentes/buscador/consultas.md` y `agentes/buscador/instrucciones.md`.

## 4. Google Calendar + Gmail (Agenda)

Esto es para que el agente agende reuniones en tu calendario y mande el mail de confirmación desde tu cuenta.

1. En el mismo proyecto de Google Cloud, activá **Google Calendar API** y **Gmail API**.
2. En "Pantalla de consentimiento de OAuth":
   - Elegí tipo **Externo**.
   - Agregá tu mail como **usuario de prueba**.
   - Pasá la app a **"En producción"** para que el token no venza a los 7 días.
3. En "Credenciales" → "Crear credenciales" → "ID de cliente de OAuth":
   - Tipo **"Aplicación web"**.
   - URI de redirección autorizado: `http://localhost:5555/callback`
4. Copiá el ID y el secreto en `GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET`.
5. En tu Mac corré `npm install` (una sola vez) y después `npm run google:auth`. Se abre el navegador; autorizá con tu cuenta.
6. La consola te muestra el `GOOGLE_REFRESH_TOKEN`: pegalo en `.env`.
7. `GOOGLE_CALENDAR_ID` puede quedar en `primary` (tu calendario principal).

## 5. Registro No Llame (obligatorio por ley en Argentina)

La Ley 26.951 prohíbe contactar con fines comerciales a quienes están inscriptos en el Registro No Llame.

1. Registrate como usuario en la AAIP: https://www.argentina.gob.ar/aaip/nollame
2. Descargá el listado de números.
3. Guardalo como `data/no_llame.csv`. Puede tener un número por línea o varios separados por comas o punto y coma; el formato se normaliza solo.
4. En `.env` dejá `DNC_MODE=file`.

Con `DNC_MODE=off` el sistema funciona igual, pero el hub muestra una advertencia permanente y el riesgo legal es tuyo.

Además, por la Ley 25.326 (datos personales) conviene inscribir la base de datos en la AAIP.

## 6. Instrucciones de los agentes (`agentes/`)

Cada agente tiene su carpeta en `agentes/<agente>/` (buscador, vendedor, analista, agenda, orquestador, gateway) con una `ficha.md` que lo describe y los archivos de instrucciones que usa. Hoy muchos son plantillas: reemplazalos con tu contenido real. Los más importantes:

| Archivo | Qué contiene |
|---|---|
| `agentes/vendedor/producto.md` | Todo sobre tu CRM: funciones, precio, planes, preguntas frecuentes. Si algo no está acá, el agente te escala la pregunta. |
| `agentes/vendedor/manual-ventas.md` | Tus métodos y patrones de venta. |
| `agentes/vendedor/estilo.md` | Tu forma de escribir, explicada en detalle, con ejemplos de mensajes reales tuyos. |
| `agentes/vendedor/apertura.md` | Plantilla inicial: solo se usa para crear la primera variante de apertura. Las aperturas en uso (A/B) se cambian en Mejoras. |
| `agentes/buscador/consultas.md` | Qué escribe el agente del Buscador en el buscador web, una consulta por línea, con `{ciudad}` y `{provincia}`. |
| `agentes/buscador/instrucciones.md` | Las instrucciones que sigue el agente de Claude para buscar y anotar nombre, celular y email. |

Se editan desde el hub, en **Agentes**, o directo en los archivos. Los agentes los releen en cada uso, sin reiniciar nada (salvo `apertura.md`, que es solo la plantilla inicial). Al guardar desde el hub, la versión anterior se copia a `agentes/<agente>/historial/`, así que siempre se puede volver atrás.

## 7. Elegir el servidor y dejar el hub online 24/7

El sistema corre con Docker en cualquier servidor Linux con Docker. Alcanza con 1 GB de RAM; mejor 2 GB.
Opciones baratas: Hetzner (CX22), DigitalOcean, Oracle Cloud Free Tier (gratis), o una PC propia siempre prendida.

En el servidor:

```bash
git clone https://github.com/Laureano11/seller-psicologos.git
cd seller-psicologos
# copiá tu .env y data/no_llame.csv (por ejemplo con scp)
docker compose up -d --build db worker hub
```

El Buscador no va en el servidor: corre en tu Mac (§3). Si el worker está en otro equipo, copiá `data/prospectos.json` a la carpeta `data/` del servidor (por ejemplo con `rsync` cada hora) y traé de vuelta `data/bajas.json`.

La carpeta `agentes/` está montada en el worker y en el hub con permiso de escritura (el hub guarda ahí las ediciones y el historial). En el servidor tiene que pertenecer al usuario 1000:

```bash
sudo chown -R 1000:1000 agentes
```

Si editás las instrucciones del Buscador en el hub del servidor, sumá `agentes/buscador/` al `rsync` hacia la Mac para que el Buscador use la versión nueva. El `rsync` de `agentes/buscador/` va del servidor a la Mac, nunca al revés.

En el servidor, `agentes/` se edita desde el hub y git trackea esos archivos. Antes de `git pull` hacé `git stash` (o commiteá los cambios del hub) y después `git stash pop`. Nunca uses `git reset --hard` ni `git checkout .` ahí. Tras el `chown -R 1000:1000 agentes`, el usuario que hace `git pull` necesita poder escribir esa carpeta (por ejemplo, hacelo con `sudo` o agregá el usuario al grupo).

Si actualizás un servidor existente: un manual aprobado con el sistema viejo ya no se usa. Antes de desplegar, corré `SELECT content FROM manual_versions WHERE kind='ventas' AND active AND source='propuesta';` y, si devuelve algo, pegalo en `agentes/vendedor/manual-ventas.md`.

### Hub accesible desde internet (Cloudflare Tunnel, gratis)

1. Creá una cuenta en https://dash.cloudflare.com. Necesitás un dominio agregado a Cloudflare.
2. Andá a Zero Trust → Networks → Tunnels → "Create a tunnel" (tipo Cloudflared).
3. Copiá el token y pegalo en `CLOUDFLARE_TUNNEL_TOKEN`. **Antes de seguir, poné una `HUB_PASSWORD`.**
4. En "Public Hostname" configurá, por ejemplo, `hub.tudominio.com` → servicio `http://hub:3000`.
5. Levantá el túnel: `docker compose --profile tunnel up -d`

Recomendado: en Zero Trust → Access, agregá una política que pida tu mail. Así suma una segunda capa además de la contraseña.

## 8. Vincular WhatsApp

1. Con el worker corriendo, entrá al hub → **Sistema** (`/sistema`).
2. En tu celular: WhatsApp → Dispositivos vinculados → Vincular dispositivo → escaneá el QR.
3. La sesión queda guardada en el volumen `wa_auth`. Si se desvincula, el hub te muestra un QR nuevo.

Recordá que usar WhatsApp personal con automatización va contra los términos de WhatsApp y puede terminar en un bloqueo del número. Es el riesgo que decidiste asumir; el límite de 5 contactos nuevos por día lo reduce.

## 9. Ajustes opcionales (ya tienen valores por defecto)

| Variable | Defecto | Qué controla |
|---|---|---|
| `DAILY_NEW_CONTACTS` | 5 | Psicólogos nuevos contactados por día. |
| `SEND_WINDOW` | `mon-fri 09:00-20:00` | Horario en que se mandan mensajes. |
| `MEETING_WINDOW` | `mon-fri 10:00-18:00` | Horario en que se ofrecen reuniones. |
| `MEETING_MINUTES` | 30 | Duración de cada reunión. |
| `BUSCADOR_MAX_WA_CHECKS` | 150 | Consultas a WhatsApp ("¿tiene WhatsApp?") por día al importar `data/prospectos.json`. Protege tu número. |
| `FOLLOWUP_DAYS` / `MAX_FOLLOWUPS` | 3 / 1 | Cuándo y cuántas veces se hace seguimiento si no responden. |
| `CLOSE_AFTER_DAYS` | 4 | Días sin respuesta tras el seguimiento antes de marcar "sin respuesta". |
| `AB_MIN_PER_VARIANT` | 30 | Contactos mínimos por variante antes de proponer un cambio A/B. |
| `REPLY_DEBOUNCE_SECONDS` | 30 | Cuánto espera el vendedor por si el psicólogo manda varios mensajes seguidos. |

## Checklist final

- [ ] `.env` con `OWNER_WA_ID` y al menos una clave de IA (para el Vendedor y el Analista)
- [ ] `HUB_PASSWORD` fuerte antes de publicar el hub en internet
- [ ] Claude Code logueado en la Mac + `npm run buscador` (y el `launchd` para que corra cada hora)
- [ ] OAuth de Google + `npm run google:auth` → `GOOGLE_REFRESH_TOKEN`
- [ ] `data/no_llame.csv` + `DNC_MODE=file`
- [ ] `agentes/` con las instrucciones reales de cada agente
- [ ] Servidor elegido + `docker compose up -d --build db worker hub`
- [ ] Cloudflare Tunnel con tu dominio
- [ ] QR escaneado en `/sistema`
- [ ] Revisar `/pipeline` para ver que todo circule
