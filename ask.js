export async function onRequestPost({ request, env }) {
  const cors = {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type"
  };
  const reply = (data, status=200) => new Response(JSON.stringify(data), {status, headers:cors});
  try {
    const body = await request.json();
    const question = String(body.question || "").trim();
    const mode = String(body.mode || "tarea");
    const level = String(body.level || "Secundaria");
    const tone = String(body.tone || "Sencillo y natural");
    const image = body.image || null;
    if (!question && !image) return reply({error:"Escribe una pregunta o agrega una imagen."},400);
    if (question.length > 5000) return reply({error:"La pregunta es demasiado larga."},400);
    if (!env.GEMINI_API_KEY) return reply({error:"Falta configurar la variable secreta GEMINI_API_KEY en Cloudflare."},500);

    const system = `Eres HumanIA, un maestro virtual amable, paciente y claro para estudiantes.
Responde en español con palabras sencillas y naturalidad. Adapta al nivel ${level} y estilo ${tone}.
Modo: ${mode}. Ayuda a comprender, explica paso a paso cuando sea útil, da procedimiento en matemáticas,
no inventes datos. Si la imagen no se entiende, dilo. Sé conciso y completo.`;
    const parts = [{text: question || "Analiza esta imagen y ayúdame a comprender lo que aparece."}];
    if (image) {
      const match = image.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
      if (!match) return reply({error:"Formato de imagen inválido. Usa JPG, PNG o WEBP."},400);
      if (match[2].length > 5*1024*1024) return reply({error:"La imagen es demasiado grande."},413);
      parts.push({inlineData:{mimeType:match[1],data:match[2]}});
    }
    // Set GEMINI_MODEL in Cloudflare environment to a supported model name, or use this default.
    const model = env.GEMINI_MODEL || "gemini-2.5-flash";
    const upstream = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,{
      method:"POST",
      headers:{"Content-Type":"application/json","x-goog-api-key":env.GEMINI_API_KEY},
      body:JSON.stringify({
        systemInstruction:{parts:[{text:system}]},
        contents:[{role:"user",parts}],
        generationConfig:{maxOutputTokens:1200,temperature:0.7}
      })
    });
    const result = await upstream.json();
    if (!upstream.ok) {
      return reply({error:`El proveedor de IA devolvió un error (${upstream.status}). Revisa el modelo y la configuración de la API.`},502);
    }
    const answer=result.candidates?.[0]?.content?.parts?.map(p=>p.text||"").join("").trim();
    if(!answer)return reply({error:"HumanIA no pudo generar una respuesta."},502);
    return reply({answer});
  } catch(e) {
    return reply({error:"Error interno al procesar la pregunta."},500);
  }
}
export async function onRequestOptions() {
  return new Response(null,{status:204,headers:{
    "Access-Control-Allow-Origin":"*",
    "Access-Control-Allow-Methods":"POST, OPTIONS",
    "Access-Control-Allow-Headers":"Content-Type"
  }});
}
