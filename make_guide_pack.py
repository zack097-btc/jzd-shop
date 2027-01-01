"""Make the guides file that Werksform OS reads.

    python3 make_guide_pack.py <repair guide folder> <output.json> [--no-photos]

Reads guides/<id>/guide.json (format 1) under the folder and writes one JSON file:
every guide, and its photos made small. The guides themselves are not kept in this
repository. In the program: Guides, then Add guides file.

Photos need Pillow. Without it, or with --no-photos, the file holds the text only.
"""
import argparse, base64, datetime, hashlib, io, json, os, pathlib, re, sys

FORMAT = "werksform-guides/1"
KEEP = ("id title rev updated kind system answer summary fits codes symptoms causes confirm warnings tools parts "
        "torques tables steps photos photos_wanted links unverified sources").split()
NEED = ("id", "title", "answer")
PHOTO_EDGE, PHOTO_TOTAL = 900, 4_000_000   # longest side in pixels; bytes for all photos together


def small(raw):
    """One photo, no bigger than a screen needs."""
    from PIL import Image, ImageOps
    im = Image.open(io.BytesIO(raw))
    drawing = im.format == "PNG"
    im = ImageOps.exif_transpose(im)
    im.thumbnail((PHOTO_EDGE, PHOTO_EDGE))
    out = io.BytesIO()
    if drawing and len(raw) < 200_000:
        im.save(out, "PNG", optimize=True)
        return "image/png", out.getvalue()
    im.convert("RGB").save(out, "JPEG", quality=65, optimize=True)   # no location or camera data is carried over
    return "image/jpeg", out.getvalue()


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("library", type=pathlib.Path)
    p.add_argument("output", type=pathlib.Path)
    p.add_argument("--no-photos", action="store_true")
    a = p.parse_args()
    guides, photos, said, total = [], {}, [], 0
    with_photos = not a.no_photos
    if with_photos:
        try:
            import PIL  # noqa: F401
        except ImportError:
            with_photos = False
            said.append("Pillow is not installed, so there are no photos in this file.")
    for file in sorted(a.library.glob("guides/*/guide.json")):
        g = json.loads(file.read_text(encoding="utf-8"))
        bad = [k for k in NEED if not g.get(k)]
        if g.get("format") != 1 or bad or not re.fullmatch(r"[A-Za-z0-9_-]{1,80}", str(g.get("id"))):
            said.append(f"LEFT OUT {file.parent.name}: " + (f"missing {', '.join(bad)}" if bad else "not guide format 1, or a bad id"))
            continue
        g = {k: g[k] for k in KEEP if g.get(k) not in (None, "", [])}
        kept = []
        for ph in g.get("photos", []):
            key, path = None, file.parent / ph["file"]
            if with_photos and path.is_file() and path.resolve().is_relative_to(file.parent.resolve()):
                mime, data = small(path.read_bytes())
                key = hashlib.sha256(data).hexdigest()[:16]      # the same picture in six guides is stored once
                if key not in photos:
                    if total + len(data) > PHOTO_TOTAL:
                        said.append(f"no room for {g['id']} {ph['file']}")
                        key = None
                    else:
                        photos[key] = {"mime": mime, "b64": base64.b64encode(data).decode()}
                        total += len(data)
            if key:
                kept.append({**ph, "key": key})
        g["photos"] = kept
        guides.append(g)
    if not guides:
        sys.exit("No guides found in " + str(a.library / "guides"))
    pack = {"format": FORMAT, "built": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "count": len(guides), "guides": guides, "photos": photos}
    data = json.dumps(pack, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    part = a.output.with_name(a.output.name + ".part")
    part.write_bytes(data)
    os.replace(part, a.output)
    print(f"{len(guides)} guides, {len(photos)} photos ({total // 1024} KB), {len(data) // 1024} KB in all: {a.output}")
    print("sha256", hashlib.sha256(data).hexdigest())
    for s in said:
        print(s)


if __name__ == "__main__":
    main()
