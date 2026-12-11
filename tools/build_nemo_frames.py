"""Build the transparent frame sheets and mobile artwork."""

import subprocess
from pathlib import Path

from PIL import Image


SITE = Path(__file__).resolve().parents[1] / "assets" / "site"
VIDEO = SITE / "video"
CLIPS = {
    "pet-reaction": (224, 170),
    "play-tennis": (224, 224),
    "feed-reaction": (240, 240),
    "walk-reaction": (240, 240),
}
# The canvas player in nemo-pet-video.js uses the same timing and sheet grid.
FPS = 24
COLUMNS = 6
OPENING_ROWS = 2
ROWS = 3
FRAME_COUNT = 5 * FPS


def build_frames(name, width, height):
    source = VIDEO / f"{name}.webm"
    frames = subprocess.check_output([
        "ffmpeg", "-v", "error", "-c:v", "libvpx-vp9", "-i", str(source),
        "-vf", f"fps={FPS},scale={width}:{height}:flags=lanczos,format=rgba",
        "-f", "rawvideo", "-",
    ])
    frame_bytes = width * height * 4
    if len(frames) != FRAME_COUNT * frame_bytes:
        raise ValueError(f"Expected {FRAME_COUNT} RGBA frames from {source.name}")

    target = VIDEO / "frames"
    target.mkdir(exist_ok=True)
    start = 0
    index = 0
    while start < FRAME_COUNT:
        rows = OPENING_ROWS if index == 0 else ROWS
        count = rows * COLUMNS
        sheet = Image.new("RGBA", (width * COLUMNS, height * rows))
        for slot in range(min(count, FRAME_COUNT - start)):
            offset = (start + slot) * frame_bytes
            frame = Image.frombytes("RGBA", (width, height), frames[offset:offset + frame_bytes])
            sheet.paste(frame, (slot % COLUMNS * width, slot // COLUMNS * height))
        sheet.save(target / f"{name}-{index}.webp", quality=59, alpha_quality=45, method=5)
        start += count
        index += 1


def build_portrait():
    art = SITE / "art"
    with Image.open(art / "nemo.webp") as source:
        portrait = source.convert("RGBA")
    width = 560
    height = round(width * portrait.height / portrait.width)
    mobile = portrait.resize((width, height), Image.Resampling.LANCZOS)
    mobile.save(art / "nemo-mobile.webp", quality=80, alpha_quality=80, method=6)

    portrait.thumbnail((64, 64), Image.Resampling.LANCZOS)
    icon = Image.new("RGBA", (64, 64))
    icon.paste(portrait, ((64 - portrait.width) // 2, (64 - portrait.height) // 2))
    icon.save(art / "nemo-icon.webp", quality=82, alpha_quality=80, method=6)


def build_meadow():
    art = SITE / "art"
    with Image.open(art / "meadow.webp") as source:
        # Match the mobile CSS object-position when trimming offscreen sides.
        width = 840
        left = round((source.width - width) * .67)
        crop = source.crop((left, 0, left + width, source.height))
    crop = crop.resize((756, 847), Image.Resampling.LANCZOS)
    crop.save(art / "meadow-mobile.webp", quality=83, method=6)


if __name__ == "__main__":
    for clip, size in CLIPS.items():
        build_frames(clip, *size)
    build_portrait()
    build_meadow()
