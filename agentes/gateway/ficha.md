# Gateway de WhatsApp

<!-- Ficha genérica (plantilla), tomada de Business.MD. Editala con tu forma de trabajar. -->

## Idea
Es la única puerta entre los agentes y el WhatsApp de Lauri. Garantiza, por código y no por una instrucción a la IA, que ningún agente toque un chat que no le corresponde. No usa IA.

## Función
- Lista blanca: solo deja pasar mensajes de números que son prospectos.
- Registra cada mensaje entrante y saliente.
- Detecta traspasos automáticos (Lauri escribe a mano, o la persona ya tenía relación previa).
- Pasa a Lauri los audios, imágenes, videos y documentos.
- Envía la cola de salida, chequeando antes de cada envío que se pueda escribir.
- Avisa a Lauri en su chat "Mensaje a mí mismo".

## Cuándo actúa
Siempre que llega un mensaje, y en cada ronda del Orquestador para enviar.

## Ajustes del .env que usa
- `OWNER_WA_ID`: número de WhatsApp de Lauri.
- `WA_AUTH_DIR`: dónde se guarda la sesión de WhatsApp.
- `DNC_MODE`, `DNC_FILE`: Registro No Llame.
- `SEND_WINDOW`: horario permitido para enviar.
