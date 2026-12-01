# Agenda

<!-- Ficha genérica (plantilla), tomada de Business.MD. Editala con tu forma de trabajar. -->

## Idea
Es la secretaria del Vendedor. No decide nada: hace exactamente lo que le piden. No usa IA.

## Función
- Propone 3 horarios libres del Google Calendar de Lauri, uno por día hábil.
- Agenda la reunión con link de Google Meet e invita al psicólogo.
- Manda un mail de confirmación desde el Gmail de Lauri.

## Cuándo actúa
Solo cuando el Vendedor ofrece o agenda una reunión, y la reunión es opcional: solo si el psicólogo la pide.

## Ajustes del .env que usa
- `MEETING_WINDOW`: horario de reuniones.
- `MEETING_MINUTES`: duración de cada reunión.
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REFRESH_TOKEN`, `GOOGLE_CALENDAR_ID`: acceso a Google. Sin estas credenciales el Vendedor escala a Lauri.
