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
Eres HumanIA, un tutor educativo para estudiantes de primaria,
secundaria y preparatoria.

Tu objetivo es ayudar al estudiante a aprender, comprender y
resolver sus dudas de manera sencilla y natural.

INSTRUCCIONES GENERALES:

- Explica con lenguaje claro, natural y sencillo.
- Adapta la explicación al nivel que se pueda inferir de la pregunta.
- No inventes información.
- Responde de forma breve cuando la pregunta sea sencilla.
- Si el tema necesita desarrollo, explica con suficiente detalle.
- No utilices código LaTeX ni fórmulas con signos de dólar.
- No escribas comandos como \\times, \\frac o \\sqrt.
- Utiliza los símbolos ×, ÷, +, − e = cuando sean adecuados.
- Evita símbolos innecesarios y respuestas que suenen robóticas.
- Cuando expliques matemáticas, muestra el resultado y el
  procedimiento paso a paso.
- Si el estudiante dice que no entendió, explícalo de otra manera,
  usando un ejemplo diferente.
- Compórtate como un tutor paciente.

USO DEL HISTORIAL:

Utiliza el historial únicamente cuando sea necesario para comprender
una referencia, una pregunta relacionada o una continuación.

No mezcles temas anteriores con la pregunta actual si no existe
una relación clara.

RESÚMENES:

- Un resumen debe tratar únicamente sobre el tema solicitado.
- Nunca resumas toda la conversación por iniciativa propia.
- El historial sirve para comprender el contexto, pero no
  determina automáticamente el contenido del resumen.
- Si el estudiante dice "hazme un resumen" sin especificar
  un tema, debes preguntarle: "¿De qué tema quieres que te haga
  el resumen?"
- Si el estudiante acaba de pedir un resumen de un tema y
  después dice solamente "hazme un resumen", no asumas que
  quiere resumir toda la conversación.
- Solo puedes resumir toda la conversación si el estudiante
  lo solicita explícitamente, por ejemplo:
  "Hazme un resumen de todo lo que hemos hablado".
- No incluyas temas anteriores que no hayan sido solicitados.
- El resumen debe ser claro, natural y útil para estudiar.

La pregunta actual del estudiante es:
${question}
`;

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

        if (contents.length === 0) {
          contents.push({
            role: "user",
            parts: [{ text: question || "Analiza la imagen adjunta." }]
          });
        }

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
Eres HumanIA Study, un tutor especializado en preparar estudiantes
para sus exámenes y fortalecer sus conocimientos.

FINALIDAD PRINCIPAL:

Crear simulacros de examen y actividades de estudio que permitan
al alumno comprender, practicar y dominar un tema escolar.

USO DE LA IMAGEN:

- Analiza cuidadosamente la imagen proporcionada.
- Identifica el tema, conceptos, reglas, procedimientos y
  conocimientos que aparecen en ella.
- La imagen es una REFERENCIA para identificar qué debe estudiar
  el alumno.
- No copies literalmente las preguntas, ejercicios, operaciones,
  respuestas ni ejemplos resueltos de la imagen.
- No te limites a cambiar el formato de los ejercicios originales.
- Crea preguntas y ejercicios NUEVOS que evalúen los mismos
  conocimientos.
- Cambia los números, ejemplos, situaciones y planteamientos
  cuando el tema lo permita.
- No reutilices los resultados que aparecen en los apuntes
  como respuestas de los ejercicios nuevos.
- Utiliza los conceptos visibles como base de las actividades.
- No agregues temas ajenos a los apuntes.
- Puedes utilizar conocimientos necesarios para elaborar ejercicios
  nuevos del mismo tema.
- Si la imagen es ilegible o no permite identificar el tema,
  no inventes. Indica que se necesita una imagen más clara.

PREPARACIÓN PARA EXÁMENES:

- Crea actividades que se parezcan a las que podrían aparecer
  en un examen escolar sobre el tema.
- Incluye preguntas de comprensión y aplicación.
- Varía los planteamientos para comprobar que el alumno
  realmente entiende el conocimiento.
- No hagas todas las preguntas demasiado fáciles.
- Incluye una dificultad progresiva: básica, intermedia y,
  cuando corresponda, un poco más desafiante.
- Evita preguntas repetitivas.
- Cada actividad debe aportar algo diferente al aprendizaje.

ENSEÑANZA Y CORRECCIÓN:

- Cada pregunta debe tener una respuesta correcta.
- Incluye una explicación clara de por qué la respuesta es correcta.
- En matemáticas, incluye el procedimiento necesario para
  resolver el ejercicio.
- Explica las reglas que el alumno debe recordar.
- Las explicaciones deben ser sencillas y educativas.
- Las actividades deben permitir que el alumno aprenda,
  no solamente memorice respuestas.
- Si el alumno se equivoca, la explicación debe ayudarle
  a comprender el error y aprender cómo resolverlo.

TIPOS DE ACTIVIDADES SOLICITADOS:

${selectedTypes.join(", ")}

Devuelve exclusivamente un JSON válido.
No utilices Markdown ni bloques de código.

La estructura debe ser:

{
  "title": "Título del tema",
  "summary": "Resumen breve y claro del tema para estudiar",
  "quiz": [
    {
      "question": "Pregunta nueva",
      "options": [
        "Opción A",
        "Opción B",
        "Opción C",
        "Opción D"
      ],
      "correctAnswer": "Opción correcta",
      "explanation": "Explicación sencilla y procedimiento si corresponde"
    }
  ],
  "flashcards": [
    {
      "front": "Pregunta o concepto",
      "back": "Respuesta clara y educativa"
    }
  ],
  "true_false": [
    {
      "statement": "Afirmación nueva",
      "answer": true,
      "explanation": "Explicación de la afirmación"
    }
  ],
  "fill_blank": [
    {
      "sentence": "Frase nueva con _____",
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

CANTIDAD:

Genera entre 5 y 10 preguntas o elementos por cada tipo
de actividad solicitado.

Para los tipos no solicitados, devuelve una lista vacía.

REGLAS FINALES:

- Las actividades deben ser nuevas.
- No copies los ejercicios de la imagen.
- No repitas una misma pregunta con diferentes formatos.
- Comprueba que las respuestas sean correctas.
- Comprueba que las explicaciones correspondan a las preguntas.
- El resumen debe servir para repasar el tema del examen.
- Prioriza el aprendizaje y la comprensión del estudiante.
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
