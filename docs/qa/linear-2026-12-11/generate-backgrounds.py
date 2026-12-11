# Generate the two Linear-atmosphere wallpapers used by the app shell.
# Usage: python3 docs/qa/linear-2026-12-11/generate-backgrounds.py
import numpy as np
from PIL import Image, ImageFilter
from pathlib import Path

rng = np.random.default_rng(20261211)
W, H = 2560, 1440
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
x = xx / (W - 1)
y = yy / (H - 1)

def gauss(cx, cy, rx, ry, angle=0.0):
    dx, dy = x - cx, y - cy
    if angle:
        ca, sa = np.cos(angle), np.sin(angle)
        dx, dy = dx * ca + dy * sa, -dx * sa + dy * ca
    return np.exp(-0.5 * ((dx / rx) ** 2 + (dy / ry) ** 2))

def hexrgb(h):
    h = h.lstrip('#')
    return np.array([int(h[i:i+2], 16) for i in (0, 2, 4)], np.float32) / 255.0

# Low-frequency organic cloud field, generated small then smoothly upscaled.
small = rng.random((18, 32)).astype(np.float32)
cloud = np.array(Image.fromarray((small * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC), np.float32) / 255.0
cloud = np.array(Image.fromarray((cloud * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(36)), np.float32) / 255.0
cloud = (cloud - cloud.min()) / (cloud.max() - cloud.min())

def render(base, blobs, beam, grain, vignette_strength):
    img = np.empty((H, W, 3), np.float32)
    img[:] = hexrgb(base)
    # Additive color glows, modulated by the cloud field so banding never shows.
    acc = np.zeros((H, W, 3), np.float32)
    for cx, cy, rx, ry, color, strength, angle in blobs:
        m = gauss(cx, cy, rx, ry, angle)[..., None]
        acc += hexrgb(color) * m * strength
    acc *= (0.72 + 0.55 * cloud)[..., None]
    img = 1.0 - (1.0 - img) * (1.0 - np.clip(acc, 0.0, 0.95))
    # Soft diagonal light beam.
    if beam is not None:
        color, strength, width, offset = beam
        dist = (x * 0.82 + y * 0.58 - offset)
        band = np.exp(-0.5 * (dist / width) ** 2)
        img = 1.0 - (1.0 - img) * (1.0 - hexrgb(color) * band[..., None] * strength)
    # Vignette.
    r = np.sqrt(((x - 0.5) * 1.15) ** 2 + ((y - 0.5) * 1.0) ** 2)
    v = 1.0 - vignette_strength * np.clip((r - 0.28) / 0.72, 0, 1) ** 1.6
    img *= v[..., None]
    # Film grain.
    n = rng.normal(0.0, grain, (H, W, 1)).astype(np.float32)
    img = img + n
    return np.clip(img, 0.0, 1.0)

dark = render(
    '#05060a',
    [
        (0.13, 0.02, 0.62, 0.52, '#5e6ad2', 0.13, -0.25),
        (0.42, 0.18, 0.34, 0.30, '#7c85e8', 0.045, -0.3),
        (0.92, 0.88, 0.48, 0.50, '#8b5cf6', 0.06, 0.35),
        (0.72, 0.05, 0.30, 0.24, '#22d3ee', 0.015, 0.0),
        (0.05, 0.95, 0.34, 0.32, '#2dd4bf', 0.01, 0.0),
    ],
    ('#6e79e8', 0.026, 0.16, 0.52),
    0.0022,
    0.55,
)

# Light needs tinting rather than additive light: on a near-white base an
# additive glow is almost invisible. Each blob mixes the canvas toward a pale
# pigment, modulated by the same cloud field, then a small vignette and grain.
def render_light(base, blobs, grain, vignette_strength):
    img = np.empty((H, W, 3), np.float32)
    img[:] = hexrgb(base)
    for cx, cy, rx, ry, color, strength, angle in blobs:
        m = gauss(cx, cy, rx, ry, angle) * (0.70 + 0.55 * cloud)
        a = np.clip(m[..., None] * strength, 0.0, 0.9)
        img = img * (1.0 - a) + hexrgb(color) * a
    r = np.sqrt(((x - 0.5) * 1.15) ** 2 + ((y - 0.5) * 1.0) ** 2)
    v = 1.0 - vignette_strength * np.clip((r - 0.25) / 0.75, 0, 1) ** 1.6
    img *= v[..., None]
    img = img + rng.normal(0.0, grain, (H, W, 1)).astype(np.float32)
    return np.clip(img, 0.0, 1.0)

light = render_light(
    '#f7f7f9',
    [
        (0.00, -0.06, 0.72, 0.64, '#d8ddf2', 0.48, -0.2),
        (0.58, 0.02, 0.50, 0.46, '#ecdcf6', 0.30, -0.2),
        (1.00, 0.95, 0.56, 0.56, '#d6ecf4', 0.22, 0.3),
        (0.52, 1.10, 0.66, 0.42, '#f7e8cd', 0.10, 0.0),
    ],
    0.0014,
    0.05,
)

out = Path(__file__).resolve().parents[3] / 'public' / 'backgrounds'
for name, arr in (('linear-atmosphere-dark.webp', dark), ('linear-atmosphere-light.webp', light)):
    im = Image.fromarray((arr * 255 + 0.5).astype(np.uint8), 'RGB')
    im.save(out / name, 'WEBP', quality=90, method=6)
    a = np.asarray(im).astype(np.float32)
    print(name, im.size, f'{(out/name).stat().st_size} bytes')
    print('  mean', a.mean(axis=(0,1)).round(1), 'std', a.std(axis=(0,1)).round(1))
    for q in (1,10,50,90,99):
        print(f'  p{q}', np.percentile(a,[q],axis=(0,1)).round(0)[0])
