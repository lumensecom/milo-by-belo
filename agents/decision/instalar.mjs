#!/usr/bin/env node
// Instala Milo en tu Claude Code con un solo comando (Windows, Mac o Linux):
//   node instalar.mjs
// Hace cuatro cosas:
//   1. Instala las dependencias.
//   2. Registra el MCP «milo».
//   3. Registra el MCP «belo» si no lo tienes.
//   4. Copia la skill /milo.
// No pide ni guarda llaves. Belo se conecta con tu propia cuenta (OAuth) desde Claude Code.
import { execSync } from "node:child_process";
import { cpSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const aqui = dirname(fileURLToPath(import.meta.url));
const mcp = join(aqui, "src", "mcp.ts").replace(/\\/g, "/");

const [mayor, menor] = process.versions.node.split(".").map(Number);
if (mayor < 22 || (mayor === 22 && menor < 18)) {
  console.error(`Necesitas Node 22.18 o mayor (tienes ${process.version}). Actualízalo y vuelve a correr esto.`);
  process.exit(1);
}

function correr(comando, { silencioso = false } = {}) {
  try {
    execSync(comando, { cwd: aqui, stdio: silencioso ? "ignore" : "inherit" });
    return true;
  } catch {
    return false;
  }
}

console.log("\n=== Instalando Milo ===\n");

console.log("1/4 Dependencias…");
if (!correr("npm install --omit=dev --no-audit --no-fund")) {
  console.error("Falló npm install. Revisa tu conexión y vuelve a intentar.");
  process.exit(1);
}

if (!correr("claude --version", { silencioso: true })) {
  console.error("No encuentro el comando «claude». Instala Claude Code y vuelve a correr esto.");
  process.exit(1);
}

console.log("2/4 MCP «milo»…");
correr("claude mcp remove --scope user milo", { silencioso: true });
if (!correr(`claude mcp add --scope user milo -- node "${mcp}"`)) {
  console.error("No se pudo registrar el MCP «milo».");
  process.exit(1);
}

console.log("3/4 MCP «belo»…");
if (correr("claude mcp get belo", { silencioso: true })) {
  console.log("    Ya lo tenías.");
} else if (!correr("claude mcp add --scope user --transport http belo https://b2b.belo.app/mcp")) {
  console.error("No se pudo registrar el MCP «belo». Agrégalo a mano: claude mcp add --scope user --transport http belo https://b2b.belo.app/mcp");
}

console.log("4/4 Skill /milo…");
const destino = join(homedir(), ".claude", "skills", "milo");
mkdirSync(destino, { recursive: true });
cpSync(join(aqui, "agente", "SKILL.md"), join(destino, "SKILL.md"));

console.log(`
Listo. Ahora:
  1. Cierra y vuelve a abrir Claude Code (o en VS Code: Ctrl+Shift+P → Developer: Reload Window).
  2. Escribe /mcp → belo → Authenticate. Entra con el mail de TU cuenta de belo.
     En permisos deja «Consultar» y tilda solo «convertir monedas».
  3. Prueba: /milo modo demo: me llegaron 1.500 dólares, necesito 2.500.000 pesos para el viernes y aparto 20% para impuestos
`);
