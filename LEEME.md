# CertiClaude · Rumbo a la certificación

Proyecto de Vercel: **certiclaude**, con almacenamiento Vercel Blob conectado.

## Publicar (3 comandos, requiere Node 18+)

    cd rumbo-certificacion
    npx vercel login
    npx vercel deploy --prod

`vercel login` abre el navegador para autenticarte en tu cuenta de Vercel.
La carpeta oculta `.vercel` ya apunta al proyecto, así que no pregunta nada más.

## Qué hay dentro
- `index.html`: portada arcade de CertiClaude con login por apodo, ranking con escala 100–1000 y premiación 720+, selector de tema (oscuro/claro) y créditos.
- `clases.html`: láminas en español de Associate (93), Developer v1.1 (43) y Architect (50).
- `practica.html` + `dev-bank.js`: simulacros con cronómetro y escala 100–1000 (500 preguntas en total: 100 Associate, 200 Developer, 200 Architect).
- `fotos/`: retratos optimizados para la sección de créditos.
- `api/`: login, puntajes con bono 720+ y ranking por certificación y modalidad (guardados en Vercel Blob).
