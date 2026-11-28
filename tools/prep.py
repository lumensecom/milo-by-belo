# Une bbox de todas las siluetas, limpia el gris del borde y guarda PNG listos.
import sys, glob, os, numpy as np
from PIL import Image
S = sys.argv[1]; clips = sys.argv[2:]
x0=y0=10**9; x1=y1=0
for k in clips:
    for f in glob.glob(f"{S}/w/{k}/a/*.png"):
        a = np.asarray(Image.open(f).convert("L"))
        ys, xs = np.where(a > 12)
        if len(xs)==0: continue
        x0=min(x0,xs.min()); x1=max(x1,xs.max()); y0=min(y0,ys.min()); y1=max(y1,ys.max())
m=16; W,H=720,1280
x0=max(0,x0-m); y0=max(0,y0-m); x1=min(W-1,x1+m); y1=min(H-1,y1+m)
# ancho y alto pares
w=(x1-x0+1)//2*2; h=(y1-y0+1)//2*2
print("CROP", w, h, x0, y0)
for k in clips:
    os.makedirs(f"{S}/w/{k}/c", exist_ok=True); os.makedirs(f"{S}/w/{k}/m", exist_ok=True)
    rgbs = sorted(glob.glob(f"{S}/w/{k}/rgb/*.png"))
    # color del fondo: mediana de las esquinas del primer cuadro
    first = np.asarray(Image.open(rgbs[0]).convert("RGB")).astype(np.float32)
    bg = np.median(np.concatenate([first[:40,:40].reshape(-1,3), first[:40,-40:].reshape(-1,3)]),axis=0)
    for f in rgbs:
        n=os.path.basename(f)
        I = np.asarray(Image.open(f).convert("RGB")).astype(np.float32)
        a = np.asarray(Image.open(f"{S}/w/{k}/a/{n}").convert("L")).astype(np.float32)/255
        a[a<0.03]=0
        A = np.clip(a,0.05,1)[...,None]
        C = np.clip((I-(1-A)*bg)/A,0,255)
        C = np.where(a[...,None]>0.97, I, C)
        C = C[y0:y0+h, x0:x0+w]; am=(a*255)[y0:y0+h, x0:x0+w]
        Image.fromarray(C.astype(np.uint8)).save(f"{S}/w/{k}/c/{n}")
        Image.fromarray(am.astype(np.uint8)).save(f"{S}/w/{k}/m/{n}")
    print("PREP", k, "bg", bg)
