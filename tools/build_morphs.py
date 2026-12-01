import argparse
import base64
import json
import time
from pathlib import Path

import numpy as np
import torch
import torch.nn.functional as F
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1] / 'assets' / 'site'
CANVAS, SIZE, GRID, QUANT = 1200, 480, 48, 16
HEIGHTS = {
    'sit': 1140, 'look': 1127, 'sniff': 1131, 'nuzzle': 1127, 'lick': 1117,
    'step1': 890, 'step2': 889, 'step3': 896, 'step4': 892, 'turn': 892,
    'bow': 832, 'pounce': 756, 'lie': 756, 'nap': 456,
}
PIVOTS = {'step1': .52, 'step2': .529, 'step3': .482, 'step4': .474}
# Reverse transitions and mirrored strides reuse these fields in the browser.
PAIRS = [
    'sit|look', 'look|nuzzle', 'look|sniff', 'look|lick', 'lick|sit',
    'sit|lie', 'lie|nap', 'lie|bow', 'bow|pounce',
    'sit|step2', 'step2|turn', 'turn|step2~', 'turn|sit',
    'step1|step2', 'step2|step3', 'step3|step4', 'step4|step1',
]
# On a 300px reference canvas: ear tips, eyes, nose, chin, chest strap,
# strap buckle, front paws, rump, rear paw and curled tail.
LANDMARKS = {
    'sit': [(83, 17), (179, 50), (98, 80), (136, 91), (120, 112), (106, 139),
            (106, 196), (151, 180), (66, 285), (102, 287), (191, 238), (179, 283), (214, 161)],
    'turn': [(128, 77), (183, 91), (134, 124), (160, 132), (144, 147), (139, 165),
             (148, 201), (181, 178), (135, 279), (155, 293), (174, 209), (176, 260), (176, 164)],
    'lie': [(88, 113), (143, 124), (79, 156), (114, 165), (90, 181), (96, 193),
            (112, 241), (149, 227), (54, 282), (84, 289), (196, 250), (176, 276), (232, 257)],
    'nap': [(57, 198), (130, 211), (62, 257), (103, 265), (76, 283), (80, 292),
            (111, 273), (152, 239), (54, 285), (99, 290), (200, 247), (176, 277), (233, 263)],
    'bow': [(98, 130), (155, 147), (84, 171), (125, 183), (90, 190), (96, 216),
            (139, 249), (175, 229), (54, 281), (104, 291), (214, 180), (245, 271), (200, 126)],
    'step1': [(50, 81), (114, 99), (56, 130), (86, 139), (71, 156), (64, 178),
              (97, 211), (133, 190), (28, 286), (117, 292), (229, 206), (170, 279), (199, 132), (262, 290)],
    'step2': [(55, 81), (114, 99), (55, 130), (86, 138), (69, 151), (69, 175),
              (92, 207), (137, 184), (69, 261), (94, 293), (225, 205), (193, 282), (214, 130), (250, 272)],
    'step2~': [(186, 99), (245, 81), (214, 138), (245, 130), (231, 151), (231, 175),
               (208, 207), (163, 184), (206, 293), (231, 261), (75, 205), (50, 272), (86, 130)],
    'step3': [(63, 81), (119, 92), (60, 130), (91, 134), (64, 153), (71, 173),
              (100, 206), (146, 185), (27, 274), (131, 290), (231, 205), (181, 265), (215, 131), (279, 284)],
    'step4': [(64, 81), (112, 91), (55, 127), (93, 136), (69, 151), (63, 173),
              (93, 205), (143, 181), (79, 271), (106, 290), (221, 205), (190, 290), (217, 128), (269, 268)],
}
GUIDED_PAIRS = {'sit|lie', 'lie|nap', 'lie|bow', 'sit|step2', 'step2|turn', 'turn|step2~', 'turn|sit',
                'step1|step2', 'step2|step3', 'step3|step4', 'step4|step1'}


def canvas(name):
    base = name.removesuffix('~')
    path = ROOT / ('art/nemo.webp' if base == 'sit' else f'poses/{base}.webp')
    with Image.open(path) as source:
        h = round(HEIGHTS[base] * SIZE / CANVAS)
        w = round(source.width * h / source.height)
        image = source.convert('RGBA').resize((w, h), Image.Resampling.LANCZOS)
    left = round(SIZE / 2 - w * PIVOTS.get(base, .5))
    if left < 0 or left + w > SIZE or h > SIZE:
        raise ValueError(f'{name} extends beyond the registration canvas')
    placed = Image.new('RGBA', (SIZE, SIZE))
    placed.alpha_composite(image, (left, SIZE - h))
    if name.endswith('~'):
        placed = placed.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    rgba = torch.from_numpy(np.array(placed)).float().div(255).permute(2, 0, 1)[None]
    return torch.cat([rgba[:, :3] * rgba[:, 3:], rgba[:, 3:]], 1)


def grid(size):
    axis = torch.linspace(-1, 1, size)
    y, x = torch.meshgrid(axis, axis, indexing='ij')
    return torch.stack([x, y], -1)[None]


def up(field, size):
    return F.interpolate(field, size=(size, size), mode='bilinear', align_corners=True)


def warp(image, sample_grid, offset):
    return F.grid_sample(image, sample_grid + offset, align_corners=True)


def smooth(field):
    return field.diff(dim=2).square().mean() + field.diff(dim=3).square().mean()


def centroid(image):
    alpha = image[0, 3]
    return (grid(SIZE)[0] * alpha[..., None]).sum((0, 1)) / alpha.sum() * SIZE / 2


def landmark_guide(key):
    first, second = key.split('|')
    first_points = LANDMARKS[first]
    if key == 'turn|step2~':
        # From the front, the opposite shoulder and hind paw become visible on the return.
        first_points = [*first_points[:7], (113, 190), *first_points[8:10], (124, 211), (123, 260), (121, 164)]
    a = np.array(first_points, dtype=np.float32) * (SIZE / 300)
    b = np.array(LANDMARKS[second], dtype=np.float32) * (SIZE / 300)
    shared = min(len(a), len(b))
    a, b = a[:shared], b[:shared]
    points = (a + b) / 2
    shifts = b - a

    # Seed the coarse flow from a smooth interpolation of the corresponding features.
    def kernel(x, y):
        radius = np.square((x[:, None, :] - y[None, :, :]) / SIZE).sum(axis=2)
        return np.exp(-radius / .038)

    samples = (grid(16).reshape(-1, 2).numpy() + 1) * ((SIZE - 1) / 2)
    weights = np.linalg.solve(kernel(points, points) + np.eye(len(points)) * .035, shifts)
    seed = (kernel(samples, points) @ weights).reshape(16, 16, 2)
    anchors = torch.from_numpy(points * (2 / (SIZE - 1)) - 1)[None, None]
    return torch.tensor(seed, dtype=torch.float32).permute(2, 0, 1)[None], anchors, torch.from_numpy(shifts.T)


def floor_mask(size):
    # The ground stays fixed while paws can still lift above it.
    vertical = torch.linspace(1, 0, size).div(.065).clamp_max(1)
    return torch.stack([torch.ones_like(vertical), vertical])[None, :, :, None]


def register(a_full, b_full, key):
    grids = [torch.zeros(1, 2, n, n, requires_grad=True) for n in (4, 8, 16, 32)]
    guide = landmark_guide(key) if key in GUIDED_PAIRS else None
    seed = guide[0] if guide else (centroid(b_full) - centroid(a_full)).view(1, 2, 1, 1)
    plan = [(120, 160, 3.), (240, 150, 2.), (360, 120, 1.), (480, 120, .6)]
    for stage, (size, iterations, rate) in enumerate(plan):
        parameters = grids[:stage + 1]
        optimizer = torch.optim.Adam(parameters, lr=rate)
        a = F.interpolate(a_full, size=(size, size), mode='bilinear', antialias=True)
        b = F.interpolate(b_full, size=(size, size), mode='bilinear', antialias=True)
        base = grid(size)
        initial = up(seed, size)
        mask = floor_mask(size)
        for _ in range(iterations):
            optimizer.zero_grad()
            flow = (initial + sum(up(part, size) for part in parameters)) * mask
            offset = flow.permute(0, 2, 3, 1) / (SIZE - 1)
            data = (warp(a, base, -offset) - warp(b, base, offset)).abs().mean() * 100
            loss = data + .004 * sum(smooth(part) for part in parameters)
            if guide:
                _, anchors, shifts = guide
                sampled = F.grid_sample(flow, anchors, align_corners=True)[0, :, 0]
                loss = loss + .004 * (sampled - shifts).square().mean()
            loss.backward()
            optimizer.step()
    flow = (up(seed, SIZE) + sum(up(part, SIZE) for part in grids)) * floor_mask(SIZE)
    return flow.detach(), data.item()


def encode(field):
    field = up(field, GRID) * (CANVAS / SIZE)
    return torch.round(field[0] * QUANT).clamp(-32768, 32767).permute(1, 2, 0).contiguous().numpy().astype('<i2')


def morph(a, b, field, t):
    base = grid(SIZE)
    midpoint = base
    for _ in range(3):
        offset = F.grid_sample(field, midpoint, padding_mode='border', align_corners=True).permute(0, 2, 3, 1)
        midpoint = base - (t - .5) * offset
    offset = F.grid_sample(field, midpoint, padding_mode='border', align_corners=True).permute(0, 2, 3, 1)
    a = warp(a, base, -t * offset)
    b = warp(b, base, (1 - t) * offset)
    coverage = ((torch.minimum(a[:, 3:], b[:, 3:]) - .05) / .45).clamp(0, 1)
    overlap = coverage.square() * (3 - 2 * coverage)
    progress = min(1, max(0, (t - .12) / .76))
    progress = progress ** 2 * (3 - 2 * progress)
    blend = progress + (t - progress) * overlap
    return (1 - blend) * a + blend * b


def tile(rgba):
    bg = torch.tensor([.17, .15, .24]).view(1, 3, 1, 1)
    rgb = rgba[:, :3] + bg * (1 - rgba[:, 3:])
    rgb = F.interpolate(rgb, scale_factor=.5, mode='bilinear', antialias=True)
    return (rgb.clamp(0, 1)[0] * 255).byte().permute(1, 2, 0).numpy()


def save_previews(rows, folder):
    folder.mkdir(parents=True, exist_ok=True)
    for start in range(0, len(rows), 5):
        chunk = rows[start:start + 5]
        sheet = Image.fromarray(np.concatenate([np.concatenate(tiles, 1) for _, tiles in chunk], 0))
        draw = ImageDraw.Draw(sheet)
        for i, (key, _) in enumerate(chunk):
            draw.text((8, i * (SIZE // 2) + 6), key, fill='white')
        sheet.save(folder / f'morph_sheet_{start // 5 + 1}.png')


def main():
    parser = argparse.ArgumentParser(description='Build Nemo pose displacement fields.')
    parser.add_argument('pairs', nargs='*', help='rebuild specific pairs, for example sit|look')
    parser.add_argument('--output', type=Path, default=ROOT / 'morph' / 'flows.json')
    parser.add_argument('--preview-dir', type=Path, help='write contact sheets for visual inspection')
    args = parser.parse_args()
    unknown = set(args.pairs) - set(PAIRS)
    if unknown:
        parser.error(f'unknown pose pairs: {", ".join(sorted(unknown))}')

    torch.set_num_threads(4)
    metadata = {'canvas': CANVAS, 'grid': GRID, 'quant': QUANT}
    pairs = {}
    if args.pairs and args.output.exists():
        previous = json.loads(args.output.read_text(encoding='utf-8'))
        if any(previous[key] != value for key, value in metadata.items()):
            parser.error('existing output uses a different canvas, grid or quantization. Rebuild all pairs.')
        pairs.update({key: value for key, value in previous['pairs'].items() if key in PAIRS})

    rows = []
    for key in args.pairs or PAIRS:
        start = time.perf_counter()
        a, b = map(canvas, key.split('|'))
        plain = (a - b).abs().mean().item() * 100
        field, final = register(a, b, key)
        encoded = encode(field)
        pairs[key] = base64.b64encode(encoded.tobytes()).decode('ascii')
        print(f'{key:13} {plain:.2f} → {final:.2f}  {time.perf_counter() - start:.1f}s', flush=True)
        if args.preview_dir:
            decoded = torch.from_numpy(encoded).float().permute(2, 0, 1)[None] * (2 / (QUANT * CANVAS))
            frames = [tile(morph(a, b, decoded, t)) for t in (0, .2, .4, .6, .8, 1)]
            rows.append((key, [*frames, tile((a + b) / 2)]))

    args.output.parent.mkdir(parents=True, exist_ok=True)
    temporary = args.output.with_suffix('.tmp')
    temporary.write_text(json.dumps({**metadata, 'pairs': pairs}, separators=(',', ':')) + '\n', encoding='utf-8')
    temporary.replace(args.output)
    if args.preview_dir:
        save_previews(rows, args.preview_dir)
    print(f'Saved {len(pairs)} pairs to {args.output}')


if __name__ == '__main__':
    main()
