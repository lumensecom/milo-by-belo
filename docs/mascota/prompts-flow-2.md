# Milo · prompts de Flow, tanda 2 (más expresivo)

Lo que cambia frente a la tanda 1: cada prompt dice **qué hace la cara** (ojos, boca, mejillas) y pide actuación con anticipación y «squash and stretch». Si no se pide explícito, Veo copia la cara de la imagen de referencia y Milo siempre se ve igual.

Reglas que siguen igual: 9:16, fondo gris liso, Fast primero. Los videos se hacen con Frames to Video: **primer cuadro `milo-neutral.png`** y último cuadro la pose (o `milo-neutral.png` en los loops).

## Bloque IMAGEN (pegar al final de cada prompt de imagen)

```
Character: Milo, the plush toy frog from the reference image, same colors and proportions: dark-green fur (#0E6B3E), big glossy black eyes with lime-green rims, pale cream belly and chin (#FFF9D4), pink blush cheeks, mint-teal lip line (#00FFB2), pink tongue. The plush face is soft and squishy, so the eyes, cheeks and mouth clearly change shape with the emotion.
Scene: plain solid flat medium-gray background (#9E9E9E), no floor, no shadows on the background, full body centered with empty margin, vertical 9:16.
Style: high-quality plush toy photo. No text, no logos, no extra characters.
```

## Bloque VIDEO (pegar al final de cada prompt de video)

```
Character: Milo, the plush toy frog from the reference image, same colors and proportions: dark-green fur (#0E6B3E), big glossy black eyes with lime-green rims, pale cream belly and chin (#FFF9D4), pink blush cheeks, mint-teal lip line (#00FFB2).
Acting: expressive Pixar-style character animation with clear anticipation, squash and stretch and follow-through. The soft plush face visibly changes: eyes squint, widen or close into happy arcs, the mouth changes shape, cheeks puff. Never a frozen face.
Scene: plain solid flat medium-gray background (#9E9E9E), no floor, no shadows on the background, full body centered with empty margin, vertical 9:16.
Rules: static locked-off camera, no zoom, no pan, no cuts, no text, no logos, no extra characters, no dialogue, no music.
```

---

## 1 · `milo-idle.mp4` (loop: neutral → neutral)
```
Milo breathes slowly with its belly rising and falling, blinks, glances curiously to one side and then the other, its smile grows a little wider for a moment, does a tiny happy wiggle, and ends exactly in the starting pose.
```

## 2 · Alerta
Imagen `pose-alerta.png`:
```
Milo is startled and alarmed but caring: eyes opened extremely wide, mouth in a small round "O" of surprise, both hands raised with palms facing the viewer as if saying "stop, wait", body leaning slightly back, cheeks less pink.
```
Video `milo-alerta.mp4` (neutral → pose):
```
Milo suddenly notices something wrong: a quick startle hop, its eyes pop wide open, it gasps with a small round mouth, then raises both hands with palms toward the viewer in a firm but friendly "wait" gesture, then holds the final pose, only breathing gently.
```

## 3 · Lupa («¿Y el presupuesto?» / ficha de la ruta)
Imagen `pose-presupuesto.png`:
```
Milo holds a big magnifying glass up to one eye, so that eye looks huge through the lens, the other eye squinting, mouth pursed to one side in concentration, holding a small paper receipt in the other hand.
```
Video `milo-presupuesto.mp4`:
```
Milo calmly pulls out a small paper receipt and a magnifying glass, leans in slowly and lifts the lens to one eye so that eye looks huge, the other eye narrows into a gentle squint. Its mouth stays closed the whole time, only pressing slightly to one side in quiet concentration; no talking, no chewing, no mouth opening. Slow, subtle, focused movement, then holds the final pose, only breathing gently.
```

## 4 · `milo-pensando.mp4` (loop: neutral → neutral)
```
Milo looks up and to the side, squints one eye, pushes its mouth to one side in a thinking pout and taps its chin, tilts its head slowly, then its eyes widen with an idea and it smiles, and ends exactly in the starting pose.
```

## 5 · ¡Ahorré!
Imagen `pose-ahorre.png`:
```
Milo hugs a pink plush piggy bank against its belly, eyes closed into happy upside-down arcs, huge open grin, cheeks extra pink and puffed, a gold coin dropping into the slot, small colorful confetti in the air.
```
Video `milo-ahorre.mp4`:
```
A pink plush piggy bank appears in Milo's arms, a gold coin falls into it with a bounce, Milo squeezes it in a big hug, closes its eyes into happy arcs, grins widely with puffed pink cheeks and does a small happy hop while confetti falls, then holds the final pose, only breathing gently.
```

## 6 · Cobro frenado (sticker «Cero deudas»)
Imagen `pose-cero-deudas.png`:
```
Milo has just cut a red credit card in half with red scissors, holding the two halves up, proud satisfied smirk with one side of the mouth up, eyes half-closed and confident, other arm raised in victory.
```
Video `milo-cero-deudas.mp4`:
```
A red credit card and red scissors appear in Milo's hands, it frowns in concentration with its tongue poking out of the corner of its mouth, cuts the card in half with a decisive snip, then its face changes to a proud satisfied smirk and it raises its other arm in victory, then holds the final pose, only breathing gently.
```

## 7 · Impuestos (guardar lo de la DIAN)
Imagen `pose-impuestos.png`:
```
Milo tucks a few green banknotes into a small kraft paper envelope sealed with a green wax seal, holding it close to its chest, calm proud smile, eyes softly half-closed, a tiny reassuring nod.
```
Video `milo-impuestos.mp4`:
```
Milo takes a few green banknotes, counts them with a focused squint, slides them carefully into a small kraft envelope, seals it with a green wax seal, hugs the envelope to its chest and gives a calm proud nod with a soft smile, then holds the final pose, only breathing gently.
```

## 8 · Meta cumplida
Imagen `pose-meta-cumplida.png`:
```
Milo raises a small gold trophy high with one hand and pumps its other fist, eyes closed into happy arcs with tiny joyful tears, mouth wide open cheering, cheeks very pink.
```
Video `milo-meta-cumplida.mp4`:
```
A small gold trophy appears in Milo's hand, its eyes go wide with surprise, then it jumps, lifts the trophy high, pumps its fist and cheers with its mouth wide open and eyes closed into happy arcs, then holds the final pose, only breathing gently.
```

## 9 · Todo bajo control
Imagen `pose-todo-bajo-control.png`:
```
Milo wears black sunglasses pushed slightly down its nose, arms crossed over its chest, one corner of the mouth raised in a relaxed confident smirk, chin up, chill and proud.
```
Video `milo-todo-bajo-control.mp4`:
```
Milo pulls a pair of black sunglasses from behind its back, puts them on with a little flourish, nudges them down its nose, crosses its arms, lifts its chin and gives a relaxed one-sided smirk, then holds the final pose, only breathing gently.
```

---

## Opcionales (rehacer con más expresión)

**`milo-tu-manejas.mp4`** (el actual no arranca en la pose neutra): primer cuadro `milo-neutral.png`, último `pose-tu-manejas.png` (la que ya tienes).
```
Milo starts calm, then its eyes light up, a chauffeur cap pops onto its head and a steering wheel appears in its hand in a small puff of sparkles, it grins, points at the viewer and gives a big playful wink, then holds the final pose, only breathing gently.
```

**`milo-hablando.mp4`** (loop neutral → neutral):
```
Milo talks to the viewer warmly and expressively: its mouth opens and closes in different shapes as if speaking, its eyebrows ridge lifts on important words, it squints when smiling, gestures with both hands, nods and tilts its head, and ends exactly in the starting pose.
```

## Orden

1. `milo-idle` · 2. alerta · 3. lupa · 4. `milo-pensando` · 5. ahorré · 6. cobro frenado · 7. impuestos · 8. meta · 9. todo bajo control · luego los opcionales.
