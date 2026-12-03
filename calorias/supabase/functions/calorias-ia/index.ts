// =====================================================
// Calorías Familia — función "calorias-ia"
// Recibe la foto (o la descripción) del platillo y le pregunta a Gemini.
// La llave NUNCA va aquí: se guarda como secreto GEMINI_API_KEY en
// Supabase > Edge Functions > Secrets. (Opcional: GEMINI_MODEL)
// =====================================================

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const MODELO = Deno.env.get("GEMINI_MODEL") || "gemini-3.5-flash";

const ESQUEMA_PLATILLO = {
  type: "OBJECT",
  properties: {
    nombre: { type: "STRING", description: "Nombre corto del platillo en español de México" },
    porcion_g: { type: "NUMBER", description: "Peso total estimado en gramos" },
    kcal: { type: "NUMBER" },
    proteina: { type: "NUMBER", description: "gramos" },
    carbos: { type: "NUMBER", description: "gramos" },
    grasa: { type: "NUMBER", description: "gramos" },
    ingredientes: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          nombre: { type: "STRING" },
          gramos: { type: "NUMBER" },
          kcal: { type: "NUMBER" },
          proteina: { type: "NUMBER" },
        },
        required: ["nombre", "gramos", "kcal", "proteina"],
      },
    },
    confianza: { type: "STRING", enum: ["alta", "media", "baja"] },
    comentario: { type: "STRING", description: "Una frase breve: supuestos que hiciste" },
    es_comida: { type: "BOOLEAN", description: "false si la foto no muestra comida" },
  },
  required: ["nombre", "porcion_g", "kcal", "proteina", "carbos", "grasa", "ingredientes", "confianza", "comentario", "es_comida"],
};

const ESQUEMA_RESPUESTA = {
  type: "OBJECT",
  properties: {
    respuesta: { type: "STRING", description: "Respuesta breve y clara en español" },
    cambia_platillo: { type: "BOOLEAN", description: "true si hay que corregir los números del platillo" },
    platillo: ESQUEMA_PLATILLO,
  },
  required: ["respuesta", "cambia_platillo"],
};


const N = (d: string) => ({ type: "NUMBER", nullable: true, description: d });
const ESQUEMA_BASCULA = {
  type: "OBJECT",
  properties: {
    es_bascula: { type: "BOOLEAN", description: "false si la imagen no es un reporte de báscula" },
    fecha: { type: "STRING", nullable: true, description: "Fecha de la medición en formato YYYY-MM-DD, si aparece" },
    hora: { type: "STRING", nullable: true, description: "Hora de la medición HH:MM, si aparece" },
    peso_kg: N("Peso en kg"),
    imc: N("BMI / IMC"),
    grasa_pct: N("Grasa corporal en %"),
    grasa_kg: N("Peso de grasa corporal en kg"),
    masa_magra_kg: N("Peso sin grasa / masa libre de grasa en kg"),
    musculo_kg: N("Peso muscular / masa muscular en kg"),
    musculo_esq_kg: N("Masa muscular esquelética en kg"),
    agua_pct: N("Agua corporal en %"),
    grasa_visceral: N("Nivel de grasa visceral"),
    hueso_kg: N("Masa ósea / huesos en kg"),
    proteina_pct: N("Proteína en %"),
    metabolismo_kcal: N("Metabolismo basal en kcal"),
    edad_metabolica: N("Edad metabólica en años"),
  },
  required: ["es_bascula", "peso_kg"],
};

const GUIA = `Eres nutriólogo experto en comida mexicana y en porciones reales de restaurante y de casa.
Estimas calorías y macronutrientes de forma realista: considera aceite de cocción, mantequilla, tortillas, salsas y guarniciones visibles.
Usa como referencia de tamaño los platos, cubiertos y vasos de la foto.
Los totales (kcal, proteina, carbos, grasa) deben ser la suma de los ingredientes y ser congruentes: kcal ≈ 4*proteina + 4*carbos + 9*grasa.
Redondea a 1 decimal. Todo en español de México.`;

// Busca la llave tolerando espacios o minúsculas en el nombre del secreto
function llave(): string | null {
  const env = Deno.env.toObject();
  const NOMBRES = ["GEMINI_API_KEY", "CALORIAS"];
  for (const [k, v] of Object.entries(env)) {
    const n = k.trim().toUpperCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[\s-]+/g, "_");
    if (NOMBRES.includes(n) && v && v.trim()) return v.trim();
  }
  return null;
}

async function gemini(parts: unknown[], schema: unknown) {
  const key = llave();
  if (!key) {
    const vistos = Object.keys(Deno.env.toObject()).filter((k) => /gemini|api|key|google/i.test(k) && !k.startsWith("SUPABASE_"));
    throw new Error(`Falta el secreto GEMINI_API_KEY en Supabase. Secretos que veo: ${vistos.length ? vistos.join(", ") : "ninguno"}`);
  }
  // Si un modelo está saturado, tarda demasiado o no existe, intenta con el siguiente.
  // Límite total ~120 s porque Supabase corta la función a los 150 s.
  const modelos = [...new Set([Deno.env.get("GEMINI_MODEL") || "gemini-2.5-flash", "gemini-3.5-flash", "gemini-2.5-flash", "gemini-3.5-flash-lite", "gemini-2.5-flash-lite"])];
  const inicio = Date.now();
  let ultimoError = "";
  for (const m of modelos) {
    let pensar = true; // pensamiento bajo = más rápido
    for (let intento = 0; intento < 2; intento++) {
      const resta = 120000 - (Date.now() - inicio);
      if (resta < 8000) throw new Error("La IA tardó demasiado, intenta otra vez. " + ultimoError);
      const generationConfig: Record<string, unknown> = { temperature: 0.2, responseMimeType: "application/json", responseSchema: schema };
      if (pensar) generationConfig.thinkingConfig = m.startsWith("gemini-2") ? { thinkingBudget: 0 } : { thinkingLevel: "low" };
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), Math.min(30000, resta - 3000));
      const t0 = Date.now();
      let r: Response;
      try {
        r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, {
          method: "POST",
          signal: ctrl.signal,
          headers: { "Content-Type": "application/json", "x-goog-api-key": key },
          body: JSON.stringify({ systemInstruction: { parts: [{ text: GUIA }] }, contents: [{ role: "user", parts }], generationConfig }),
        });
      } catch (_e) {
        clearTimeout(t);
        ultimoError = `${m} tardó demasiado`;
        console.log(`timeout ${m}`);
        break; // siguiente modelo
      }
      clearTimeout(t);
      const data = await r.json().catch(() => ({}));
      if (r.ok) {
        const texto = data?.candidates?.[0]?.content?.parts?.filter((p: { thought?: boolean }) => !p.thought).map((p: { text?: string }) => p.text || "").join("") || "";
        if (texto) { console.log(`ok ${m} ${Date.now() - t0}ms`); return JSON.parse(texto); }
        ultimoError = "La IA no regresó respuesta";
        break;
      }
      ultimoError = data?.error?.message || `Gemini respondió ${r.status}`;
      console.log(`error ${m} ${r.status} ${ultimoError.slice(0, 120)}`);
      if (r.status === 400 && /think/i.test(ultimoError) && pensar) { pensar = false; intento--; continue; } // ese modelo no acepta el ajuste
      if (r.status === 503 || r.status === 429 || r.status === 500) {
        if (intento === 0) { await new Promise((res) => setTimeout(res, 1500)); continue; }
        break;
      }
      if (r.status === 404 || (r.status === 400 && /model/i.test(ultimoError))) break;
      throw new Error(ultimoError);
    }
  }
  throw new Error("La IA está muy ocupada, intenta en un minuto. (" + ultimoError + ")");
}

function json(obj: unknown, status = 200) {
  return new Response(JSON.stringify(obj), { status, headers: { ...CORS, "Content-Type": "application/json" } });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const body = await req.json();
    const accion = body.accion;

    if (accion === "foto") {
      if (!body.imagen) return json({ error: "Falta la imagen" }, 400);
      const nota = body.nota ? `Nota del usuario sobre el platillo: "${body.nota}". Tómala como verdad.` : "";
      const out = await gemini(
        [
          { text: `Analiza la comida de esta foto y estima porción, calorías y macros. ${nota}` },
          { inline_data: { mime_type: body.mime || "image/jpeg", data: body.imagen } },
        ],
        ESQUEMA_PLATILLO,
      );
      return json({ platillo: out });
    }

    if (accion === "bascula") {
      if (!body.imagen) return json({ error: "Falta la imagen" }, 400);
      const out = await gemini(
        [
          { text: `Esta es una captura de la app de una báscula de bioimpedancia. Extrae los datos tal como aparecen, sin calcular ni inventar nada. Si un dato no aparece, déjalo en null. Convierte libras a kg si es necesario. No confundas el peso de un componente (kg) con su porcentaje (%).` },
          { inline_data: { mime_type: body.mime || "image/jpeg", data: body.imagen } },
        ],
        ESQUEMA_BASCULA,
      );
      return json({ bascula: out });
    }

    if (accion === "texto") {
      if (!body.descripcion) return json({ error: "Falta la descripción" }, 400);
      const out = await gemini(
        [{ text: `El usuario comió esto: "${body.descripcion}". Estima porción, calorías y macros.` }],
        ESQUEMA_PLATILLO,
      );
      return json({ platillo: out });
    }

    if (accion === "preguntar") {
      const historial = (body.historial || [])
        .slice(-8)
        .map((m: { rol: string; texto: string }) => `${m.rol === "yo" ? "Usuario" : "Nutriólogo"}: ${m.texto}`)
        .join("\n");
      const out = await gemini(
        [{
          text: `Platillo registrado (JSON): ${JSON.stringify(body.platillo)}
Conversación previa:
${historial || "(ninguna)"}
Pregunta o corrección del usuario: "${body.pregunta}"
Si el usuario corrige algo (cantidad, ingrediente, preparación), pon cambia_platillo=true y regresa el platillo completo corregido.
Si solo pregunta, responde breve y pon cambia_platillo=false.`,
        }],
        ESQUEMA_RESPUESTA,
      );
      return json(out);
    }

    return json({ error: "Acción no válida" }, 400);
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
});
