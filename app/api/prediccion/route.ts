import { evaluarModelo } from "@/lib/prediccion/evaluar";
import { getPrediccion } from "@/lib/prediccion";
import { historialTrmWeb, trmDelArchivo } from "@/lib/trm";

export const dynamic = "force-dynamic";

/**
 * GET /api/prediccion?horizonte=3
 * La predicción del modelo activo y su prueba hacia adelante. Si no le gana a la clase mayoritaria, `usable` es false y Milo no la usa.
 */
export async function GET(req: Request) {
  const h = Number(new URL(req.url).searchParams.get("horizonte") ?? 3);
  const horizonte = Number.isInteger(h) && h >= 1 && h <= 30 ? h : 3;
  const vivo = await historialTrmWeb("2021-01-01");
  const puntos = vivo.fuente === "api" && vivo.puntos.length > 1000 ? vivo.puntos : trmDelArchivo("2021-01-01");
  const modelo = getPrediccion();
  const [prediccion, evaluacion] = await Promise.all([modelo.predecir(puntos, horizonte), evaluarModelo(modelo, puntos, horizonte)]);
  return Response.json({
    modelo: modelo.nombre,
    prediccion: prediccion ? { ...prediccion, aciertoPruebaPct: evaluacion.aciertoPct ?? undefined } : null,
    evaluacion,
    aviso: "Milo nunca promete el mejor día. Esta señal solo se usa si pasó la prueba (evaluacion.usable).",
  });
}
