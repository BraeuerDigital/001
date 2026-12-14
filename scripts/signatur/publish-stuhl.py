"""Repack the Blender export with same-origin images instead of blob URLs.

Three's glTF loader uses blob URLs for embedded images. Production's site-wide
CSP remains unchanged: the viewer fetches these three small files from the site.
Usage: python scripts/signatur/publish-stuhl.py /tmp/bd-signatur/studio-stuhl.glb assets/img/signatur
"""
import json
import struct
import sys
from pathlib import Path


def four(data, pad=b"\0"):
    return data + pad * (-len(data) % 4)


source, dest = map(Path, sys.argv[1:])
glb = source.read_bytes()
magic, version, total = struct.unpack_from("<4sII", glb)
assert (magic, version, total) == (b"glTF", 2, len(glb))
jl, js = struct.unpack_from("<I4s", glb, 12)
bl, bt = struct.unpack_from("<I4s", glb, 20 + jl)
assert js == b"JSON" and bt == b"BIN\0" and 28 + jl + bl == len(glb)
model = json.loads(glb[20:20 + jl])
data = glb[28 + jl:]
assert len(model["buffers"]) == 1
views = model["bufferViews"]


def content(v):
    assert v["buffer"] == 0
    start = v.get("byteOffset", 0)
    return data[start:start + v["byteLength"]]


image_files = {"Walnut": "stuhl-2-holz.jpg", "Saddle": "stuhl-2-leder.jpg", "Shadow": "stuhl-2-schatten.png"}
assert {i["name"] for i in model["images"]} == image_files.keys()
removed = set()
out_images = {}
for img in model["images"]:
    index = img.pop("bufferView")
    removed.add(index)
    img["uri"] = image_files[img["name"]]
    out_images[img["uri"]] = content(views[index])

repacked = bytearray()
kept = []
remap = {}
for index, view in enumerate(views):
    if index in removed:
        continue
    remap[index] = len(kept)
    kept.append({**view, "byteOffset": len(repacked)})
    repacked.extend(four(content(view)))

model["bufferViews"] = kept
model["buffers"][0]["byteLength"] = len(repacked)


def rewrite_references(obj):
    if isinstance(obj, dict):
        for key, value in obj.items():
            if key == "bufferView":
                obj[key] = remap[value]
            else:
                rewrite_references(value)
    elif isinstance(obj, list):
        for value in obj:
            rewrite_references(value)


rewrite_references(model)
payload = four(json.dumps(model, separators=(",", ":"), ensure_ascii=False).encode(), b" ")
header = struct.pack("<4sII", b"glTF", 2, 28 + len(payload) + len(repacked))
dest.mkdir(parents=True, exist_ok=True)
for path, bytes_ in out_images.items():
    (dest / path).write_bytes(bytes_)
(dest / "studio-stuhl.glb").write_bytes(
    header + struct.pack("<I4s", len(payload), b"JSON") + payload
    + struct.pack("<I4s", len(repacked), b"BIN\0") + repacked
)
