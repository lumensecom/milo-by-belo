# Deja el interior de Milo 100 % opaco; solo el borde exterior (~6 px) queda suave.
#
# Por qué: rembg confunde la panza crema con el fondo gris y a veces la deja
# transparente o a medias. Sobre fondo blanco no se nota; sobre color sí.
# Rellena los huecos grandes (>= 20.000 px, la panza) y respeta los chicos,
# que son fondo real (por ejemplo, entre el brazo levantado y la cabeza).
#
# Uso (antes de prep.py, con las mismas carpetas):
#   python solido.py <carpeta> <clip1> <clip2> ...
# Lee y reescribe <carpeta>/w/<clip>/a/*.png
import sys, glob
import numpy as np
from PIL import Image
from scipy import ndimage

MIN_HUECO = 20000  # px a 720x1280
BORDE = 6          # px de borde suave que se conservan

S, clips = sys.argv[1], sys.argv[2:]
for k in clips:
    cambiados = 0
    for f in sorted(glob.glob(f"{S}/w/{k}/a/*.png")):
        a = np.array(Image.open(f).convert("L"))
        b = a > 128
        huecos = ndimage.binary_fill_holes(b) & ~b
        lab, n = ndimage.label(huecos)
        silueta = b.copy()
        if n:
            tam = ndimage.sum(huecos, lab, range(1, n + 1))
            silueta |= np.isin(lab, [i + 1 for i, t in enumerate(tam) if t >= MIN_HUECO])
        interior = ndimage.binary_erosion(silueta, iterations=BORDE)
        if (a[interior] < 255).any():
            a[interior] = 255
            Image.fromarray(a).save(f)
            cambiados += 1
    print("SOLIDO", k, "cuadros", cambiados)
