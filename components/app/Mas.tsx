"use client";

// El menú «Más» de la app de Belo: Atajos, «Usa mi dinero», «Trae tu dinero a belo» y «Cruza fronteras», con íconos propios.
// Lo que hace la app de Belo avisa de dónde se hace; lo de Milo abre su pantalla.
import { Ico, type NombreIco } from "./iconos";
import type { Superpuesta, Tab } from "./pantallas";

interface Props {
  cerrar: () => void;
  aviso: (t: string) => void;
  abrirPanel: () => void;
  irA: (t: Tab) => void;
  ver: (s: Superpuesta) => void;
}

type Tile = { i: NombreIco; t: string; nuevo?: boolean; accion?: "milo" | "alcancias" | "tarjetas" | "historial" | "confianza" | "agentes" };

const ATAJOS: Tile[] = [{ i: "globo", t: "Transferencia mundial" }, { i: "tether", t: "Enviar USDT" }, { i: "venezuela", t: "Enviar bolívares" }, { i: "qr", t: "Pagar en LATAM" }];
const USA: Tile[] = [
  { i: "calendario", t: "Compra automática" }, { i: "cambio", t: "Monedas de pago" }, { i: "belopay", t: "belopay" }, { i: "cambio", t: "Cambiar monedas", accion: "milo" },
  { i: "bitcoin", t: "Comprar BTC" }, { i: "tarjeta", t: "Tarjeta global", accion: "tarjetas" }, { i: "cerdito", t: "Alcancías", accion: "alcancias" }, { i: "pix", t: "Pagar con Pix" },
  { i: "etiqueta", t: "Beneficios belo" }, { i: "hotel", t: "Estadías 60 % OFF" }, { i: "belo-air", t: "belo air", nuevo: true },
  { i: "plan", t: "Plan con Milo", nuevo: true, accion: "milo" }, { i: "lupa", t: "Historial de Milo", nuevo: true, accion: "historial" }, { i: "escudo", t: "Confianza", nuevo: true, accion: "confianza" }, { i: "cuadricula", t: "Agentes de Milo", nuevo: true, accion: "agentes" },
];
const TRAE: Tile[] = [{ i: "payoneer", t: "Retirar de Payoneer" }, { i: "tether-liso", t: "Depositar USDT" }, { i: "colombia", t: "Depositar pesos colombianos" }];
const CRUZA: Tile[] = [{ i: "bitcoin", t: "Enviar cripto" }, { i: "euro", t: "Enviar euros" }];

function Grupo({ titulo, tiles, cols = 4, tocar }: { titulo: string; tiles: Tile[]; cols?: number; tocar: (x: Tile) => void }) {
  return (
    <>
      <h2 className="b-mas-t">{titulo}</h2>
      <div className="b-mas-g" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
        {tiles.map((x) => (
          <button key={x.t} className="b-tile" onClick={() => tocar(x)}>
            <span className="b-ico">{x.nuevo && <em>Nuevo</em>}<Ico n={x.i} tam={44} /></span>
            <span>{x.t}</span>
          </button>
        ))}
      </div>
    </>
  );
}

export function Mas({ cerrar, aviso, abrirPanel, irA, ver }: Props) {
  const tocar = (x: Tile) => {
    if (x.accion === "milo") { cerrar(); abrirPanel(); }
    else if (x.accion === "tarjetas") { cerrar(); irA("tarjetas"); }
    else if (x.accion === "alcancias" || x.accion === "historial" || x.accion === "confianza" || x.accion === "agentes") { cerrar(); ver(x.accion); }
    else if (x.t === "belo air") aviso("«belo air» es nuevo en la app de Belo. Todavía no sabemos qué es.");
    else aviso(`«${x.t}» lo hace la app de Belo.`);
  };
  return (
    <div className="b-mas-fondo" onClick={cerrar} role="presentation">
      <div className="b-mas" role="dialog" aria-label="Más" onClick={(e) => e.stopPropagation()}>
        <span className="b-asa" />
        <div className="b-mas-cuerpo">
          <Grupo titulo="Atajos" tiles={ATAJOS} tocar={tocar} />
          <div className="b-sep" />
          <Grupo titulo="Usa mi dinero" tiles={USA} tocar={tocar} />
          <Grupo titulo="Trae tu dinero a belo" tiles={TRAE} cols={3} tocar={tocar} />
          <Grupo titulo="Cruza fronteras" tiles={CRUZA} cols={3} tocar={tocar} />
        </div>
      </div>
    </div>
  );
}
