import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const servidor = fileURLToPath(new URL("../src/mcp.ts", import.meta.url));

function texto(r: unknown): string {
  const c = (r as { content: { type: string; text: string }[] }).content;
  return c[0].text;
}

test("el servidor MCP de Milo lista sus herramientas, decide con la cotización de belo y escribe el recibo", async () => {
  const cliente = new Client({ name: "prueba", version: "0" });
  await cliente.connect(new StdioClientTransport({ command: process.execPath, args: [servidor] }));
  try {
    const { tools } = await cliente.listTools();
    assert.deepEqual(tools.map((t) => t.name).sort(), ["milo_decidir", "milo_recibo", "milo_simular_cambio", "milo_trm"]);

    // Modo demo: cotizar, ejecutar una vez y no dos
    const cot = JSON.parse(texto(await cliente.callTool({ name: "milo_simular_cambio", arguments: { fase: "cotizar", usd: "722.00" } })));
    assert.equal(cot.simulado, true);
    assert.equal(cot.sale.monto, "722.00");
    assert.ok(Number(cot.llega.monto) > 0);
    const hecho = JSON.parse(texto(await cliente.callTool({ name: "milo_simular_cambio", arguments: { fase: "ejecutar", id: cot.id } })));
    assert.equal(hecho.estado, "success");
    const otraVez = await cliente.callTool({ name: "milo_simular_cambio", arguments: { fase: "ejecutar", id: cot.id } });
    assert.equal(otraVez.isError, true);

    const trm = JSON.parse(texto(await cliente.callTool({ name: "milo_trm", arguments: { hoy: "2026-11-28" } })));
    assert.equal(trm.trm, 3498.46);

    const datos = {
      reglas: { necesidadCopMes: 30000, copDisponible: 0, fechaLimite: "2026-12-05", topeSinAprobacionUsd: 5 },
      saldoUsd: 10,
      tasaBelo: 3440,
      hoy: "2026-11-28",
    };
    const d = JSON.parse(texto(await cliente.callTool({ name: "milo_decidir", arguments: datos })));
    assert.equal(d.accion, "cambiar");
    assert.equal(d.ruta.rutaId, "belo");
    assert.equal(d.ruta.origen, "cotizacion");
    assert.equal(d.usdAhora, 9); // 30.000 / 3.440 = 8,72 → 9
    assert.equal(d.requiereAprobacion, true);

    const r = JSON.parse(
      texto(
        await cliente.callTool({
          name: "milo_recibo",
          arguments: { ...datos, ejecucion: { usd: 9, pesosRecibidos: 30960, fechaHora: "2026-11-28T15:10:00", aprobadoPor: "tú, en la app de belo" } },
        }),
      ),
    );
    assert.match(r.texto, /Cambiaste US\$9 a pesos por Belo\./);
    assert.equal(r.usdQueQuedan, 1);

    const malo = await cliente.callTool({ name: "milo_decidir", arguments: { saldoUsd: 10 } });
    assert.equal(malo.isError, true);
  } finally {
    await cliente.close();
  }
});
