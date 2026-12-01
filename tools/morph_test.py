import time
import numpy as np
import torch
import torch.nn.functional as F
from PIL import Image

torch.set_num_threads(4)
ROOT = 'assets/site/'
H0 = {'sit': 1140, 'look': 1127, 'sniff': 1131, 'nuzzle': 1127, 'lick': 1117, 'step1': 890, 'step2': 889, 'step3': 896, 'step4': 892, 'bow': 832, 'pounce': 756, 'lie': 756, 'nap': 456}
PV = {'step1': .52, 'step2': .529, 'step3': .482, 'step4': .474}
K, CW, CH = .4, 480, 480
PAIRS = [('step1', 'step2'), ('bow', 'pounce'), ('sit', 'look'), ('lie', 'nap'), ('sit', 'bow')]


def src(n):
    return ROOT + ('art/nemo.webp' if n == 'sit' else 'poses/%s.webp' % n)


def canvas(n):
    im = Image.open(src(n)).convert('RGBA')
    h = round(H0[n] * K)
    w = round(im.width * h / im.height)
    im = im.resize((w, h), Image.LANCZOS)
    c = Image.new('RGBA', (CW, CH), (0, 0, 0, 0))
    c.alpha_composite(im, (round(CW / 2 - w * PV.get(n, .5)), CH - h))
    t = torch.from_numpy(np.asarray(c).copy()).float().div(255).permute(2, 0, 1)[None]
    return torch.cat([t[:, :3] * t[:, 3:], t[:, 3:]], 1)


def up(g, size):
    return F.interpolate(g, size=size, mode='bilinear', align_corners=True)


def warp(img, fl, k):
    h, w = img.shape[2:]
    ys, xs = torch.meshgrid(torch.linspace(-1, 1, h), torch.linspace(-1, 1, w), indexing='ij')
    base = torch.stack([xs, ys], -1)[None]
    off = torch.stack([fl[:, 0] * 2 / (w - 1), fl[:, 1] * 2 / (h - 1)], -1)
    return F.grid_sample(img, base + k * off, align_corners=True)


def smooth(g):
    return (g[:, :, 1:] - g[:, :, :-1]).pow(2).mean() + (g[:, :, :, 1:] - g[:, :, :, :-1]).pow(2).mean()


def register(a_full, b_full):
    grids = [torch.zeros(1, 2, n, n, requires_grad=True) for n in (4, 8, 16, 32)]
    plan = [(.25, 150, 3.), (.5, 150, 2.), (.75, 120, 1.), (1., 120, .6)]
    for stage, (sc, iters, lr) in enumerate(plan):
        ps = grids[:stage + 1]
        opt = torch.optim.Adam(ps, lr=lr)
        a = F.interpolate(a_full, scale_factor=sc, mode='bilinear', antialias=True)
        b = F.interpolate(b_full, scale_factor=sc, mode='bilinear', antialias=True)
        for _ in range(iters):
            opt.zero_grad()
            f = sum(up(g, a.shape[2:]) for g in ps) * sc
            loss = (warp(a, f, -.5) - warp(b, f, .5)).abs().mean() * 100 + .004 * sum(smooth(g) for g in ps)
            loss.backward()
            opt.step()
        print('  stage', stage, 'loss %.3f' % loss.item(), flush=True)
    return sum(up(g, (CH, CW)) for g in grids).detach()


def morph(a, b, f, t):
    return (1 - t) * warp(a, f, -t) + t * warp(b, f, 1 - t)


def tile(x):
    bg = torch.tensor([.17, .15, .24]).view(1, 3, 1, 1)
    rgb = x[:, :3] + bg * (1 - x[:, 3:])
    rgb = F.interpolate(rgb, scale_factor=.5, mode='bilinear', antialias=True)
    return (rgb.clamp(0, 1)[0] * 255).byte().permute(1, 2, 0).numpy()


rows = []
for n1, n2 in PAIRS:
    t0 = time.time()
    print(n1, '->', n2, flush=True)
    a, b = canvas(n1), canvas(n2)
    f = register(a, b)
    tiles = [tile(morph(a, b, f, t)) for t in (0, .17, .33, .5, .67, .83, 1)]
    tiles.append(tile((a + b) / 2))
    rows.append(np.concatenate(tiles, 1))
    print('  %.1fs  max flow %.1f px' % (time.time() - t0, f.abs().max().item()), flush=True)
Image.fromarray(np.concatenate(rows, 0)).save('tools/morph_test.png')
print('saved tools/morph_test.png')
