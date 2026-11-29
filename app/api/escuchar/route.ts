import Groq from "groq-sdk";
import { dirDe, permitir } from "@/lib/limite-uso";

export const dynamic = "force-dynamic";

/** Whisper en Groq: multilingüe, rápido y en el plan gratis. Misma llave que usa el chat. */
const MODELO = "whisper-large-v3-turbo";
/** 25 MB es el tope del plan gratis; una frase hablada pesa unos pocos cientos de KB. */
const MAX_BYTES = 25 * 1024 * 1024;

/**
 * POST /api/escuchar  (multipart/form-data con el campo `audio`)
 *
 * Transcribe lo que dijo la persona. A diferencia del reconocimiento del navegador, esto funciona
 * en cualquier navegador: Brave, Firefox y Safari incluidos. El audio no se guarda en ningún lado.
 */
export async function POST(peticion: Request) {
  // Cada llamada gasta cuota de Whisper: se limita por dirección, igual que el chat y la voz.
  if (!permitir(`escuchar:${dirDe(peticion)}`, 20)) return Response.json({ texto: "", motivo: "muy-rapido" }, { status: 429, headers: { "Retry-After": "30" } });
  const llave = process.env.GROQ_API_KEY;
  if (!llave) return Response.json({ texto: "", motivo: "sin-oido" }, { status: 503 });

  let audio: File | null = null;
  try {
    const formulario = await peticion.formData();
    const campo = formulario.get("audio");
    if (campo instanceof File) audio = campo;
  } catch {
    return Response.json({ texto: "", motivo: "audio-ilegible" }, { status: 400 });
  }

  if (!audio || audio.size === 0) return Response.json({ texto: "", motivo: "sin-audio" }, { status: 400 });
  if (audio.size > MAX_BYTES) return Response.json({ texto: "", motivo: "muy-largo" }, { status: 413 });

  try {
    const cliente = new Groq({ apiKey: llave });
    const transcripcion = await cliente.audio.transcriptions.create({
      file: audio,
      model: MODELO,
      language: "es",
      temperature: 0,
      // Guía de estilo, no instrucciones: ayuda a escribir bien lo que dice alguien hablando de su dinero.
      prompt: "Conversación sobre dinero: dólares, pesos colombianos, TRM, Belo, impuestos, cambio de divisas.",
    });
    return Response.json({ texto: (transcripcion.text ?? "").trim() });
  } catch (error: unknown) {
    const status = (error as { status?: number }).status;
    // 429 es el límite del plan gratis: no es un fallo del micrófono y conviene distinguirlo.
    if (status === 429) return Response.json({ texto: "", motivo: "muy-rapido" }, { status: 429 });
    return Response.json({ texto: "", motivo: "no-pude-oir" }, { status: 502 });
  }
}
