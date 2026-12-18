"""Render the same project-owned Atlas mark as public/favicon.svg."""
from pathlib import Path
import math
import struct
import zlib

PUBLIC = Path(__file__).resolve().parents[1] / "public"
PATHS = [
    [(16, 3), (28, 10), (28, 22), (16, 29), (4, 22), (4, 10), (16, 3)],
    [(4, 10), (16, 17), (28, 10)], [(16, 17), (16, 29)],
    [(10, 6.5), (22, 13.5), (22, 20)],
]
def png_chunk(name, data):
    return struct.pack(">I", len(data)) + name + data + struct.pack(">I", zlib.crc32(name + data))

def distance(x, y, segment):
    ax, ay, bx, by = segment
    dx, dy = bx - ax, by - ay
    t = min(1, max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)))
    return math.hypot(x - ax - t * dx, y - ay - t * dy)

segments = [(a + 8, b + 8, c + 8, d + 8) for path in PATHS for (a, b), (c, d) in zip(path, path[1:])]
for size in (192, 512):
    rows = bytearray()
    scale = 48 / size
    for row in range(size):
        rows.append(0)
        for col in range(size):
            x, y = (col + 0.5) * scale, (row + 0.5) * scale
            opacity = 0
            if 11 < x < 37 and 10 < y < 38:
                opacity = max(0, min(1, (0.9 - min(distance(x, y, segment) for segment in segments)) / scale + 0.5))
            rows.extend(round(base + (ink - base) * opacity) for base, ink in zip((25, 28, 39), (182, 178, 255)))
    header = struct.pack(">IIBBBBB", size, size, 8, 2, 0, 0, 0)
    (PUBLIC / f"atlas-{size}.png").write_bytes(b"\x89PNG\r\n\x1a\n" + png_chunk(b"IHDR", header) +
        png_chunk(b"IDAT", zlib.compress(rows, 9)) + png_chunk(b"IEND", b""))
