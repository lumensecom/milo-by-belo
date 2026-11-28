// Milo by belo · reproductor de clips con transparencia.
//
// Cada clip es un MP4 normal con «alfa apilado»: la mitad de arriba es Milo a
// color y la mitad de abajo es su silueta (blanco = Milo, negro = fondo). Aquí
// se combinan las dos mitades en un <canvas>, así Milo se ve sin fondo en
// cualquier navegador (incluido Safari de iPhone).
//
// Sin dependencias. Lo usan el componente React (Milo.tsx) y la demo (demo.html).

/**
 * Estados que entiende Milo.
 * Los que dicen «prestado» todavía no tienen clip propio y usan el de otro
 * estado. Cuando llegue el clip de Flow, solo se cambia `archivo` aquí: el
 * resto de la app no se entera.
 */
export const ESTADOS = {
  idle: { tipo: "loop", archivo: "milo-idle.mp4" },
  pensando: { tipo: "loop", archivo: "milo-idle.mp4" }, // prestado: idle + burbuja «...» (falta milo-pensando)
  hablando: { tipo: "loop", archivo: "milo-hablando.mp4" },
  "tu-manejas": { tipo: "reaccion", archivo: "milo-tu-manejas", texto: ["Tú", "manejas"] },
  // No promete adivinar el día: solo dice que la tasa está fuera de lo normal.
  "hoy-conviene": { tipo: "reaccion", archivo: "milo-hoy-conviene", texto: ["¡Día", "bueno!"] },
  "mejor-espera": { tipo: "reaccion", archivo: "milo-mejor-espera", texto: ["Día", "raro"] },
  alerta: { tipo: "reaccion", archivo: "milo-alerta", texto: ["¡Ojo!", "revisa esto"] },
  presupuesto: { tipo: "loop", archivo: "milo-presupuesto.mp4", texto: ["¿Y el", "presupuesto?"] },
  // Prestados hasta que existan sus clips (ver docs/mascota/prompts-flow-2.md):
  "cero-deudas": { tipo: "reaccion", archivo: "milo-hoy-conviene", texto: ["Cobro", "frenado"] },
  ahorre: { tipo: "reaccion", archivo: "milo-hoy-conviene", texto: ["¡Ahorraste!", ""] },
  impuestos: { tipo: "reaccion", archivo: "milo-tu-manejas", texto: ["Lo de la", "DIAN, listo"] },
  "meta-cumplida": { tipo: "reaccion", archivo: "milo-hoy-conviene", texto: ["Meta", "cumplida"] },
  "todo-bajo-control": { tipo: "quieto", texto: ["Todo bajo", "control"] },
};

export class MiloPlayer {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {{ base?: string, onCambio?: (info: {estado: string, fase: string}) => void }} opciones
   *   base: carpeta donde están los clips (por defecto "/milo/").
   */
  constructor(canvas, { base = "/milo/", onCambio } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d", { willReadFrequently: true });
    this.base = base.endsWith("/") ? base : base + "/";
    this.onCambio = onCambio;
    this.estado = null;
    this.reaccionActual = null; // reacción en pantalla (hay que deshacerla antes de cambiar)
    this.cola = Promise.resolve();
    this.raf = 0;
    this.video = document.createElement("video");
    Object.assign(this.video, { muted: true, playsInline: true, preload: "auto", crossOrigin: "anonymous" });
    this.video.setAttribute("playsinline", "");
    this.tmp = document.createElement("canvas");
    this.tmpCtx = this.tmp.getContext("2d", { willReadFrequently: true });
    this.cache = new Map();
    this.quieto = new Image();
    this.quieto.src = this.base + "milo-neutral.png";
  }

  /** Precarga los clips para que el primer cambio no tarde. */
  precargar() {
    const urls = [];
    for (const e of Object.values(ESTADOS)) {
      if (e.tipo === "loop") urls.push(e.archivo);
      if (e.tipo === "reaccion") urls.push(e.archivo + ".mp4", e.archivo + "-reversa.mp4");
    }
    return Promise.all(urls.map((u) => this.#blob(u).catch(() => null)));
  }

  /** Cambia el estado. Los cambios se encadenan: nunca se cortan a la mitad. */
  setEstado(estado) {
    if (!ESTADOS[estado]) estado = "idle";
    if (estado === this.estadoPedido) return;
    this.estadoPedido = estado;
    this.cola = this.cola
      .then(() => this.#ir(estado))
      .catch((e) => {
        // Si un clip no carga, Milo se queda quieto en vez de desaparecer.
        console.warn("[Milo]", e);
        this.reaccionActual = null;
        this.#parar();
        this.#dibujarQuieto();
      });
  }

  destruir() {
    cancelAnimationFrame(this.raf);
    this.video.pause();
    this.video.removeAttribute("src");
    for (const u of this.cache.values()) URL.revokeObjectURL(u);
  }

  async #ir(estado) {
    if (estado !== this.estadoPedido) return; // llegó otro cambio mientras tanto
    // 1. Si hay una reacción en pantalla, Milo vuelve a la pose neutra (clip al revés).
    if (this.reaccionActual) {
      const r = this.reaccionActual;
      this.reaccionActual = null;
      this.#avisar(r, "volviendo");
      await this.#reproducir(ESTADOS[r].archivo + "-reversa.mp4", { loop: false });
    }
    const def = ESTADOS[estado];
    this.estado = estado;
    if (def.tipo === "quieto") {
      this.#parar();
      this.#dibujarQuieto();
      this.#avisar(estado, "listo");
    } else if (def.tipo === "loop") {
      this.#avisar(estado, "listo");
      this.#reproducir(def.archivo, { loop: true }); // no se espera: sigue hasta el próximo cambio
    } else {
      this.#avisar(estado, "entrando");
      await this.#reproducir(def.archivo + ".mp4", { loop: false });
      this.reaccionActual = estado; // se queda en el último cuadro
      this.#avisar(estado, "listo");
    }
  }

  #avisar(estado, fase) {
    this.onCambio?.({ estado, fase });
  }

  async #blob(nombre) {
    if (!this.cache.has(nombre)) {
      const res = await fetch(this.base + nombre);
      if (!res.ok) throw new Error(`No se pudo cargar ${nombre}`);
      this.cache.set(nombre, URL.createObjectURL(await res.blob()));
    }
    return this.cache.get(nombre);
  }

  #parar() {
    cancelAnimationFrame(this.raf);
    this.video.pause();
    this.video.onended = null;
  }

  async #reproducir(nombre, { loop }) {
    this.#parar();
    const v = this.video;
    v.loop = loop;
    v.src = await this.#blob(nombre);
    await new Promise((ok) => {
      if (v.readyState >= 2) ok();
      else v.addEventListener("loadeddata", ok, { once: true });
    });
    const fin = new Promise((ok) => (v.onended = ok));
    try {
      await v.play();
    } catch {
      // Autoplay bloqueado (raro, el video va sin sonido): se muestra el último cuadro.
      v.currentTime = Math.max(0, v.duration - 0.05);
      await new Promise((ok) => v.addEventListener("seeked", ok, { once: true }));
      this.#dibujarVideo();
      return;
    }
    const pintar = () => {
      this.#dibujarVideo();
      this.raf = requestAnimationFrame(pintar);
    };
    pintar();
    if (!loop) {
      await fin;
      cancelAnimationFrame(this.raf);
      this.#dibujarVideo();
    }
  }

  #dibujarVideo() {
    const v = this.video;
    const w = v.videoWidth;
    const h = v.videoHeight / 2;
    if (!w || !h) return;
    if (this.tmp.width !== w || this.tmp.height !== h * 2) {
      this.tmp.width = w;
      this.tmp.height = h * 2;
    }
    this.tmpCtx.drawImage(v, 0, 0);
    const color = this.tmpCtx.getImageData(0, 0, w, h);
    const alfa = this.tmpCtx.getImageData(0, h, w, h).data;
    const px = color.data;
    for (let i = 3; i < px.length; i += 4) px[i] = alfa[i - 2]; // canal verde de la silueta
    this.#ajustar(w, h);
    this.ctx.putImageData(color, 0, 0);
  }

  #dibujarQuieto() {
    const img = this.quieto;
    const pintar = () => {
      this.#ajustar(img.naturalWidth, img.naturalHeight);
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      this.ctx.drawImage(img, 0, 0);
    };
    if (img.complete && img.naturalWidth) pintar();
    else img.addEventListener("load", pintar, { once: true });
  }

  #ajustar(w, h) {
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
  }
}
