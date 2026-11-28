import sys, glob, os, time
from rembg import new_session, remove
from PIL import Image
model, src, dst = sys.argv[1], sys.argv[2], sys.argv[3]
os.makedirs(dst, exist_ok=True)
s = new_session(model)
files = sorted(glob.glob(os.path.join(src, "*.png")))
t = time.time()
for i, f in enumerate(files):
    out = os.path.join(dst, os.path.basename(f))
    if os.path.exists(out): continue
    im = Image.open(f).convert("RGB")
    m = remove(im, session=s, only_mask=True)
    m.save(out)
    if i % 10 == 0: print(i, len(files), round(time.time()-t,1), flush=True)
print("done", round(time.time()-t,1))
