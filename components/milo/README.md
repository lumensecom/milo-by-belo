# Milo by belo

El copiloto en forma de personaje: una rana de peluche animada, sin fondo, que reacciona a lo que hace la IA.

## Usarlo en la app (Next.js)

1. Copia `assets/*` a `public/milo/`.
2. Copia `Milo.tsx`, `milo-player.js`, `milo.css`, `eventos.ts` y `useMilo.ts` a `components/milo/`.
3. Importa `milo.css` una vez (en `app/layout.tsx`).
4. Úsalo:

```tsx
import { Milo } from "@/components/milo/Milo";

<Milo estado="pensando" ancho={180} />
<Milo estado="tu-manejas" texto={["¿Lo", "apruebas?"]} />
```

| Estado | Cuándo | Qué hace |
|---|---|---|
| `idle` | no pasa nada | respira, parpadea y mira a los lados (loop) |
| `pensando` | el modelo está procesando | el loop de idle, ladeado y con burbuja «...» |
| `hablando` | está saliendo el texto de la respuesta | habla y mueve las manos (loop) |
| `tu-manejas` | la IA propone una operación y espera aprobación | gorra de chofer y timón, sticker «Tú manejas» |
| `hoy-conviene` | la tasa está fuera de lo normal, hacia el lado bueno | billete y pulgar arriba, «¡Día bueno!» |
| `mejor-espera` | la tasa está fuera de lo normal, hacia el lado malo | mano de «espera» y reloj de arena, «Día raro» |
| `alerta` | fraude, cobro raro, tope o retención | brinco de susto y manos de «espera», «¡Ojo!» |
| `presupuesto` | un gasto se pasó o hay que revisarlo, sin urgencia | lupa y recibo (loop), «¿Y el presupuesto?» |
| `ahorre` | la persona ahorró o apartó plata | abraza la alcancía con confeti (loop), «¡Ahorraste!» |
| `cero-deudas` | Milo frenó un cobro o la persona canceló una deuda | corta una tarjeta con tijeras (loop), «Cobro frenado» |
| `impuestos` | se apartó la plata de la DIAN | mete billetes en un sobre sellado (loop), «Lo de la DIAN, listo» |
| `meta-cumplida` | la persona llegó a su meta de ahorro | levanta un trofeo (loop), «Meta cumplida» |
| `todo-bajo-control` | resumen sin novedades | se pone gafas y cruza los brazos, «Todo bajo control» |

**Guía completa de cuándo usar cada expresión (con ejemplos de mensaje):** [docs/mascota/expresiones-milo.md](../../docs/mascota/expresiones-milo.md).

Los cambios de estado se encadenan solos: si Milo está en una reacción, primero vuelve a la pose neutra (el mismo clip al revés) y luego pasa al siguiente estado.

## Milo es la cara de todos los agentes

Al usuario le da igual qué agente trabaja por detrás: siempre le habla Milo. Ningún agente pinta la interfaz; cada uno emite un **`EventoMilo`** ([eventos.ts](eventos.ts)) y Milo decide la cara, el texto y el orden.

```ts
const milo = useMilo();

// capa de decisión (Carlos)
milo.emitir({ agente: "cambio", tipo: "trabajando", mensaje: "Reviso la tasa de hoy…" });
milo.emitir({ agente: "cambio", tipo: "dia-raro", mensaje: "Hoy el dólar está bajo. Si no necesitas los pesos ya, podrías esperar.", cifra: "−1,4 % frente a su promedio de 20 días" });

// operación real por el MCP de belo: la persona aprueba con el link y el código
milo.emitir({ agente: "belo", tipo: "pide-aprobacion", mensaje: "Te propongo cambiar US$200. ¿Lo apruebas?",
  aprobacion: { monto: "200 dólares digitales", recibe: "$698.400", tasa: "$3.492 por dólar",
                comision: "$3.100", desde: "tu saldo en dólares digitales", venceEn, url } });
milo.resolverAprobacion(); // cuando belo confirma o la persona rechaza

<Milo estado={milo.estado} texto={milo.evento?.sticker} />
```

| `tipo` del evento | Cara de Milo | Para qué |
|---|---|---|
| `trabajando` | `pensando` | el agente calcula o consulta |
| `explica` | `hablando` | explicación o recibo |
| `pide-aprobacion` | `tu-manejas` | toda operación: **la persona aprueba en belo** (link o notificación de la app). Mostrar siempre monto, comisión, tasa, vencimiento y de qué saldo sale |
| `oportunidad` | `hoy-conviene` («¡Día bueno!») | tasa alta o ruta más barata, **siempre con `cifra`** |
| `dia-raro` | `mejor-espera` («Día raro») | tasa fuera de su rango, hacia el lado malo |
| `alerta` | `alerta` / `presupuesto` | fraude, cobro raro, tope o retención |
| `logro` | `ahorre` / `meta-cumplida` / `cero-deudas` / `impuestos` | según `tema` |
| `todo-bien` | `todo-bajo-control` | resumen sin novedades |

**Cola:** un evento a la vez; uno más urgente interrumpe (alerta > aprobación > tasa > logro > explicación). `pide-aprobacion` se queda hasta que se resuelve o vence el link (15 min).

**Textos:** nunca prometer adivinar el día («cambia hoy que va a subir»). Decir qué pasa con la cifra al lado («está 1,2 % sobre su promedio») y que no es seguro.

**Clips:** todos los estados tienen clip propio menos `pensando`, que usa el loop de idle con la burbuja. Para cambiar un clip, solo cambia `archivo` en `ESTADOS` de `milo-player.js`.

## Ver la demo sin la app

Solo en el repo de coordinación (`milo/demo.html`, que lee los clips de `milo/assets/`). En el repo del producto, Milo se ve en la app (`npm run dev`).

```bash
cd milo
npx serve .        # o: python -m http.server 8080
```
Abre `http://localhost:3000/demo.html` (o el puerto 8080). Tiene que ser con servidor: abriendo el archivo directamente los clips no cargan.

## Cómo están hechos los clips

Cada `.mp4` tiene **alfa apilado**: arriba Milo a color, abajo su silueta en blanco y negro. `milo-player.js` los combina en un `<canvas>`, así se ve sin fondo en cualquier navegador, incluido Safari de iPhone.

Agregar un clip nuevo (de Google Flow, fondo gris liso, 9:16; prompts en [prompts-flow.md](prompts-flow.md)):

Los scripts están en `herramientas/` (repo de coordinación) y en `tools/` (repo del producto). Son los mismos.

1. Sacar los cuadros a 720×1280: `ffmpeg -i clip.mp4 -vf "fps=24,scale=720:1280" w/<nombre>/rgb/%04d.png`
2. Borrar el fondo: `python herramientas/matte.py isnet-general-use w/<nombre>/rgb w/<nombre>/a` (necesita `pip install "rembg[cpu]" scipy`)
3. Dejar el interior opaco: `python herramientas/solido.py . <nombres...>`. **No saltarse este paso:** rembg deja la panza crema transparente en algunos cuadros, y sobre blanco no se nota.
4. Recortar y limpiar el borde gris: `python herramientas/prep.py . <nombres...>`. Incluye **todos** los clips para que el encuadre sea igual en todos; hoy da 720×1142 desde (0,0). Si sale más grande, algo (confeti, una cámara que se acerca) se sale del cuadro: hay que recortar ese clip y no agrandar el de todos.
5. Armar el MP4 apilado (ancho 480) con ffmpeg (`vstack` del color y la silueta). Si es una reacción, también la versión `-reversa` (`-vf reverse`). Si es un loop que no arranca en la pose neutra, se arma de ida y vuelta (`split`, `reverse`, `concat`).
6. Revisar sobre **fondo oscuro**, no blanco, y agregar el estado en `ESTADOS` de `milo-player.js`.
