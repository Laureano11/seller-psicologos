# Buscador

<!-- Ficha genérica (plantilla), tomada de Business.MD. Editala con tu forma de trabajar. -->

## Idea
Llena el embudo con volumen. Un agente de Claude abre un navegador, busca "psicólogo en {ciudad}", entra a los listados y a las webs y anota nombre, celular y email. Nada más: si el psicólogo es buen cliente se averigua después, en la charla con el Vendedor.

## Función
- Busca con las consultas de `consultas.md` y sigue `instrucciones.md`.
- Filtra: descarta centros, institutos y equipos, números inválidos, redes sociales, bajas y repetidos. El celular tiene que figurar en la página.
- Guarda la ficha mínima en `data/prospectos.json`, con el link de donde salió el dato.

## Cuándo actúa
Cada hora en la Mac, o a mano con `npm run buscador`. Hasta 10 psicólogos nuevos por corrida.

## Ajustes del .env que usa
- `BUSCADOR_MAX_WA_CHECKS`: tope diario de consultas a WhatsApp (150 por defecto).
