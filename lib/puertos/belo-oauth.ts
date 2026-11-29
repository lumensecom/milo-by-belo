// Login con Belo para el modo MCP real (solo local). La persona entra en el navegador, elige qué puede hacer Milo
// («Consultar» viene tildado; «Operar» no) y Belo la devuelve a http://localhost:<puerto>/api/belo/callback.
//
// OAuth con registro dinámico del cliente y PKCE, hechos por el SDK oficial de MCP: aquí solo se guarda lo que el SDK pide guardar.
// Lo guardado (el registro del cliente y los tokens) va en `.belo-oauth.json`, fuera de git y con permisos 600. Nunca se manda al
// navegador ni se imprime. Belo solo acepta direcciones de vuelta en loopback, por eso esto no corre en la web desplegada.
import { chmodSync, existsSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { join } from "node:path";
import { auth, type OAuthClientProvider } from "@modelcontextprotocol/sdk/client/auth.js";
import type { OAuthClientInformationMixed, OAuthClientMetadata, OAuthTokens } from "@modelcontextprotocol/sdk/shared/auth.js";

export const URL_MCP = "https://b2b.belo.app/mcp";
/** Solo lectura: lo que Milo pide al empezar. «Operar» (convertir, transferir) lo tiene que dar la persona a propósito, en la pantalla de permisos de Belo. */
export const SCOPES_SOLO_LECTURA = [
  "account:read", "cards:read", "contacts:read", "deposits:read", "end-users:read",
  "payments:read", "pix:read", "transactions:read", "transfers:read", "vaults:read",
].join(" ");
const scopes = () => process.env.BELO_SCOPES ?? SCOPES_SOLO_LECTURA;
const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]", "::1"]);

/** Hay que conectar con Belo antes de leer la cuenta. Las rutas responden 401 con el enlace para conectar. */
export class NoConectado extends Error {
  constructor() {
    super("Falta conectar tu cuenta de Belo.");
    this.name = "NoConectado";
  }
}

interface Guardado {
  cliente?: OAuthClientInformationMixed;
  tokens?: OAuthTokens;
  verificador?: string;
  estado?: string;
}

const archivo = () => process.env.BELO_OAUTH_ARCHIVO ?? join(process.cwd(), ".belo-oauth.json");

function leer(): Guardado {
  try {
    return existsSync(/* turbopackIgnore: true */ archivo()) ? (JSON.parse(readFileSync(/* turbopackIgnore: true */ archivo(), "utf8")) as Guardado) : {};
  } catch {
    return {};
  }
}

function escribir(g: Guardado) {
  writeFileSync(/* turbopackIgnore: true */ archivo(), JSON.stringify(g), { mode: 0o600 });
  chmodSync(/* turbopackIgnore: true */ archivo(), 0o600);
}

/** El origen al que Belo devuelve a la persona. Tiene que ser loopback; si no, no se conecta. */
export function origenLocal(): string {
  const origen = process.env.BELO_REDIRECT_ORIGEN ?? "http://localhost:3000";
  const u = new URL(origen);
  if (u.protocol !== "http:" || !LOOPBACK.has(u.hostname)) {
    throw new Error("El login con Belo solo funciona en tu computador (localhost): Belo no acepta otras direcciones de vuelta.");
  }
  return u.origin;
}

/** El proveedor que usa el SDK. `urlDeAutorizacion` queda con la dirección a la que hay que mandar a la persona. */
export function crearProveedor(): OAuthClientProvider & { urlDeAutorizacion: string | null } {
  const redirect = `${origenLocal()}/api/belo/callback`;
  const proveedor = {
    urlDeAutorizacion: null as string | null,
    get redirectUrl() {
      return redirect;
    },
    get clientMetadata(): OAuthClientMetadata {
      return {
        client_name: "Milo by belo",
        redirect_uris: [redirect],
        grant_types: ["authorization_code", "refresh_token"],
        response_types: ["code"],
        token_endpoint_auth_method: "none",
        scope: scopes(),
      };
    },
    state() {
      const estado = randomBytes(24).toString("hex");
      escribir({ ...leer(), estado });
      return estado;
    },
    clientInformation: () => leer().cliente,
    saveClientInformation(cliente: OAuthClientInformationMixed) {
      escribir({ ...leer(), cliente });
    },
    tokens: () => leer().tokens,
    saveTokens(tokens: OAuthTokens) {
      escribir({ ...leer(), tokens });
    },
    redirectToAuthorization(url: URL) {
      proveedor.urlDeAutorizacion = url.toString();
    },
    saveCodeVerifier(verificador: string) {
      escribir({ ...leer(), verificador });
    },
    codeVerifier() {
      const v = leer().verificador;
      if (!v) throw new Error("No hay un login en curso.");
      return v;
    },
  };
  return proveedor;
}

/** Los permisos que Belo concedió en el último login (los que la persona dejó tildados). null si no se sabe. */
export function scopesConcedidos(): string[] | null {
  const scope = leer().tokens?.scope;
  return scope ? scope.split(/\s+/).filter(Boolean) : null;
}

/** Operar = poder convertir, transferir o retirar. Con solo lectura, Milo mira y propone, nada más. */
export function puedeOperar(scopes: string[] | null): boolean {
  return !!scopes?.some((s) => s === "swaps:execute" || s === "transfers:initiate" || s.endsWith(":write"));
}

export function estaConectado(): boolean {
  return !!leer().tokens?.access_token;
}

/** Empieza el login. Devuelve la dirección de Belo a la que mandar a la persona, o null si ya estaba conectada. */
export async function iniciarConexion(): Promise<string | null> {
  const proveedor = crearProveedor();
  const r = await auth(proveedor, { serverUrl: process.env.BELO_MCP_URL ?? URL_MCP, scope: scopes() });
  return r === "AUTHORIZED" ? null : proveedor.urlDeAutorizacion;
}

/** Termina el login con lo que Belo devolvió. Comprueba que el `state` sea el que se mandó. */
export async function terminarConexion(codigo: string, estado: string | null): Promise<void> {
  const esperado = leer().estado;
  if (!esperado || !estado || estado !== esperado) throw new Error("El login no coincide con el que empezó. Vuelve a conectar.");
  const proveedor = crearProveedor();
  const r = await auth(proveedor, { serverUrl: process.env.BELO_MCP_URL ?? URL_MCP, authorizationCode: codigo });
  if (r !== "AUTHORIZED") throw new Error("Belo no autorizó la conexión.");
  const g = leer();
  escribir({ ...g, estado: undefined, verificador: undefined });
}

export function desconectar(): void {
  if (existsSync(/* turbopackIgnore: true */ archivo())) unlinkSync(/* turbopackIgnore: true */ archivo());
}
