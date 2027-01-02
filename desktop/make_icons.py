# Builds every icon the installer and the app window need, from two drawings:
# the full one with the W plate, and one with only the letters OS for the sizes
# the taskbar uses, where the plate would be a smudge. The scan tool,
# WERKSFORM TS, has the matching pair reading TS, so the two can be told apart
# when both are open. icon-512.png and icon-192.png are the phone's, not these.
#
#   python desktop/make_icons.py        (run from the repository root)

import os
import struct
import sys

try:
    from PIL import Image
except ImportError:
    sys.exit("Pillow is needed for this: pip install pillow")

SRC = os.path.join("desktop", "icon-os-512.png")
SMALL = os.path.join("desktop", "icon-os-small-512.png")
SMALL_UP_TO = 48          # pixels; from here down the letters stand alone
OUT = os.path.join("desktop", "src-tauri", "icons")

# Windows wants a .ico carrying several sizes inside it, so the icon stays
# crisp in the taskbar, in Explorer's detail view and on the desktop alike.
ICO_SIZES = [16, 20, 24, 32, 40, 48, 64, 128, 256]

# The open window, and so the taskbar button, gets whichever size is listed first
# in the file (Tauri takes entry 0). Pillow lists the smallest first, which
# Windows then blows up into a blur, so this one is moved to the front.
WINDOW_SIZE = 48

PNGS = {
    "32x32.png": 32,
    "128x128.png": 128,
    "128x128@2x.png": 256,
    "icon.png": 512,
}


def put_first(path, size):
    with open(path, "rb") as f:
        data = bytearray(f.read())
    count = struct.unpack_from("<H", data, 4)[0]
    rows = [bytes(data[6 + 16 * i:22 + 16 * i]) for i in range(count)]
    rows.sort(key=lambda r: r[0] != size % 256)   # stable: the rest keep their order
    if rows[0][0] != size % 256:
        sys.exit(f"{path} has no {size}-pixel icon")
    data[6:6 + 16 * count] = b"".join(rows)
    with open(path, "wb") as f:
        f.write(data)


def main():
    for f in (SRC, SMALL):
        if not os.path.exists(f):
            sys.exit(f"{f} not found — run this from the repository root")

    os.makedirs(OUT, exist_ok=True)
    full, small = Image.open(SRC).convert("RGBA"), Image.open(SMALL).convert("RGBA")

    def at(size):
        return (small if size <= SMALL_UP_TO else full).resize((size, size), Image.LANCZOS)

    for name, size in PNGS.items():
        at(size).save(os.path.join(OUT, name), "PNG")
        print("wrote", name, f"{size}x{size}")

    ico = os.path.join(OUT, "icon.ico")
    frames = [at(s) for s in ICO_SIZES]
    frames[-1].save(ico, format="ICO", sizes=[(s, s) for s in ICO_SIZES], append_images=frames[:-1])
    put_first(ico, WINDOW_SIZE)
    print("wrote icon.ico", ICO_SIZES, "window uses", WINDOW_SIZE)


if __name__ == "__main__":
    main()
