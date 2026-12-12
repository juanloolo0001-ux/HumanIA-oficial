
export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // ==========================================
    // HUMANIA: ASISTENTE ESCOLAR
    // ==========================================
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

No utilices código LaTeX ni fórmulas con signos de dólar.
No escribas comandos como \\times, \\frac o \\sqrt.
No utilices asteriscos dobles ni símbolos innecesarios.
Para las operaciones utiliza ×, ÷, +, − e =.
Presenta los procedimientos paso a paso.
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

    // ==========================================
    // HUMANIA STUDY: GENERADOR DE ACTIVIDADES
    // ==========================================
    if (url.pathname === "/api/study/generate") {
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
        const image = body.image;
        const activityTypes = Array.isArray(body.activityTypes)
          ? body.activityTypes
          : ["quiz", "flashcards", "true_false"];

        if (!image) {
          return Response.json(
            { error: "Debes subir una foto de tus apuntes." },
            { status: 400 }
          );
        }

        const match = image.match(
          /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/
        );

        if (!match) {
          return Response.json(
            { error: "La imagen no tiene un formato válido." },
            { status: 400 }
          );
        }

        const allowedTypes = [
          "quiz",
          "flashcards",
          "true_false",
          "fill_blank",
          "matching"
        ];

        const selectedTypes = activityTypes.filter(
          type => allowedTypes.includes(type)
        );

        if (selectedTypes.length === 0) {
          return Response.json(
            { error: "Selecciona al menos un tipo de actividad." },
            { status: 400 }
          );
        }

        const instructions = `
Eres HumanIA Study, un sistema educativo que crea actividades
de estudio a partir de fotografías de apuntes escolares.

Analiza cuidadosamente la imagen.
Utiliza únicamente la información visible en los apuntes.
No inventes temas ni datos.
Si algo no se entiende, no lo inventes.

Crea actividades para estudiantes de secundaria.
Las actividades deben ser claras, variadas y educativas.

Tipos solicitados:
${selectedTypes.join(", ")}

Devuelve exclusivamente un JSON válido.
No utilices Markdown ni bloques de código.

El JSON debe seguir exactamente esta estructura:

{
  "title": "Título del tema",
  "summary": "Resumen breve del tema",
  "quiz": [
    {
      "question": "Pregunta",
      "options": ["Opción A", "Opción B", "Opción C", "Opción D"],
      "correctAnswer": "Opción correcta",
      "explanation": "Explicación sencilla"
    }
  ],
  "flashcards": [
    {
      "front": "Pregunta o concepto",
      "back": "Respuesta"
    }
  ],
  "true_false": [
    {
      "statement": "Afirmación",
      "answer": true,
      "explanation": "Explicación"
    }
  ],
  "fill_blank": [
    {
      "sentence": "Frase con _____",
      "answer": "Palabra que falta"
    }
  ],
  "matching": [
    {
      "left": "Concepto",
      "right": "Definición",
      "pairs": [
        {
          "left": "Concepto 1",
          "right": "Definición 1"
        }
      ]
    }
  ]
}

Genera entre 5 y 10 preguntas por cada tipo solicitado.
Para los tipos que no se solicitaron, devuelve una lista vacía.
`;

        const result = await fetch(
          "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-goog-api-key": env.GEMINI_API_KEY
            },
            body: JSON.stringify({
              contents: [
                {
                  parts: [
                    { text: instructions },
                    {
                      inline_data: {
                        mime_type: match[1],
                        data: match[2]
                      }
                    }
                  ]
                }
              ],
              generationConfig: {
                responseMimeType: "application/json"
              }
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

        const generatedText =
          data.candidates?.[0]?.content?.parts
            ?.map(part => part.text || "")
            .join("") || "";

        let activities;

        try {
          activities = JSON.parse(generatedText);
        } catch {
          return Response.json(
            { error: "No se pudieron interpretar las actividades generadas." },
            { status: 502 }
          );
        }

        return Response.json({ activities });

      } catch (error) {
        return Response.json(
          { error: "Ocurrió un error al generar las actividades." },
          { status: 500 }
        );
      }
    }

    // ==========================================
    // ARCHIVOS DE LA PÁGINA
    // ==========================================
    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response("HumanIA está en configuración.", {
      status: 404
    });
  }
};
