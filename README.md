# HumanIA — proyecto nuevo ordenado

Este proyecto usa Cloudflare Pages con Functions (la API va en `functions/api/ask.js`).
No contiene API keys ni secretos.

## Archivos
- `public/index.html`: interfaz
- `public/style.css`: estilos responsive
- `public/app.js`: lógica del chat y carga de imágenes
- `functions/api/ask.js`: función de servidor que llama a Gemini

## Configuración segura (con ayuda de un adulto)
1. Crear un proyecto de Cloudflare Pages conectado a este repositorio.
2. En Cloudflare Pages → Settings → Variables and Secrets, agregar `GEMINI_API_KEY` como secret.
3. Opcionalmente agregar `GEMINI_MODEL` con un modelo Gemini habilitado en la cuenta.
4. No pegar jamás la clave en archivos de `public/`, GitHub, chat o código visible.
5. Probar el endpoint `/api/ask` y la interfaz.

## Nota
El nombre de modelo predeterminado del worker es `gemini-2.5-flash`; debe confirmarse que esté disponible para la clave/cuenta. La API puede tener límites o costos. Mantén límites de uso y supervisión de un adulto.
