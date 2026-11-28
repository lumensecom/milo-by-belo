// Íconos propios de la app, dibujados en SVG al estilo de los de Belo: formas planas, colores suaves y un detalle morado.
// Reemplazan a los emojis. Cada uno cabe en una baldosa; se usan con <Ico n="globo" />.
import type { ReactNode } from "react";

export type NombreIco =
  | "globo" | "tether" | "venezuela" | "qr" | "cerdito" | "regalo" | "oro" | "tarjeta" | "bitcoin" | "calendario" | "cambio" | "belopay" | "pix"
  | "etiqueta" | "hotel" | "belo-air" | "payoneer" | "euro" | "colombia" | "argentina" | "brasil" | "mexico" | "chile" | "peru"
  | "escudo" | "lupa" | "recibo" | "palmera" | "casa" | "auto" | "dinero" | "libros" | "diana" | "exterior" | "instante" | "gpay"
  | "microfono" | "chat" | "cuadricula" | "enviar" | "plan" | "impuestos" | "tasas" | "tether-liso";

const G = (id: string, a: string, b: string) => (
  <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={a} /><stop offset="1" stopColor={b} /></linearGradient></defs>
);
/** Insignia morada de «sale/entra» que Belo pone en sus atajos. */
const Flecha = () => (
  <g><circle cx="49" cy="49" r="10" fill="#5818d7" stroke="#fff" strokeWidth="2.5" /><path d="M45 53l8-8M47 45h6v6" stroke="#fff" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" /></g>
);
const Bandera = ({ id, children }: { id: string; children: ReactNode }) => (
  <g>
    <clipPath id={id}><circle cx="32" cy="32" r="22" /></clipPath>
    <g clipPath={`url(#${id})`}>{children}</g>
    <circle cx="32" cy="32" r="22" fill="none" stroke="#00000014" strokeWidth="1.5" />
  </g>
);

const D: Record<NombreIco, ReactNode> = {
  globo: (<g>{G("gl", "#5db7ff", "#2f7fe0")}<circle cx="30" cy="30" r="22" fill="url(#gl)" /><path d="M16 26c5-8 14-6 17-1s-3 7-1 11-9 6-12 2-7-6-4-12zM38 36c4-3 9-1 9 4s-6 7-9 4-3-6 0-8z" fill="#6fd6a1" /><Flecha /></g>),
  tether: (<g>{G("te", "#38c9a6", "#119174")}<circle cx="30" cy="30" r="22" fill="url(#te)" /><path d="M20 22h20M30 22v22M23 31c0 2.5 3 3.5 7 3.5s7-1 7-3.5" stroke="#fff" strokeWidth="3.4" fill="none" strokeLinecap="round" /><Flecha /></g>),
  venezuela: (<g><Bandera id="cv"><rect x="0" y="10" width="64" height="15" fill="#ffd400" /><rect x="0" y="25" width="64" height="14" fill="#1b4fd1" /><rect x="0" y="39" width="64" height="15" fill="#e11b2c" /></Bandera><Flecha /></g>),
  qr: (<g><circle cx="32" cy="32" r="24" fill="#5818d7" /><g fill="none" stroke="#fff" strokeWidth="3" strokeLinejoin="round"><rect x="19" y="19" width="10" height="10" rx="2" /><rect x="35" y="19" width="10" height="10" rx="2" /><rect x="19" y="35" width="10" height="10" rx="2" /></g><path d="M36 36h4v4h-4zM42 42h4v4h-4zM42 36h4M36 44v2" stroke="#fff" strokeWidth="3" strokeLinecap="round" /></g>),
  cerdito: (<g>{G("ce", "#7fead0", "#34cba6")}<ellipse cx="31" cy="36" rx="20" ry="16" fill="url(#ce)" /><circle cx="48" cy="32" r="4" fill="#34cba6" /><path d="M20 24l-3-8 8 4zM42 22l3-7-8 4z" fill="#34cba6" /><circle cx="26" cy="33" r="2.2" fill="#0b4e3f" /><path d="M23 39c3 3 8 3 11 0" stroke="#5818d7" strokeWidth="2.6" fill="none" strokeLinecap="round" /><rect x="22" y="22" width="14" height="3.2" rx="1.6" fill="#0b4e3f" /><circle cx="29" cy="14" r="6" fill="#ffc83a" stroke="#e5a400" strokeWidth="1.6" /></g>),
  regalo: (<g><rect x="12" y="26" width="40" height="26" rx="5" fill="#25b6a6" /><rect x="9" y="19" width="46" height="11" rx="4" fill="#3fd0be" /><rect x="29" y="19" width="6" height="33" fill="#ff7a59" /><path d="M32 19c-4-9-14-8-12-2 1 3 7 3 12 2zM32 19c4-9 14-8 12-2-1 3-7 3-12 2z" fill="#ff7a59" /></g>),
  oro: (<g>{G("or", "#ffe27a", "#e9a400")}<circle cx="32" cy="32" r="22" fill="url(#or)" /><circle cx="32" cy="32" r="16" fill="none" stroke="#fff6c9" strokeWidth="2.5" /><path d="M24 25h16M32 25v20M26 33c0 2.5 2.7 3.5 6 3.5s6-1 6-3.5" stroke="#b97a00" strokeWidth="3" fill="none" strokeLinecap="round" /></g>),
  tarjeta: (<g>{G("ta", "#c7b4f3", "#8fd0ee")}<rect x="7" y="14" width="50" height="34" rx="7" fill="url(#ta)" /><rect x="7" y="21" width="50" height="6" fill="#ffffff55" /><rect x="13" y="38" width="14" height="4" rx="2" fill="#fff" /><circle cx="47" cy="38" r="4" fill="#fff9" /><circle cx="42" cy="38" r="4" fill="#5818d7aa" /></g>),
  bitcoin: (<g><circle cx="32" cy="32" r="23" fill="#f7931a" /><path d="M25 21h9c4 0 6 2 6 5s-2 5-5 5.5c4 .3 6.500 2 6.500 5.500S38 43 34 43h-9zM30 21v22M29 17v4M34 17v4M29 43v4M34 43v4" stroke="#fff" strokeWidth="3.2" fill="none" strokeLinecap="round" strokeLinejoin="round" /></g>),
  calendario: (<g><rect x="10" y="14" width="40" height="38" rx="7" fill="#fff" stroke="#d8d4e8" strokeWidth="2" /><rect x="10" y="14" width="40" height="11" rx="6" fill="#7a45f0" /><g fill="#d8d4e8"><rect x="17" y="31" width="7" height="6" rx="1.500" /><rect x="29" y="31" width="7" height="6" rx="1.500" /><rect x="17" y="41" width="7" height="6" rx="1.500" /></g><rect x="29" y="41" width="7" height="6" rx="1.500" fill="#5818d7" /><circle cx="48" cy="44" r="10" fill="#ffc83a" stroke="#fff" strokeWidth="2.500" /><path d="M44 44h8M48 40v8" stroke="#b97a00" strokeWidth="2.400" strokeLinecap="round" /></g>),
  cambio: (<g><circle cx="24" cy="26" r="15" fill="#ffc83a" stroke="#e5a400" strokeWidth="2" /><path d="M24 19v14M20 22.500h6.500a2.500 2.500 0 010 5H21" stroke="#b97a00" strokeWidth="2.400" fill="none" strokeLinecap="round" /><circle cx="40" cy="38" r="14" fill="#ffd966" stroke="#e5a400" strokeWidth="2" /><path d="M33 32a9 9 0 0114-2M47 44a9 9 0 01-14 2" stroke="#5818d7" strokeWidth="2.600" fill="none" strokeLinecap="round" /></g>),
  belopay: (<g><circle cx="32" cy="32" r="24" fill="#4a12c4" /><path d="M20 30c4 6 20 6 24 0" stroke="#3de3b5" strokeWidth="4.500" fill="none" strokeLinecap="round" /></g>),
  pix: (<g><path d="M32 8l11 11-11 11-11-11zM32 34l11 11-11 11-11-11z" fill="#32bcad" /><path d="M8 32l11-11 11 11-11 11zM34 32l11-11 11 11-11 11z" fill="#4fd8c8" /></g>),
  etiqueta: (<g><path d="M14 22a6 6 0 016-6h16l14 14-18 18-18-18z" fill="#8b6fd6" /><circle cx="24" cy="24" r="3.200" fill="#fff" /><path d="M30 38l10-10M31 30h.01M39 36h.01" stroke="#fff" strokeWidth="3.600" strokeLinecap="round" /></g>),
  hotel: (<g><rect x="12" y="20" width="40" height="32" rx="4" fill="#7e8aa8" /><rect x="22" y="12" width="20" height="10" rx="3" fill="#a9b3cc" /><g fill="#ffe27a"><rect x="17" y="27" width="6" height="6" rx="1" /><rect x="29" y="27" width="6" height="6" rx="1" /><rect x="41" y="27" width="6" height="6" rx="1" /><rect x="17" y="38" width="6" height="6" rx="1" /><rect x="41" y="38" width="6" height="6" rx="1" /></g><rect x="28" y="40" width="8" height="12" rx="2" fill="#fff" /></g>),
  "belo-air": (<g><rect x="19" y="8" width="26" height="46" rx="6" fill="#4a12c4" /><rect x="22" y="14" width="20" height="30" rx="3" fill="#7a45f0" /><path d="M27 28l4 4 7-8" stroke="#3de3b5" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" /><path d="M10 20l5 3M10 30h5M12 40l4-3M54 20l-5 3M54 30h-5M52 40l-4-3" stroke="#3de3b5" strokeWidth="2.600" strokeLinecap="round" /></g>),
  payoneer: (<g><circle cx="32" cy="32" r="23" fill="#fff" /><path d="M32 9a23 23 0 0123 23" stroke="#ff4800" strokeWidth="7" fill="none" /><path d="M55 32a23 23 0 01-23 23" stroke="#ffb400" strokeWidth="7" fill="none" /><path d="M32 55A23 23 0 019 32" stroke="#00b6d4" strokeWidth="7" fill="none" /><path d="M9 32A23 23 0 0132 9" stroke="#7a45f0" strokeWidth="7" fill="none" /></g>),
  euro: (<g><Bandera id="ce2"><rect width="64" height="64" fill="#1c3ea8" /><g fill="#ffd400">{Array.from({ length: 12 }, (_, i) => <circle key={i} cx={32 + 11 * Math.sin((i * Math.PI) / 6)} cy={32 - 11 * Math.cos((i * Math.PI) / 6)} r="1.800" />)}</g></Bandera><Flecha /></g>),
  colombia: (<Bandera id="cc"><rect y="10" width="64" height="22" fill="#ffd100" /><rect y="32" width="64" height="11" fill="#003893" /><rect y="43" width="64" height="11" fill="#ce1126" /></Bandera>),
  argentina: (<Bandera id="ca"><rect y="10" width="64" height="15" fill="#74acdf" /><rect y="25" width="64" height="14" fill="#fff" /><rect y="39" width="64" height="15" fill="#74acdf" /><circle cx="32" cy="32" r="4" fill="#f6b40e" /></Bandera>),
  brasil: (<Bandera id="cb"><rect width="64" height="64" fill="#009b3a" /><path d="M32 14l20 18-20 18-20-18z" fill="#ffdf00" /><circle cx="32" cy="32" r="8" fill="#002776" /></Bandera>),
  mexico: (<Bandera id="cm"><rect width="22" height="64" fill="#006847" /><rect x="22" width="20" height="64" fill="#fff" /><rect x="42" width="22" height="64" fill="#ce1126" /><circle cx="32" cy="32" r="4" fill="#8c6a2f" /></Bandera>),
  chile: (<Bandera id="cch"><rect width="64" height="32" fill="#fff" /><rect y="32" width="64" height="32" fill="#d52b1e" /><rect width="26" height="32" fill="#0039a6" /><path d="M13 9l2 5h5l-4 3 1.500 5-4.500-3-4.500 3 1.500-5-4-3h5z" fill="#fff" /></Bandera>),
  peru: (<Bandera id="cp"><rect width="22" height="64" fill="#d91023" /><rect x="22" width="20" height="64" fill="#fff" /><rect x="42" width="22" height="64" fill="#d91023" /></Bandera>),
  escudo: (<g>{G("es", "#8a5cf5", "#5818d7")}<path d="M32 8l20 7v14c0 14-9 23-20 27C21 52 12 43 12 29V15z" fill="url(#es)" /><path d="M23 32l7 7 12-14" stroke="#fff" strokeWidth="4.200" fill="none" strokeLinecap="round" strokeLinejoin="round" /></g>),
  lupa: (<g><circle cx="27" cy="27" r="15" fill="#e9e1ff" stroke="#5818d7" strokeWidth="4.500" /><path d="M38 38l14 14" stroke="#5818d7" strokeWidth="6" strokeLinecap="round" /><path d="M20 30l5-5 4 4 6-7" stroke="#34cba6" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" /></g>),
  recibo: (<g><path d="M16 8h32v48l-5.300-4-5.300 4-5.400-4-5.300 4-5.300-4-5.400 4z" fill="#fff" stroke="#d8d4e8" strokeWidth="2" /><path d="M23 20h18M23 28h18M23 36h10" stroke="#8d89a0" strokeWidth="3" strokeLinecap="round" /><circle cx="44" cy="42" r="8" fill="#ffc83a" /><path d="M44 38v8M41.500 40.500h4a1.800 1.800 0 010 3.500h-3" stroke="#b97a00" strokeWidth="2" fill="none" strokeLinecap="round" /></g>),
  palmera: (<g><path d="M30 54c1-14 3-22 6-30" stroke="#a86b32" strokeWidth="5" strokeLinecap="round" /><path d="M36 24c-8-8-18-5-22 2 8-3 14-1 22-2zM36 24c9-7 18-3 20 4-8-4-13-4-20-4zM36 24c-3-9 1-16 8-17-3 5-5 10-8 17zM36 24c-9-2-14 3-14 10 5-6 9-8 14-10z" fill="#2fbf71" /><ellipse cx="32" cy="55" rx="16" ry="4" fill="#ffd9a0" /></g>),
  casa: (<g><path d="M10 32L32 12l22 20" fill="#ff7a59" /><rect x="16" y="30" width="32" height="24" rx="3" fill="#ffe3b0" /><rect x="27" y="38" width="10" height="16" rx="2" fill="#a86b32" /><circle cx="49" cy="14" r="5" fill="#2fbf71" /></g>),
  auto: (<g><path d="M8 40l5-14a6 6 0 015.600-4h26.800a6 6 0 015.600 4l5 14z" fill="#ef4444" /><rect x="6" y="38" width="52" height="12" rx="5" fill="#d92d2d" /><path d="M18 26h12v10H15zM34 26h12l3 10H34z" fill="#bfe6ff" /><circle cx="18" cy="50" r="6" fill="#2a2a35" /><circle cx="46" cy="50" r="6" fill="#2a2a35" /></g>),
  dinero: (<g><path d="M20 20c3-6 21-6 24 0l-4 8H24z" fill="#c8923f" /><path d="M24 26h16c10 8 13 28-8 28S14 34 24 26z" fill="#e0a850" /><path d="M32 33v14M28 36.500c0-2 6-2 6 0s-6 2-6 4.500 6 2.500 6 0" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" /></g>),
  libros: (<g><rect x="10" y="38" width="44" height="10" rx="2.500" fill="#5818d7" /><rect x="14" y="27" width="38" height="10" rx="2.500" fill="#34cba6" /><rect x="12" y="16" width="40" height="10" rx="2.500" fill="#ff7a59" /><path d="M16 21h14M20 32h14M18 43h14" stroke="#fff9" strokeWidth="2.200" strokeLinecap="round" /></g>),
  diana: (<g><circle cx="29" cy="35" r="21" fill="#ff5a6a" /><circle cx="29" cy="35" r="14" fill="#fff" /><circle cx="29" cy="35" r="8" fill="#ff5a6a" /><circle cx="29" cy="35" r="3" fill="#fff" /><path d="M30 34l20-20M44 14h8v8" stroke="#5818d7" strokeWidth="3.600" fill="none" strokeLinecap="round" strokeLinejoin="round" /></g>),
  exterior: (<g><circle cx="32" cy="32" r="22" fill="#e9f1fb" stroke="#9db5d6" strokeWidth="2" /><ellipse cx="32" cy="32" rx="9" ry="22" fill="none" stroke="#9db5d6" strokeWidth="2" /><path d="M10 32h44M14 21h36M14 43h36" stroke="#9db5d6" strokeWidth="2" /></g>),
  instante: (<g><circle cx="32" cy="32" r="22" fill="#d9fbee" stroke="#34cba6" strokeWidth="2.500" /><path d="M21 33l8 8 15-17" stroke="#16a37e" strokeWidth="4.600" fill="none" strokeLinecap="round" strokeLinejoin="round" /></g>),
  gpay: (<g><rect x="8" y="14" width="48" height="36" rx="7" fill="#fff" stroke="#d8d4e8" strokeWidth="2" /><path d="M16 30c1-6 8-6 10-2M34 26h10a6 6 0 010 12" stroke="#4285f4" strokeWidth="3.400" fill="none" strokeLinecap="round" /><circle cx="22" cy="36" r="3.500" fill="#ea4335" /></g>),
  microfono: (<g><rect x="23" y="8" width="18" height="30" rx="9" fill="#5818d7" /><path d="M16 30a16 16 0 0032 0M32 46v10M24 56h16" stroke="#5818d7" strokeWidth="4" fill="none" strokeLinecap="round" /><path d="M28 18h8M28 24h8" stroke="#fff9" strokeWidth="2.600" strokeLinecap="round" /></g>),
  chat: (<g><path d="M10 14a6 6 0 016-6h32a6 6 0 016 6v22a6 6 0 01-6 6H30l-12 10V42h-2a6 6 0 01-6-6z" fill="#5818d7" /><circle cx="22" cy="25" r="3" fill="#fff" /><circle cx="32" cy="25" r="3" fill="#fff" /><circle cx="42" cy="25" r="3" fill="#fff" /></g>),
  cuadricula: (<g><rect x="10" y="10" width="19" height="19" rx="6" fill="#5818d7" /><rect x="35" y="10" width="19" height="19" rx="6" fill="#34cba6" /><rect x="10" y="35" width="19" height="19" rx="6" fill="#ffc83a" /><rect x="35" y="35" width="19" height="19" rx="6" fill="#ff7a59" /></g>),
  enviar: (<g><path d="M10 32L54 10 40 54 32 38z" fill="#fff" /><path d="M32 38l22-28" stroke="#5818d7" strokeWidth="3" strokeLinecap="round" /></g>),
  plan: (<g><rect x="10" y="12" width="44" height="40" rx="8" fill="#efe9ff" /><rect x="16" y="38" width="8" height="8" rx="2" fill="#8ec5ff" /><rect x="28" y="30" width="8" height="16" rx="2" fill="#ffd27a" /><rect x="40" y="22" width="8" height="24" rx="2" fill="#6be3b8" /></g>),
  impuestos: (<g><rect x="12" y="10" width="40" height="44" rx="6" fill="#fff4d6" stroke="#f0cf7a" strokeWidth="2" /><path d="M20 22h24M20 30h24M20 38h12" stroke="#c9972a" strokeWidth="3" strokeLinecap="round" /><circle cx="44" cy="43" r="9" fill="#ffc83a" /><path d="M40 47l8-8M40.500 40h.01M47.500 46.500h.01" stroke="#b97a00" strokeWidth="3.200" strokeLinecap="round" /></g>),
  tasas: (<g><rect x="10" y="12" width="44" height="40" rx="8" fill="#e9f1fb" /><path d="M16 42l10-10 8 6 14-16" stroke="#2f7fe0" strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" /><circle cx="48" cy="22" r="4" fill="#2f7fe0" /></g>),
  "tether-liso": (<g>{G("tl", "#38c9a6", "#119174")}<circle cx="32" cy="32" r="24" fill="url(#tl)" /><path d="M20 22h24M32 22v24M24 32c0 2.600 3.500 3.600 8 3.600s8-1 8-3.600" stroke="#fff" strokeWidth="3.600" fill="none" strokeLinecap="round" /></g>),
};

export function Ico({ n, tam = 52 }: { n: NombreIco; tam?: number }) {
  return (
    <svg width={tam} height={tam} viewBox="0 0 64 64" role="img" aria-hidden>
      {D[n]}
    </svg>
  );
}
