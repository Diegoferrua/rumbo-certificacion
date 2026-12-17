# CertiClaude · Rumbo a la certificación

Proyecto de Vercel: **certiclaude**, con almacenamiento Vercel Blob conectado.

## Publicar (3 comandos, requiere Node 18+)

    cd rumbo-certificacion
    npx vercel login
    npx vercel deploy --prod

`vercel login` abre el navegador para autenticarte en tu cuenta de Vercel.
La carpeta oculta `.vercel` ya apunta al proyecto, así que no pregunta nada más.

## Qué hay dentro
- `index.html`: portada arcade de CertiClaude con login por apodo, ranking y créditos.
- `clases.html`: láminas de Associate (93) y Architect (50).
- `practica.html`: simulacros (100 preguntas Associate, 200 Architect).
- `fotos/`: retratos optimizados para la sección de créditos.
- `api/`: login, puntajes y ranking (guardados en Vercel Blob).
