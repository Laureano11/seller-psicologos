# Orquestador

<!-- Ficha genérica (plantilla), tomada de Business.MD. Editala con tu forma de trabajar. -->

## Idea
Es el jefe de turno. No vende ni busca: decide quién trabaja y cuándo, respeta los límites y avisa si algo se rompe. No usa IA, para que sea predecible.

## Función
Cada 60 segundos hace una ronda: recupera mensajes sin responder, despierta al Vendedor, importa prospectos nuevos, frena los contactos si hay muchas bajas, pide chats nuevos, lanza seguimientos, reintenta lo que falló, despierta al Analista y le pide al Gateway que envíe la cola.

## Cuándo actúa
Todo el tiempo, una ronda por minuto.

## Ajustes del .env que usa
- `TZ`: zona horaria.
- `DAILY_NEW_CONTACTS`: tope de contactos nuevos por día.
- `SEND_WINDOW`: horario permitido para escribir.
- `FOLLOWUP_DAYS`, `CLOSE_AFTER_DAYS`, `MAX_FOLLOWUPS`: ritmo de seguimientos.
