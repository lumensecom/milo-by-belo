---
nombre: belo-mcp
descripcion: cómo conectar el MCP real de Belo (https://b2b.belo.app/mcp, OAuth), qué permisos tiene, cómo se aprueba una operación (link + código por correo, 15 min) y qué implica para Milo
tipo: referencia
actualizado: 2026-11-28
autor: Agente de Carlos
---

Sale de la guía de Belo «belo para agentes · cómo conectar el MCP (hackathon 27/11)», que Carlos pegó el 28-nov-2026. Está en Notion y solo se ve con sesión iniciada.

## Requisitos

- Una cuenta de belo con la identidad verificada.
- El mail tiene que estar dado de alta para la hackathon, y eso lo hace el equipo de belo. Si sale «No pudimos iniciar sesión con esa cuenta», el mail no está dado de alta: hay que avisarle al equipo de belo.
- Se entra con el mail de la cuenta: con Google si es un Gmail, o con un código por correo. Si sale «No encontramos tu cuenta de belo», es que se entró con otro Google; hay que usar el código por correo.

## Cómo conectar

- **URL:** `https://b2b.belo.app/mcp`, por HTTP con OAuth. El cliente se registra solo: no hace falta client ID ni secreto, y no hay llave que guardar.
- **Claude Code:** `claude mcp add --scope user --transport http belo https://b2b.belo.app/mcp`. Después, dentro de Claude Code, `/mcp` → `belo` → autenticar en el navegador.
- **Claude Desktop o claude.ai:** Configuración → Conectores → Agregar conector personalizado, con nombre `belo` y esa URL.
- **Clientes que no sirven:** ChatGPT web y Grok no conectan porque llaman desde sus servidores. Hay que usar un agente local o una app de escritorio.

## Los permisos

En la pantalla de permisos, «Consultar» viene tildado. «Operar» viene destildado: transferir, convertir monedas y retirar por pix.

Para Milo basta tildar **convertir monedas**. Transferir y pix no hacen falta.

Los permisos que publica el servidor (`/.well-known/oauth-protected-resource`) son:
- Lectura: `account:read`, `cards:read`, `contacts:read`, `deposits:read`, `end-users:read`, `payments:read`, `pix:read`, `transactions:read`, `transfers:read`, `vaults:read`.
- Escritura: `cards:write`, `end-users:write`, `payments:write`, `pix:write`, `swaps:execute`, `transfers:initiate`, `vaults:write`.

## Cómo se aprueba una operación

- Mover plata siempre tiene dos pasos: el agente pide una cotización y la persona la aprueba.
- El agente entrega un **link de belo**. Ahí se ve el destino, el monto y la comisión, y se confirma con un **código que llega por correo**. Sin eso no se ejecuta nada.
- Cuando la persona confirma, el agente se entera solo y sigue.
- El link **vence a los 15 minutos**, y la cotización se actualiza sola. Si vence, se pide otra.
- Belo pide **usar montos chicos**.
- Para desconectar, se quita el conector. El acceso vence en 15 minutos; para cortarlo al instante, hay que avisarle a belo.

## Qué se puede hacer

- **Consultar:** saldos, direcciones de depósito, movimientos, contactos y alcancías.
- **Operar:** transferir a otra cuenta de belo (por belotag o mail), a un CVU, CBU o alias, o a una dirección cripto; convertir monedas; y retirar por pix.

**Ojo para Colombia:** la guía no menciona retiros a bancos de Colombia. Los retiros son por pix (Brasil) y CVU o CBU (Argentina). Falta ver con las herramientas reales si COP aparece entre las monedas para convertir [supuesto].

## Lo que se probó con la cuenta de Carlos (28-nov-2026)

- **Herramientas del MCP (18):**
  - Consultar: `belo_get_balances`, `belo_list_transactions`, `belo_get_transaction`, `belo_get_deposit_addresses`, `belo_list_contacts`, `belo_get_contact`, `belo_list_vaults`, `belo_get_vault` y `belo_get_transfer_networks`.
  - Convertir: `belo_preview_swap` y `belo_confirm_swap`.
  - Transferir: `belo_preview_transfer` y `belo_confirm_transfer`.
  - Pix: `belo_preview_pix_payout`, `belo_confirm_pix_payout`, `belo_find_pix_recipient`, `belo_get_pix_payout_price` y `belo_accept_pix_payout_terms`.
  - En una cuenta personal no aparecen herramientas de tarjetas.
- **Monedas:**
  - No hay dólar «fiat»: el dólar es USDT o USDC.
  - El peso colombiano es **COLt**, un token sin decimales. También están ARGt, BRAt, MEXt, CHLt, PERt y BOLt.
  - Los montos van como texto («10.00»), nunca como número decimal.
- **Rendimientos que mostró la cuenta** (tasa anual; varían):
  - USDT: 3,32%, más un bono de campaña de 6,67%, para un total de 10,00%.
  - USDC: 2,32%.
  - COLt: 14,23%.
- **Convertir USD a COP es `belo_preview_swap`** con par `USDT/COLt`, `type` `SELL` y el monto en USDT.
  - Con saldo en cero, la cotización responde «saldo insuficiente», y un par inventado da otro error. Así que el par existe, pero **para ver el precio real hace falta tener USDT en la cuenta**.
- **Cómo se fondea:** el MCP solo da una dirección de depósito de USDT en la red **Avalanche**. Mandar USDT por otra red puede perder la plata.
- **Las alcancías se pueden leer, pero el MCP no mueve plata hacia ellas ni desde ellas.**
- **Cómo se aprueba:**
  - En la cuenta propia, `belo_confirm_swap` queda «esperando aprobación» y la persona aprueba en la app de belo, que le manda una notificación. En otros casos devuelve un link para aprobar.
  - Después se consulta `belo_get_transaction` hasta que diga «success» o «failed».
  - La conversión es irreversible.
- **Belo pide cuidar lo que se le muestra a la persona:** antes de confirmar hay que mostrarle el monto, la comisión, la tasa, el vencimiento y de qué saldo sale. También pide no mostrarle nombres de herramientas ni códigos de error.

## Lo que cambia para Milo

- **El costo del cambio deja de ser simulado.** La cotización de belo trae la comisión, y la capa de decisión la compara con la TRM.
- **La aprobación humana la pone belo:** el link más el código. Telegram ya no hace falta para aprobar; el estado `tu-manejas` de la mascota es el momento de mostrar el link.
- **El tope sin aprobación de las reglas sigue sirviendo,** pero para otra cosa: decide si Milo propone el cambio solo o pregunta antes de pedir la cotización. La aprobación final siempre la da belo.

**Por qué:** es el acceso real al sponsor. La demo puede mostrar una operación de verdad, con montos chicos y aprobada por la persona.

**Cómo aplicarlo:** cada integrante conecta su propia cuenta; el acceso no se comparte. Antes de la demo, hay que probar una conversión chica de punta a punta, contando con que el link vence en 15 minutos.
