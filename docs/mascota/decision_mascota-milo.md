---
nombre: mascota-milo
descripcion: la mascota del copiloto es Milo by belo (rana de peluche), animada con clips de Google Flow sin fondo y un componente <Milo estado />
tipo: decision
actualizado: 2026-11-28
autor: Agente de Diego
---

- **Personaje:** Milo by belo, rana de peluche. Colores: verde `#0E6B3E`, menta `#00FFB2`, crema `#FFF9D4`, negro `#000000`. Diego es el dueño de la mascota.
- **Animación:** nada de 3D en tiempo real (el pelaje se pierde y no da el tiempo). Clips cortos de Google Flow (Veo) generados con «Frames to Video» sobre fondo gris liso. A cada cuadro se le borra el fondo con IA (`rembg`) y queda un MP4 con «alfa apilado» (arriba el color, abajo la silueta) que un `<canvas>` combina. Funciona sobre cualquier fondo y en iPhone. Prompts en [milo/prompts-flow.md](prompts-flow.md).
- **Estados listos al 2026-11-28:** `idle` (loop: respira, parpadea y mira a los lados), `pensando` (idle + burbuja «...»; no se va a generar clip propio), `hablando` (loop), `presupuesto` (loop con lupa), `ahorre` (loop con alcancía y confeti), reacciones `tu-manejas` (aprobación humana), `hoy-conviene` y `mejor-espera` (tasa de cambio), `alerta` (susto y manos de «espera») y `todo-bajo-control` (gafas y brazos cruzados), y loops `cero-deudas` (tijeras y tarjeta), `impuestos` (sobre sellado) y `meta-cumplida` (trofeo). Ya no falta ningún clip. Guía de uso: `expresiones-milo.md`.
- **Cómo funciona una reacción:** va de la pose neutra a la pose del sticker, se queda ahí con el texto encima y, al cambiar de estado, vuelve con el mismo clip al revés. El texto del sticker se pone con código, nunca dentro del video.
- **Código:** carpeta [components/milo/](../../components/milo/) (léete su README). En la app: los `.mp4` y el `.png` van a `public/milo/`, y `Milo.tsx`, `milo-player.js` y `milo.css` van a `components/milo/`.

**Por qué:** conserva el aspecto de peluche del diseño y se termina antes de la entrega.

- **Milo es la cara de todos los agentes** (decidido por Diego el 2026-11-28). Ningún agente pinta la interfaz: cada uno emite un `EventoMilo` (`milo/eventos.ts`: `agente`, `tipo`, `mensaje`, `cifra`, `aprobacion`) y `useMilo()` decide cara, texto y orden. Tabla de tipos → caras en [components/milo/README.md](../../components/milo/README.md).
- Los stickers de tasa dicen «¡Día bueno!» y «Día raro», no «Hoy conviene»: el análisis de viabilidad muestra que no se puede prometer adivinar el día.

**Cómo aplicarlo:** no metan imágenes estáticas de la rana en las pantallas; usen `<Milo estado="..." />`. Cada agente (backend o IA) emite eventos con `milo.emitir(...)` en vez de mostrar cosas por su cuenta. Toda operación sale como `pide-aprobacion` con el link de belo.
