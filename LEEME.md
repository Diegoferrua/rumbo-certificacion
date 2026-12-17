# Rumbo a la certificación · web

Proyecto de Vercel ya creado: **rumbo-certificacion** (cuenta diegoferrua), con su almacenamiento Blob conectado.

## Publicar (3 comandos, requiere Node 18+)

    cd rumbo-certificacion
    npx vercel login
    npx vercel deploy --prod

`vercel login` abre el navegador: entra con diego.ferrua@gmail.com.
La carpeta oculta `.vercel` ya apunta al proyecto, así que no pregunta nada más.

## Qué hay dentro
- `index.html`: portada arcade con login por apodo y ranking.
- `clases.html`: láminas de Associate (93) y Architect (50).
- `practica.html`: simulacros (100 preguntas Associate, 200 Architect).
- `api/`: login, puntajes y ranking (guardados en Vercel Blob).
