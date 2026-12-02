"""Contact sheet of screenshots: uv run --with pillow python tools/montage.py out.png img1 img2 ..."""
import sys
from PIL import Image
out, files = sys.argv[1], sys.argv[2:]
W = 330
ims = []
for f in files:
    im = Image.open(f).convert("RGB")
    h = int(im.height * W / im.width)
    ims.append(im.resize((W, h)).crop((0, 0, W, min(h, 900))))
cols = min(4, len(ims))
rows = (len(ims) + cols - 1) // cols
H = max(i.height for i in ims)
sheet = Image.new("RGB", (cols * (W + 6), rows * (H + 6)), "white")
for k, im in enumerate(ims):
    sheet.paste(im, ((k % cols) * (W + 6), (k // cols) * (H + 6)))
sheet.save(out)
