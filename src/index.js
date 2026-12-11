export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/ask") {
      if (request.method !== "POST") {
        return Response.json(
          { error: "Usa el método POST." },
          { status: 405 }
        );
      }

      try {
        if (!env.GEMINI_API_KEY) {
          return Response.json(
            { error: "Falta configurar la clave de Gemini." },
            { status: 500 }
          );
        }

        const body = await request.json();
        const question = body.question || "";
        const mode = body.mode || "tarea";
        const level = body.level || "Secundaria";
        const tone = body.tone || "Sencillo y natural";

        const instructions = `
Eres HumanIA, un asistente educativo para estudiantes.
Nivel: ${level}.
Modo: ${mode}.
Estilo: ${tone}.
Explica de manera clara, natural y sencilla.
Ayuda a comprender, mostrando procedimientos cuando sea necesario.
No inventes información.
Escribe siempre con texto limpio, sencillo y natural, como un profesor explicándole a un estudiante.

No utilices código LaTeX ni fórmulas con signos de dólar ($).
No escribas comandos como \times, \frac, \sqrt ni otros códigos matemáticos.
No utilices asteriscos dobles para marcar negritas ni símbolos innecesarios.
Evita mostrar códigos de formato Markdown.
Para las operaciones matemáticas utiliza símbolos normales como ×, ÷, +, − e =.
Presenta los procedimientos paso a paso, con buena separación entre cada paso.
Utiliza títulos sencillos cuando sean necesarios.
Resalta los resultados con palabras claras, sin códigos especiales.
Las respuestas deben ser fáciles de leer tanto en celular como en computadora.
No hagas respuestas demasiado largas si la pregunta es sencilla.
Pregunta del estudiante: ${question}
`;

        const parts = [{ text: instructions }];

        if (body.image) {
          const match = body.image.match(
            /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/
          );

          if (!match) {
            return Response.json(
              { error: "La imagen no tiene un formato válido." },
              { status: 400 }
            );
          }

          parts.push({
            inline_data: {
              mime_type: match[1],
              data: match[2]
            }
          });
        }

        const result = await fetch(
          "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-goog-api-key": env.GEMINI_API_KEY
            },
            body: JSON.stringify({
              contents: [{ parts }]
            })
          }
        );

        const data = await result.json();

        if (!result.ok) {
  return Response.json(
    {
      error: `Gemini respondió ${result.status}: ${
        data?.error?.message || "Error desconocido"
      }`
    },
    { status: 502 }
  );
}

        const answer =
          data.candidates?.[0]?.content?.parts
            ?.map((part) => part.text || "")
            .join("") || "No recibí una respuesta.";

        return Response.json({ answer });
      } catch (error) {
        return Response.json(
          { error: "Ocurrió un error al procesar tu pregunta." },
          { status: 500 }
        );
      }
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response("HumanIA está en configuración.", {
      status: 404
    });
  }
};
