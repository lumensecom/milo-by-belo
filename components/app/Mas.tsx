"use client";

// El menú «Más» de la app de Belo: una hoja con Atajos, «Usa mi dinero», «Trae tu dinero a belo» y «Cruza fronteras».
// Es la misma estructura de la captura de Belo. Lo que hace la app de Belo avisa de dónde se hace; lo de Milo abre su pantalla.
import type { Superpuesta, Tab } from "./pantallas";

interface Props {
  cerrar: () => void;
  aviso: (t: string) => void;
  abrirHoja: () => void;
  irA: (t: Tab) => void;
  ver: (s: Superpuesta) => void;
}

type Tile = { e: string; t: string; nuevo?: boolean; accion?: "milo" | "alcancias" | "tarjetas" | "historial" | "confianza" };

const ATAJOS: Tile[] = [{ e: "🌎", t: "Transferencia mundial" }, { e: "₮", t: "Enviar USDT" }, { e: "🇻🇪", t: "Enviar bolívares" }, { e: "▦", t: "Pagar en LATAM" }];
const USA: Tile[] = [
  { e: "🗓️", t: "Compra automática" }, { e: "💱", t: "Monedas de pago" }, { e: "🟣", t: "belopay" }, { e: "🔄", t: "Cambiar monedas", accion: "milo" },
  { e: "₿", t: "Comprar BTC" }, { e: "💳", t: "Tarjeta global", accion: "tarjetas" }, { e: "🐷", t: "Alcancías", accion: "alcancias" }, { e: "◆", t: "Pagar con Pix" },
  { e: "🏷️", t: "Beneficios belo" }, { e: "🏨", t: "Estadías 60 % OFF" }, { e: "📱", t: "belo air", nuevo: true },
  { e: "🐸", t: "Milo", nuevo: true, accion: "milo" }, { e: "🔎", t: "Historial de Milo", nuevo: true, accion: "historial" }, { e: "🛡️", t: "Confianza", nuevo: true, accion: "confianza" },
];
const TRAE: Tile[] = [{ e: "🌈", t: "Retirar de Payoneer" }, { e: "₮", t: "Depositar USDT" }, { e: "🇨🇴", t: "Depositar pesos colombianos" }];
const CRUZA: Tile[] = [{ e: "₿", t: "Enviar cripto" }, { e: "🇪🇺", t: "Enviar euros" }];

export function Mas({ cerrar, aviso, abrirHoja, irA, ver }: Props) {
  const tocar = (x: Tile) => {
    if (x.accion === "milo") { cerrar(); abrirHoja(); }
    else if (x.accion === "tarjetas") { cerrar(); irA("tarjetas"); }
    else if (x.accion === "alcancias" || x.accion === "historial" || x.accion === "confianza") { cerrar(); ver(x.accion); }
    else if (x.t === "belo air") aviso("«belo air» es nuevo en la app de Belo. Todavía no sabemos qué es.");
    else aviso(`«${x.t}» lo hace la app de Belo.`);
  };
  const Grupo = ({ titulo, tiles, cols = 4 }: { titulo?: string; tiles: Tile[]; cols?: number }) => (
    <>
      {titulo && <h2 className="b-mas-t">{titulo}</h2>}
      <div className="b-mas-g" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
        {tiles.map((x) => (
          <button key={x.t} className="b-tile" onClick={() => tocar(x)}>
            <span className="b-ico">{x.e}{x.nuevo && <em>Nuevo</em>}</span>
            <span>{x.t}</span>
          </button>
        ))}
      </div>
    </>
  );
  return (
    <div className="b-mas-fondo" onClick={cerrar} role="presentation">
      <div className="b-mas" role="dialog" aria-label="Más" onClick={(e) => e.stopPropagation()}>
        <span className="b-asa" />
        <div className="b-mas-cuerpo">
          <Grupo titulo="Atajos" tiles={ATAJOS} />
          <div className="b-sep" />
          <Grupo titulo="Usa mi dinero" tiles={USA} />
          <Grupo titulo="Trae tu dinero a belo" tiles={TRAE} cols={3} />
          <Grupo titulo="Cruza fronteras" tiles={CRUZA} cols={3} />
        </div>
      </div>
    </div>
  );
}
