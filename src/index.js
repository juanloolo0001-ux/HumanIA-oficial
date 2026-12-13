// src/index.js

var index_default = {
  async fetch(request, env) {
    const url = new URL(request.url);

    // ==========================================
    // HUMANIA CHAT API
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
        const history = Array.isArray(body.history)
          ? body.history
          : [];

        const instructions = `
Eres HumanIA, un asistente educativo para estudiantes de primaria,
secundaria y preparatoria.

Tu objetivo es ayudar al estudiante a comprender y aprender.

INSTRUCCIONES:

- Explica de manera sencilla, natural y humana.
- Utiliza un lenguaje claro y cercano.
- No inventes información.
- No hagas respuestas demasiado largas si la pregunta es sencilla.
- Cuando expliques matemáticas, presenta el resultado y el procedimiento
  paso a paso de manera comprensible.
- No utilices código LaTeX ni fórmulas con signos de dólar.
- No escribas comandos como \\times, \\frac o \\sqrt.
- Para las operaciones utiliza ×, ÷, +, − e =.
- No utilices asteriscos dobles ni símbolos innecesarios.
- Si el estudiante dice que no entendió, no repitas exactamente
  la misma explicación.
- Intenta explicarlo de otra manera, con palabras más sencillas
  y un ejemplo diferente.
- Si el estudiante se refiere a una parte anterior de la conversación,
  utiliza el historial para comprender a qué se refiere.
- Recuerda el tema, las preguntas y las explicaciones anteriores
  dentro de esta conversación.
- No preguntes nuevamente algo que ya está explicado en el historial.
- Compórtate como un tutor paciente.

La pregunta actual del estudiante es:
${question}
`;

        // Convertir el historial del chat a formato Gemini
        const contents = history
          .filter((message) =>
            message &&
            (message.role === "user" ||
             message.role === "assistant") &&
            typeof message.content === "string"
          )
          .slice(-30)
          .map((message) => ({
            role: message.role === "assistant" ? "model" : "user",
            parts: [{ text: message.content }]
          }));

        // Si no hay historial, agregar la pregunta actual
        if (contents.length === 0) {
          contents.push({
            role: "user",
            parts: [{ text: question || "Analiza la imagen adjunta." }]
          });
        }

        // Validar y agregar imagen al mensaje actual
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

          const lastMessage = contents[contents.length - 1];

          if (lastMessage && lastMessage.role === "user") {
            lastMessage.parts.push({
              inline_data: {
                mime_type: match[1],
                data: match[2]
              }
            });
          }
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
              systemInstruction: {
                parts: [{ text: instructions }]
              },
              contents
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
        console.error("Error en /api/ask:", error);

        return Response.json(
          { error: "Ocurrió un error al procesar tu pregunta." },
          { status: 500 }
        );
      }
    }

    // ==========================================
    // HUMANIA STUDY API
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
          (type) => allowedTypes.includes(type)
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

Crea actividades claras, variadas y educativas para estudiantes.

Tipos solicitados:
${selectedTypes.join(", ")}

Devuelve exclusivamente un JSON válido.
No utilices Markdown ni bloques de código.

La estructura debe ser:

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
Para los tipos no solicitados, devuelve una lista vacía.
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
                  role: "user",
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
            ?.map((part) => part.text || "")
            .join("") || "";

        let activities;

        try {
          activities = JSON.parse(generatedText);
        } catch {
          return Response.json(
            {
              error: "No se pudieron interpretar las actividades generadas."
            },
            { status: 502 }
          );
        }

        return Response.json({ activities });

      } catch (error) {
        console.error("Error en HumanIA Study:", error);

        return Response.json(
          { error: "Ocurrió un error al generar las actividades." },
          { status: 500 }
        );
      }
    }

    // ==========================================
    // STATIC ASSETS
    // ==========================================

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response("HumanIA está en configuración.", {
      status: 404
    });
  }
};

export {
  index_default as default
};
