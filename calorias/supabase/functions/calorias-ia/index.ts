// =====================================================
// Calorías Familia — función "calorias-ia"
// Recibe la foto (o la descripción) del platillo y le pregunta a Gemini.
// También lee capturas/PDF de salud (sueño, actividad, ECG).
// La llave NUNCA va aquí: se guarda como secreto GEMINI_API_KEY en
// Supabase > Edge Functions > Secrets. (Opcional: GEMINI_MODEL)
// =====================================================

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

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
    agua_kg: N("Masa de agua corporal en kg, si la da en kg"),
    proteina_kg: N("Masa proteica en kg, si la da en kg"),
    grasa_subcut_pct: N("Grasa subcutánea en %"),
    whr: N("WHR, proporción cintura-cadera"),
    smi: N("SMI, índice de masa muscular esquelética (kg/m²)"),
    puntuacion_corporal: N("Puntuación corporal sobre 100"),
    seg_grasa_brazo_izq: N("Grasa del brazo izquierdo en kg (análisis segmental)"),
    seg_grasa_brazo_der: N("Grasa del brazo derecho en kg"),
    seg_grasa_torso: N("Grasa del torso en kg"),
    seg_grasa_pierna_izq: N("Grasa de la pierna izquierda en kg"),
    seg_grasa_pierna_der: N("Grasa de la pierna derecha en kg"),
    seg_musculo_brazo_izq: N("Músculo del brazo izquierdo en kg (balance muscular)"),
    seg_musculo_brazo_der: N("Músculo del brazo derecho en kg"),
    seg_musculo_torso: N("Músculo del torso en kg"),
    seg_musculo_pierna_izq: N("Músculo de la pierna izquierda en kg"),
    seg_musculo_pierna_der: N("Músculo de la pierna derecha en kg"),
  },
  required: ["es_bascula", "peso_kg"],
};

const S = (d: string) => ({ type: "STRING", nullable: true, description: d });
const ESQUEMA_SALUD = {
  type: "OBJECT",
  properties: {
    registros: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          tipo: { type: "STRING", enum: ["sueno", "actividad", "ejercicio", "ecg", "bascula", "estudio", "otro"] },
          imagenes: { type: "ARRAY", items: { type: "INTEGER" }, description: "Números (desde 1) de los archivos que usaste para este registro" },
          fecha: S("Fecha YYYY-MM-DD a la que corresponde"),
          resumen: S("Una frase corta en español con lo más importante"),
          // sueño
          puntuacion_sueno: N("Puntuación del sueño (0-100)"),
          puntuacion_energia: N("Puntuación de energía (0-100)"),
          hora_dormir: S("Hora en que se durmió, HH:MM en 24 h"),
          hora_despertar: S("Hora en que despertó, HH:MM en 24 h"),
          tiempo_cama_min: N("Tiempo en la cama, en minutos"),
          horas_sueno_min: N("Horas de sueño (de dormirse a despertar), en minutos"),
          sueno_real_min: N("Tiempo de sueño real, en minutos"),
          eficiencia_pct: N("Eficiencia del sueño en %"),
          latencia_min: N("Latencia del sueño en minutos"),
          despierto_min: N("Fase despierto, minutos"),
          rem_min: N("Fase REM, minutos"),
          ligero_min: N("Fase ligero, minutos"),
          profundo_min: N("Fase profundo, minutos"),
          fc_sueno_ppm: N("Frecuencia cardiaca promedio durante el sueño, ppm"),
          vfc_ms: N("Variabilidad de la frecuencia cardiaca (VFC/HRV) durante el sueño, ms"),
          resp_min: N("Frecuencia respiratoria durante el sueño, respiraciones por minuto"),
          spo2_prom: N("Oxígeno en sangre promedio durante el sueño, %"),
          spo2_min: N("Oxígeno en sangre mínimo durante el sueño, %"),
          temp_piel_dif: N("Temperatura de la piel al dormir, diferencia contra la referencia en °C"),
          ronquidos_min: N("Tiempo roncando en minutos"),
          siesta_min: N("Duración de la siesta añadida, en minutos"),
          siesta_horario: S("Horario de la siesta, ej. 06:48–07:20"),
          // actividad del día
          pasos: N("Pasos del día"),
          tiempo_actividad_min: N("Tiempo de actividad del día, minutos"),
          kcal_actividad: N("Calorías de la actividad, kcal"),
          kcal_total: N("Total de calorías quemadas del día, kcal"),
          distancia_km: N("Distancia durante la actividad del día, km"),
          pisos: N("Pisos subidos"),
          tiempo_ejercicio_min: N("Tiempo de ejercicio del día, minutos"),
          min_fc_elevada: N("Tiempo de actividad con ritmo cardiaco elevado, minutos"),
          kcal_ejercicio: N("Calorías del ejercicio del día, kcal"),
          fc_reposo_ppm: N("Frecuencia cardiaca en reposo, ppm"),
          // un entrenamiento
          ej_tipo: S("Tipo de entrenamiento, ej. Caminata, Pesas, Caminadora, Remo"),
          ej_hora: S("Hora de inicio del entrenamiento HH:MM en 24 h"),
          ej_duracion_min: N("Duración del entrenamiento en minutos (con decimales si trae segundos)"),
          ej_kcal: N("Calorías del entrenamiento"),
          ej_distancia_km: N("Distancia del entrenamiento en km"),
          ej_fc_prom: N("Ritmo cardiaco promedio del entrenamiento"),
          ej_fc_max: N("Ritmo cardiaco máximo del entrenamiento"),
          ej_automatico: { type: "BOOLEAN", nullable: true, description: "true si dice (automático)" },
          // electrocardiograma
          ecg_resultado: S("Resultado del ECG tal como aparece, ej. Ritmo sinusal"),
          ecg_fc_ppm: N("Frecuencia cardiaca promedio del ECG, ppm"),
          ecg_hora: S("Hora del registro del ECG, HH:MM en 24 h"),
          ecg_sintomas: S("Síntomas informados"),
          // otro estudio
          estudio_nombre: S("Nombre del estudio o análisis, si es otro documento médico"),
        },
        required: ["tipo", "imagenes"],
      },
    },
  },
  required: ["registros"],
};

const GUIA_SALUD = `Lees capturas de pantalla de Samsung Health (teléfono o reloj Galaxy Watch), reportes PDF de Samsung Health Monitor (ECG) y reportes de básculas.
Extraes los datos tal como aparecen, sin calcular, estimar ni inventar. Si un dato no aparece, déjalo en null.
Convierte duraciones a minutos: "5h 35min" = 335, "00:12:05" = 12.1, "6 h 57 min" = 417. Horas siempre en formato 24 h.
No interpretes ni opines sobre la salud. Todo en español de México.`;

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

async function gemini(parts: unknown[], schema: unknown, sistema: string = GUIA, espera = 30000, cuidadoso = false) {
  const key = llave();
  if (!key) {
    const vistos = Object.keys(Deno.env.toObject()).filter((k) => /gemini|api|key|google|calor/i.test(k) && !k.startsWith("SUPABASE_"));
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
      if (pensar) generationConfig.thinkingConfig = m.startsWith("gemini-2") ? { thinkingBudget: cuidadoso ? 4096 : 0 } : { thinkingLevel: cuidadoso ? "medium" : "low" };
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), Math.min(espera, resta - 3000));
      const t0 = Date.now();
      let r: Response;
      try {
        r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, {
          method: "POST",
          signal: ctrl.signal,
          headers: { "Content-Type": "application/json", "x-goog-api-key": key },
          body: JSON.stringify({ systemInstruction: { parts: [{ text: sistema }] }, contents: [{ role: "user", parts }], generationConfig }),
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
          { text: `Este es un reporte (captura o PDF) de una báscula de bioimpedancia, normalmente RENPHO MorphoScan de 8 electrodos ("Informe de análisis de composición corporal"). Extrae los datos tal como aparecen, sin calcular ni inventar nada. Si un dato no aparece, déjalo en null. Convierte libras a kg si es necesario. No confundas el peso de un componente (kg) con su porcentaje (%): si el agua o la proteína vienen en kg, ponlas en agua_kg / proteina_kg y deja agua_pct / proteina_pct en null salvo que el % aparezca escrito. "Peso corporal sin grasa" es masa_magra_kg; "Masa muscular" es musculo_kg; "Masa ósea" es hueso_kg; "Tasa Metabólica Basal" es metabolismo_kcal. Del "Análisis segmental de grasa" toma los kg de grasa de cada brazo, torso y pierna; del "Balance muscular" toma los kg de músculo de cada segmento. En cada zona aparecen 3 números: el PRIMERO (en kg, junto a "Alto/Estándar") es la medida; el segundo es un % y el tercero es el "valor estándar" de referencia: ignora esos dos. La fecha de la prueba va en fecha (YYYY-MM-DD) y la hora en hora (HH:MM, 24 h).` },
          { inline_data: { mime_type: body.mime || "image/jpeg", data: body.imagen } },
        ],
        ESQUEMA_BASCULA,
        undefined,
        50000,
        true,
      );
      return json({ bascula: out });
    }

    if (accion === "salud") {
      const archivos = (body.archivos || []).filter((a: { data?: string }) => a && a.data).slice(0, 12);
      if (!archivos.length) return json({ error: "Faltan las capturas" }, 400);
      const hoy = /^\d{4}-\d{2}-\d{2}$/.test(body.hoy || "") ? body.hoy : new Date().toISOString().slice(0, 10);
      const parts: unknown[] = [{
        text: `Hoy es ${hoy}. Te mando ${archivos.length} archivo(s), numerados en orden desde 1.
Agrupa la información en registros:
- "sueno": todo lo del sueño de una noche (puntuación, fases, horas, frecuencia cardiaca, VFC, respiración, oxígeno, temperatura, ronquidos, y la puntuación de energía de esa mañana). Junta en UN solo registro todas las capturas de la misma noche. La fecha es la del día en que despertó.
- "actividad": el resumen del día (pasos, tiempo de actividad, calorías, distancia, pisos, tiempo de ejercicio). Un registro por día.
- "ejercicio": cada entrenamiento individual (ej. "Caminata (automático) 11:14 a.m. 00:12:05 1 km") es su propio registro.
- "ecg": un electrocardiograma (Samsung Health Monitor).
- "bascula": reporte de báscula de composición corporal (solo marca el tipo y la fecha, no llenes sus datos).
- "estudio": otro documento médico (análisis de laboratorio, etc.).
- "otro": si no tiene que ver con salud.
Si dice "Hoy" usa ${hoy}; si dice "Ayer", el día anterior. Si la fecha no aparece, deja fecha en null.
En "imagenes" pon los números de los archivos que usaste para cada registro.

Cómo se llama cada dato en Samsung Health (búscalos todos, pueden venir en distintas capturas de la misma noche o del mismo día):
- Sueño: "Puntuación del sueño" → puntuacion_sueno; "Tiempo en la cama" (ej. 6 h 57 min, 11:50 p.m. - 6:47 a.m.) → tiempo_cama_min; "Horas de sueño" → horas_sueno_min y su horario → hora_dormir / hora_despertar; "Tiempo de sueño real" → sueno_real_min; "Eficiencia del sueño" → eficiencia_pct; "Latencia del sueño" → latencia_min; fases "Despierto / REM / Ligero / Profundo" → despierto_min / rem_min / ligero_min / profundo_min; "Frecuencia cardiaca durante el sueño" (promedio) → fc_sueno_ppm; "Variabilidad de la frecuencia cardiaca durante el sueño" (ms) → vfc_ms; "Frecuencia respiratoria durante el sueño" → resp_min; "Oxígeno en la sangre" → spo2_prom (si dice "No hay datos", null); "Temperatura de la piel" → temp_piel_dif; "Ronquido" → ronquidos_min; "Puntuación energía" → puntuacion_energia (si hay varias, la más reciente).
- Siesta: si dice "1 siesta añadida" o hay un segundo horario de sueño (ej. 6:48 a.m. - 7:20 a.m.), ponla en siesta_min y siesta_horario. hora_dormir / hora_despertar son de la noche principal. Puntuación, horas de sueño y sueño real van tal como los muestra la pantalla principal (ya incluyen la siesta); las fases, FC, VFC y demás son de la noche principal. Todo va en el MISMO registro de sueño del día.
- Actividad diaria: "Pasos" → pasos; "Tiempo de actividad" → tiempo_actividad_min; "Calorías de la actividad" → kcal_actividad; "Total de calorías quemadas" → kcal_total; "Distancia durante la actividad" → distancia_km; "Pisos" → pisos; "Tiempo de ejercicio" → tiempo_ejercicio_min; "Tiempo de actividad con ritmo cardiaco elevado" → min_fc_elevada; "Calorías del ejercicio" → kcal_ejercicio. Las metas (ej. "/6,000") NO son el dato.
Revisa cada archivo completo, de arriba abajo, antes de responder. No dejes en null un dato que sí aparece.`,
      }];
      archivos.forEach((a: { data: string; mime?: string }, i: number) => {
        parts.push({ text: `Archivo ${i + 1}:` });
        parts.push({ inline_data: { mime_type: a.mime || "image/jpeg", data: a.data } });
      });
      const out = await gemini(parts, ESQUEMA_SALUD, GUIA_SALUD, 55000, true);
      return json(out);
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
