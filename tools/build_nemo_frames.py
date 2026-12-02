"""Pack the transparent WebM clips into WebP sheets for canvas playback."""

import subprocess
from pathlib import Path

from PIL import Image


VIDEO = Path(__file__).resolve().parents[1] / "assets" / "site" / "video"
CLIPS = {
    "pet-reaction": (336, 255),
    "play-tennis": (384, 384),
    "feed-reaction": (384, 384),
    "walk-reaction": (384, 384),
}
# The canvas player in nemo-pet-video.js uses the same timing and sheet grid.
FPS = 24
COLUMNS = 5
ROWS = 4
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

    per_sheet = COLUMNS * ROWS
    target = VIDEO / "frames"
    target.mkdir(exist_ok=True)
    for start in range(0, FRAME_COUNT, per_sheet):
        sheet = Image.new("RGBA", (width * COLUMNS, height * ROWS))
        for slot in range(per_sheet):
            offset = (start + slot) * frame_bytes
            frame = Image.frombytes("RGBA", (width, height), frames[offset:offset + frame_bytes])
            sheet.paste(frame, (slot % COLUMNS * width, slot // COLUMNS * height))
        sheet.save(target / f"{name}-{start // per_sheet}.webp", quality=77, method=4)


if __name__ == "__main__":
    for clip, size in CLIPS.items():
        build_frames(clip, *size)
