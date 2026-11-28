// PuertoBelo con el MCP REAL de Belo. ← AQUÍ ENCHUFA SANTIAGO D.
//
// Estado: sin implementar. Mientras lance NoImplementado, las rutas de app/api responden 501 y la app sigue en modo simulado.
//
// Qué hay que saber (docs/belo/referencia_belo-mcp.md):
//  - URL del MCP: https://b2b.belo.app/mcp, por HTTP con OAuth. El cliente se registra solo: no hay client ID ni secreto.
//  - Una app web DESPLEGADA no puede conectarse: Belo solo acepta direcciones de vuelta http en loopback (localhost) o hosts https permitidos.
//    Por eso esto corre en LOCAL (BELO_MODO=mcp, http://localhost:3000) y la web desplegada usa belo-simulado.ts.
//  - Herramientas (cuenta personal): belo_get_balances, belo_list_transactions, belo_get_transaction, belo_list_vaults,
//    belo_get_deposit_addresses, belo_preview_swap, belo_confirm_swap (y las de transferencias y pix).
//  - Convertir USD a COP: belo_preview_swap con par USDT/COLt, type SELL y el monto en USDT como texto («10.00»). COLt no tiene decimales.
//  - Para ver el precio real hace falta saldo de USDT en la cuenta (red Avalanche para fondear).
//  - belo_confirm_swap deja la operación «esperando aprobación»; la persona aprueba en la app de Belo. Después se consulta
//    belo_get_transaction hasta que diga success o failed. La conversión es irreversible. Montos chicos.
//  - A la persona nunca se le muestran nombres de herramientas ni códigos de error.
//
// Pasos sugeridos:
//  1. OAuth con registro dinámico y redirect http://localhost:3000/api/belo/callback (crear esa ruta), guardando el token solo en memoria o en .env.local.
//  2. Un cliente MCP con @modelcontextprotocol/sdk (StreamableHTTPClientTransport) hacia https://b2b.belo.app/mcp.
//  3. Implementar los 5 métodos de abajo con esas herramientas y devolver los tipos de ./tipos.ts.
//  4. Probar con BELO_MODO=mcp npm run dev. Si falta el detalle de cada cambio en belo_list_transactions, dejar `simulado: true` en esos movimientos.
import { NoImplementado, type CotizacionSwap, type CuentaBelo, type MovimientoBelo, type PuertoBelo } from "./tipos.ts";

export const beloMcp: PuertoBelo = {
  modo: "mcp",
  async leerCuenta(): Promise<CuentaBelo> {
    throw new NoImplementado("Leer la cuenta por el MCP de Belo (belo_get_balances, belo_list_vaults)");
  },
  async listarMovimientos(): Promise<MovimientoBelo[]> {
    throw new NoImplementado("Listar movimientos por el MCP de Belo (belo_list_transactions)");
  },
  async cotizarSwap(_usd: number): Promise<CotizacionSwap> {
    throw new NoImplementado("Cotizar por el MCP de Belo (belo_preview_swap)");
  },
  async confirmarSwap(_id: string) {
    throw new NoImplementado("Confirmar por el MCP de Belo (belo_confirm_swap)");
  },
  async estadoOperacion(_id: string) {
    throw new NoImplementado("Consultar una operación por el MCP de Belo (belo_get_transaction)");
  },
};
