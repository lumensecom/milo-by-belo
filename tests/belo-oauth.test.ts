import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { crearProveedor, desconectar, estaConectado, origenLocal, terminarConexion } from "../lib/puertos/belo-oauth.ts";
import { crearBeloMcp } from "../lib/puertos/belo-mcp.ts";
import { NoConectado } from "../lib/puertos/belo-oauth.ts";

function conArchivo<T>(fn: () => T | Promise<T>) {
  const antes = { a: process.env.BELO_OAUTH_ARCHIVO, o: process.env.BELO_REDIRECT_ORIGEN };
  process.env.BELO_OAUTH_ARCHIVO = join(mkdtempSync(join(tmpdir(), "belo-oauth-")), "oauth.json");
  delete process.env.BELO_REDIRECT_ORIGEN;
  const fin = () => {
    if (antes.a === undefined) delete process.env.BELO_OAUTH_ARCHIVO; else process.env.BELO_OAUTH_ARCHIVO = antes.a;
    if (antes.o === undefined) delete process.env.BELO_REDIRECT_ORIGEN; else process.env.BELO_REDIRECT_ORIGEN = antes.o;
  };
  return Promise.resolve(fn()).finally(fin);
}

test("El login solo acepta volver a localhost: una dirección pública se rechaza", () =>
  conArchivo(() => {
    assert.equal(origenLocal(), "http://localhost:3000");
    process.env.BELO_REDIRECT_ORIGEN = "http://127.0.0.1:3100";
    assert.equal(origenLocal(), "http://127.0.0.1:3100");
    process.env.BELO_REDIRECT_ORIGEN = "https://milo-by-belo.vercel.app";
    assert.throws(() => origenLocal(), /localhost/);
    process.env.BELO_REDIRECT_ORIGEN = "http://evil.example";
    assert.throws(() => origenLocal(), /localhost/);
  }));

test("El proveedor se registra con la dirección de vuelta de la app y sin secreto", () =>
  conArchivo(() => {
    const p = crearProveedor();
    assert.equal(String(p.redirectUrl), "http://localhost:3000/api/belo/callback");
    assert.deepEqual(p.clientMetadata.redirect_uris, ["http://localhost:3000/api/belo/callback"]);
    assert.equal(p.clientMetadata.token_endpoint_auth_method, "none");
    // Solo lectura de entrada: nada que convierta, transfiera o escriba.
    assert.ok(p.clientMetadata.scope && !/swaps:|transfers:initiate|:write|payments:write/.test(p.clientMetadata.scope));
  }));

test("Lo guardado queda en un archivo solo del dueño y se borra al desconectar", () =>
  conArchivo(async () => {
    const p = crearProveedor();
    assert.equal(estaConectado(), false);
    await p.saveTokens({ access_token: "token-de-prueba", token_type: "Bearer" });
    assert.equal(estaConectado(), true);
    const ruta = process.env.BELO_OAUTH_ARCHIVO!;
    assert.equal(statSync(ruta).mode & 0o777, 0o600);
    assert.match(readFileSync(ruta, "utf8"), /token-de-prueba/);
    desconectar();
    assert.equal(existsSync(ruta), false);
    assert.equal(estaConectado(), false);
  }));

test("El estado (state) viaja y se comprueba: un código con otro estado no entra", () =>
  conArchivo(async () => {
    const p = crearProveedor();
    const estado = await p.state!();
    assert.match(estado, /^[0-9a-f]{48}$/);
    await assert.rejects(terminarConexion("codigo", "otro-estado"), /no coincide/);
    await assert.rejects(terminarConexion("codigo", null), /no coincide/);
  }));

test("Sin login ni token, leer la cuenta pide conectar (no falla con un error técnico)", () =>
  conArchivo(async () => {
    const t = process.env.BELO_MCP_TOKEN;
    delete process.env.BELO_MCP_TOKEN;
    try {
      await assert.rejects(crearBeloMcp().leerCuenta(), NoConectado);
    } finally {
      if (t !== undefined) process.env.BELO_MCP_TOKEN = t;
    }
  }));
