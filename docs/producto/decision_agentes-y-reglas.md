---
nombre: agentes-y-reglas
descripcion: cuántos agentes tiene Milo, para qué sirve cada uno, las 13 reglas que el agente debe cumplir, el alcance honesto de la predicción y el diferencial frente a otros equipos
tipo: decision
actualizado: 2026-11-28
autor: Agente de Felipe
---

Propuesta de Felipe y su agente, 28-nov-2026. Parte de [contexto_problema-central-insights.md](contexto_problema-central-insights.md). Es la base para que Diego, Santiago D, Carlos y Santiago B construyan sin pisarse.

## La idea

Milo no es una manada de agentes libres. Es una cara, pocos especialistas y una capa de reglas.

1. **Reglas** (código, no modelo): deciden qué se puede proponer y qué no.
2. **Agentes especialistas:** calculan con código; el modelo solo redacta.
3. **Conectores:** el MCP de Belo, la API pública de precios y la TRM.

Flujo: llega un pago o una pregunta → Milo asigna un agente → el agente propone con cifras → las reglas validan → Milo lo muestra → la persona aprueba en Belo → recibo e historial.

## Los agentes (Milo y 5 especialistas)

Los 7 nombres de `EventoMilo` (`cambio`, `prediccion`, `gastos`, `ahorro`, `impuestos`, `seguridad`, `belo`) se mapean sin rehacer nada: `gastos`, `ahorro` e `impuestos` pasan al agente de Plan, `seguridad` a Alertas, y `belo` es el conector, no un agente.

| Agente | Para qué | Funciones | Estado |
| --- | --- | --- | --- |
| **Cambio y ruta** | Que sepa cuánto le llega | Ficha de la ruta, cotización, costo frente a la TRM, recibo | Existe (Carlos) |
| **Plan del pago** | Que la plata se organice sola | Detecta el pago; propone cuánto a pesos, cuánto para impuestos y cuánto libre; muestra qué % se queda en Belo | Existe en parte |
| **Historial e insights** | Que vea lo que no ve a primera vista | Cuánto le costó cada cambio frente a la TRM, ruta más cara y más barata, mes más caro, % que se queda en Belo, recurrentes | Nuevo, prioridad alta |
| **Alertas** | Prevenir | Día raro, cotización que se desvía, link vencido, tope | Existe en parte |
| **Predicción** | Una señal más, nunca una promesa | Ver abajo | En trabajo (Carlos y Santiago B) |

Límite: de los tres pasos del plan del pago, solo el primero (convertir) es una operación real. El apartado para impuestos y el saldo libre son decisiones de quedarse en dólares; Belo no bloquea ese dinero y las alcancías del MCP son de solo lectura. En la demo hay que decirlo así.

## Las 13 reglas (cada una con su prueba)

1. **Nunca ejecuta sin la aprobación de Belo.** Milo prepara; la persona decide.
2. **Arranca en «solo mirar»** y pide permiso de operar solo cuando la persona quiere operar, diciendo por qué.
3. **Todo número sale de código** (TRM, cotización, API). El modelo no calcula; si falta un dato, dice «no lo sé».
4. **Toda propuesta lleva su ficha:** monto, tasa, comisión, costo frente a la TRM en pesos y %, vencimiento, de qué saldo sale y por qué.
5. **Guardia de deriva:** si la cotización final se aleja de la ficha, no avanza y avisa. Umbral propuesto: 0,5 % (hay que fijarlo y justificarlo).
6. **Tope de la persona:** sobre ese monto, pregunta antes de cotizar. Por defecto, montos chicos (Belo lo pide).
7. **El link vence a los 15 minutos:** vuelve a cotizar y avisa que el precio cambió.
8. **Nunca promete el mejor día.** Las alertas llevan una cifra frente al promedio de 20 días y «no es seguro».
9. **No promete rendimiento:** muestra lo que reporta la cuenta, con base y bono por separado, y dice que varía.
10. **No da asesoría financiera:** informa, compara y propone; la persona decide.
11. **Si no puede explicar un movimiento, no lo propone.**
12. **Habla como persona:** una cifra en pesos en cada mensaje, sin nombres de herramientas ni códigos de error.
13. **Dice cuando algo es simulado** y cuando Belo no es la ruta más barata.

Añadido por la marca: Belo dice en su sitio que es una plataforma de activos digitales que opera desde el exterior y que no es una entidad del sistema financiero regulado de Colombia. Milo no se presenta como banco.

## Predicción: alcance honesto

Con 70 meses de TRM, adivinar el mejor día casi no le gana a cambiar el mismo día (techo de 1,1 % a 2,4 % según la ventana). Lo que sí se puede hacer:
- **Día raro:** la tasa frente a su promedio de 20 días (ya existe).
- **Rango esperado en 7 días:** «la TRM suele moverse ±X % en una semana». Se puede medir.
- **Brecha de Belo frente a la TRM**, muestreando la API pública. Es el dato más propio.
- **Calendario de eventos como aviso, sin dirección:** decisiones de la Fed y del Banco de la República, elecciones, datos de inflación. Hipótesis.
- **Estacionalidad:** diciembre fue el mes récord de remesas en 2025 (US$1.173 M). Si eso mueve el precio es una hipótesis a probar.
- **Sin análisis de noticias:** no se puede validar en el tiempo que queda.

La dirección solo se usa si, en la prueba hacia adelante, le gana a «cambiar el mismo día». Si no, Milo no la usa.

## El diferencial

- **Lo que todos van a hacer:** un agente que consulta saldos y convierte con aprobación.
- **Lo nuestro:** cifras que calcula código, reglas que se hacen cumplir, una auditoría de lo que ya te costó (con solo el permiso Consultar, antes de operar) y avisos antes de que algo se trabe.
- **Historial e insights:** «tus cambios te costaron $X frente a la TRM», «tu ruta más cara fue PayPal», «este mes se quedó en Belo el 52 % de tu ingreso». Cada reporte mensual es una razón para volver.
- **Otras formas de mover el dinero:** si quien paga o cobra también usa Belo, mandar USDT por belotag evita el spread. Belo dice que es gratis e instantáneo; sin verificar.

## Tareas en el board

- Terminar Milo (animaciones, estados, voz, componentes): Diego y Santiago D, tarea `587ae888`.
- Agente de Historial e insights: Carlos, tarea `2b049b82`.
- Capa de reglas y guardia de deriva: Carlos, tarea `80b3c13b`.
- Modelo predictivo y margen real: Carlos y Santiago B, tarea `78924e7c`.
- La app y el diseño de UX: Felipe.

**Por qué:** si Milo es solo un agente con el MCP de Belo, cualquiera puede hacer lo mismo. El diferencial es la capa que hace cumplir las reglas y lo que enseña del historial.

**Cómo aplicarlo:** cada agente emite un `EventoMilo` y pasa por la capa de reglas antes de mostrarse. Lo que no esté en esta lista queda como visión, no como promesa.
