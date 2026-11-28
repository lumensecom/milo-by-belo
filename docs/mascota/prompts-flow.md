# Milo by belo · prompts para Google Flow

Guía para generar las animaciones de Milo en Google Flow (Veo). Los prompts van en inglés porque Veo los sigue mejor; las explicaciones, en español.

## Cómo funciona

1. **Imágenes primero.** En Flow, genera cada pose como imagen (con la imagen de referencia del personaje adjunta). Sin texto, sin borde de sticker.
2. **Luego video con «Frames to Video».** Primer cuadro = `milo-neutral.png`. Último cuadro = la pose. Así todos los clips arrancan igual y los cambios entre estados no se notan.
3. **Los loops** (`idle`, `pensando`, `hablando`) usan `milo-neutral.png` como primer **y** último cuadro.
4. **Usa siempre el mismo `milo-neutral.png`**, el mismo formato (**9:16 vertical**) y el mismo fondo gris liso. El fondo se borra después con IA cuadro por cuadro; gris contrasta mejor que blanco con la panza crema y no deja sombras pegadas.
5. Prueba con el modo rápido (Fast) primero; si sale bien, repite en Quality solo los que valgan la pena.
6. Descarga en 1080p, nombra los archivos como dice cada sección y pásalos a Diego. El recorte, la reproducción al revés, la compresión y el texto encima se hacen con código.

> El texto de los stickers («Tú manejas», «¡Ahorré!») **no** va en el video: se pone con código encima, animado y editable.

---

## Bloque fijo (pegarlo al final de TODOS los prompts)

```
Character: Milo, a plush toy frog mascot, exactly the same character as the reference image. Soft short dark-green fur (#0E6B3E), big glossy black eyes with lime-green rims, pale cream-yellow chin and belly (#FFF9D4), pink blush cheeks, wide friendly smile with a mint-teal (#00FFB2) lip line and pink tongue, chubby round body, short stubby arms and legs with rounded toes.
Scene: plain solid flat medium-gray background (#9E9E9E), no gradient, no floor, no shadows on the background, soft even lighting on the character, full body visible and centered with empty margin around it, vertical 9:16 framing.
Style: high-quality plush toy, gentle cute motion like a premium stop-motion animation.
Rules: static locked-off camera, no zoom, no pan, no cuts, no text, no logos, no extra characters, no dialogue, no music.
```

(Para las imágenes se puede quitar la línea de reglas de cámara.)

---

## Paso 0 · Imagen base `milo-neutral.png` (la más importante)

```
Front view of Milo standing still in a relaxed neutral pose, arms resting at its sides, looking straight at the camera with a soft happy open smile, eyes open. 
```
+ bloque fijo. Genera varias y elige la más parecida a la referencia. **Todo lo demás depende de esta imagen.**

---

## Paso 1 · Imágenes de las poses (último cuadro de cada reacción)

| Archivo | Prompt (+ bloque fijo) |
|---|---|
| `pose-tu-manejas.png` | `Milo wears a brown chauffeur cap with a small gold badge, holds a black steering wheel in one hand and points forward at the viewer with the other hand, winking with one eye, confident happy smile.` |
| `pose-presupuesto.png` | `Milo scratches its head with one hand, looking puzzled and curious, mouth slightly open, holding a small brown wallet and a magnifying glass in the other hand, a small notepad tucked under its arm.` |
| `pose-cero-deudas.png` | `Milo happily cuts a red credit card in half with red scissors held in one hand, the other arm raised in celebration, big open smile.` |
| `pose-ahorre.png` | `Milo hugs a pink plush piggy bank against its belly while a gold coin drops into the slot, big joyful open smile, small colorful confetti in the air.` |
| `pose-meta-cumplida.png` | `Milo raises a small gold trophy with one hand and a happy fist with the other, eyes closed in joy, big open smile.` |
| `pose-todo-bajo-control.png` | `Milo wears black sunglasses, arms crossed over its chest, relaxed confident smirk.` |
| `pose-hoy-conviene.png` | `Milo holds a green banknote in one hand and gives a big thumbs up with the other, excited open smile, eyes sparkling, small gold sparkles around it.` |
| `pose-mejor-espera.png` | `Milo raises one hand with the palm facing the viewer in a friendly "wait" gesture, the other hand holding a small hourglass, calm caring expression, soft closed smile.` |

---

## Paso 2 · Clips de reacción (Frames to Video)

Primer cuadro: `milo-neutral.png` · Último cuadro: la pose · Prompt: la acción + bloque fijo.

Todas las acciones terminan con *«…then holds the final pose, only breathing gently»*. Eso deja cola quieta para recortar el clip limpio.

| Archivo | Acción |
|---|---|
| `milo-tu-manejas.mp4` | `Milo bounces once, a chauffeur cap pops onto its head and a steering wheel appears in its hand in a small puff of sparkles, then it points at the viewer and winks, then holds the final pose, only breathing gently.` |
| `milo-presupuesto.mp4` | `Milo looks down, pulls out a wallet and a magnifying glass, inspects them, then scratches its head with a puzzled face, then holds the final pose, only breathing gently.` |
| `milo-cero-deudas.mp4` | `A red credit card and scissors appear in Milo's hands, it cuts the card in half with a satisfied snip and raises its other arm in celebration, then holds the final pose, only breathing gently.` |
| `milo-ahorre.mp4` | `A pink plush piggy bank appears in Milo's arms, a gold coin falls into it, Milo hugs it and does a tiny happy hop while confetti falls, then holds the final pose, only breathing gently.` |
| `milo-meta-cumplida.mp4` | `A small gold trophy appears in Milo's hand, it lifts it up high, pumps its other fist and closes its eyes with joy, then holds the final pose, only breathing gently.` |
| `milo-todo-bajo-control.mp4` | `Milo puts on black sunglasses with one hand, then crosses its arms with a relaxed confident smirk, then holds the final pose, only breathing gently.` |
| `milo-hoy-conviene.mp4` | `A green banknote appears in Milo's hand, its eyes light up, it does a small excited jump and gives a big thumbs up, then holds the final pose, only breathing gently.` |
| `milo-mejor-espera.mp4` | `Milo calmly raises one hand with the palm toward the viewer in a friendly "wait" gesture while a small hourglass appears in its other hand, then holds the final pose, only breathing gently.` |

---

## Paso 3 · Loops (primer y último cuadro = `milo-neutral.png`)

| Archivo | Acción |
|---|---|
| `milo-idle.mp4` | `Milo stands in place breathing slowly, its belly gently rising and falling, blinks twice, sways very slightly from side to side, and ends exactly in the starting pose.` |
| `milo-pensando.mp4` | `Milo looks up thoughtfully, taps its chin with one hand, tilts its head slightly side to side as if thinking, then returns to the starting pose.` |
| `milo-hablando.mp4` | `Milo talks to the viewer in a friendly animated way, mouth opening and closing as if speaking, small expressive hand gestures, slight head bobs, then returns to the starting pose. No sound.` |

---

## Orden recomendado (por si no alcanza el tiempo)

1. `milo-neutral.png`
2. `milo-idle.mp4` (sin esto Milo se ve quieto)
3. `milo-tu-manejas.mp4` (es el mensaje central del pitch: la IA propone, tú apruebas)
4. `milo-hoy-conviene.mp4` y `milo-mejor-espera.mp4` (la propuesta de valor: el momento de la tasa de cambio)
5. `milo-pensando.mp4`, `milo-hablando.mp4`
6. El resto de reacciones

## Si un clip sale mal

- **La cara cambia:** vuelve a generar el clip (el seed cambia en cada intento) o simplifica la acción.
- **La cámara se mueve:** repite «static locked-off camera» al inicio del prompt.
- **El objeto aparece raro:** genera la pose sin el objeto y deja que el código ponga el ícono encima.
