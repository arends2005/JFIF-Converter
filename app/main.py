"""JFIF Converter — in-memory image conversion API."""

from __future__ import annotations

import io
import re
from typing import Optional

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.responses import Response
from fastapi.staticfiles import StaticFiles
from PIL import Image
from pillow_heif import register_heif_opener

register_heif_opener()

MAX_UPLOAD_BYTES = 50 * 1024 * 1024

FORMAT_ALIASES = {
    "jpg": "jpeg",
    "jpe": "jpeg",
}

OUTPUT_FORMATS = frozenset({"png", "jpeg", "jfif", "gif", "webp", "ico", "heic", "bmp", "tiff"})


def _normalize_format(fmt: str) -> str:
    f = fmt.strip().lower().lstrip(".")
    return FORMAT_ALIASES.get(f, f)


def _safe_filename(name: str) -> str:
    base = name.rsplit("/", 1)[-1] or "image"
    base = re.sub(r"[^\w.\-]", "_", base)[:200]
    return base or "image"


def _prepare_frame(im: Image.Image, target: str) -> Image.Image:
    if target in ("jpeg", "jfif") and im.mode in ("RGBA", "P"):
        bg = Image.new("RGB", im.size, (255, 255, 255))
        if im.mode == "P":
            im = im.convert("RGBA")
        bg.paste(im, mask=im.split()[-1] if im.mode == "RGBA" else None)
        return bg
    if target in ("jpeg", "jfif") and im.mode not in ("RGB", "L"):
        return im.convert("RGB")
    if target in ("png", "webp") and im.mode == "P":
        return im.convert("RGBA")
    if target == "ico" and im.mode not in ("RGB", "RGBA", "L"):
        return im.convert("RGBA")
    return im


def _resize(
    im: Image.Image,
    width: Optional[int],
    height: Optional[int],
) -> Image.Image:
    if width is None and height is None:
        return im
    w, h = im.size
    if width is not None and height is not None:
        return im.resize((max(1, width), max(1, height)), Image.Resampling.LANCZOS)
    if width is not None:
        nh = max(1, round(h * (width / w)))
        return im.resize((max(1, width), nh), Image.Resampling.LANCZOS)
    assert height is not None
    nw = max(1, round(w * (height / h)))
    return im.resize((nw, max(1, height)), Image.Resampling.LANCZOS)


def convert_bytes(
    data: bytes,
    target: str,
    width: Optional[int],
    height: Optional[int],
    quality: int,
    png_compress: int,
    first_frame_only: bool = True,
) -> tuple[bytes, str, str]:
    target = _normalize_format(target)
    if target not in OUTPUT_FORMATS:
        raise ValueError(f"Unsupported output format: {target}")

    im = Image.open(io.BytesIO(data))
    if first_frame_only and getattr(im, "n_frames", 1) > 1:
        im.seek(0)
    if im.mode == "P" and "transparency" in im.info:
        im = im.convert("RGBA")

    im = _resize(im, width, height)
    im = _prepare_frame(im, target)

    out = io.BytesIO()
    save_kw: dict = {}

    if target in ("jpeg", "jfif"):
        save_kw["quality"] = max(1, min(100, quality))
        save_kw["optimize"] = True
        im.save(out, format="JPEG", **save_kw)
        mime = "image/jpeg"
        ext = ".jfif" if target == "jfif" else ".jpg"
    elif target == "png":
        save_kw["compress_level"] = max(0, min(9, png_compress))
        im.save(out, format="PNG", **save_kw)
        mime = "image/png"
        ext = ".png"
    elif target == "gif":
        im.save(out, format="GIF")
        mime = "image/gif"
        ext = ".gif"
    elif target == "webp":
        save_kw["quality"] = max(1, min(100, quality))
        im.save(out, format="WEBP", **save_kw)
        mime = "image/webp"
        ext = ".webp"
    elif target == "ico":
        sizes = [(im.width, im.height)] if im.width and im.height else [(256, 256)]
        im.save(out, format="ICO", sizes=sizes)
        mime = "image/x-icon"
        ext = ".ico"
    elif target == "heic":
        im.save(out, format="HEIF", quality=max(1, min(100, quality)))
        mime = "image/heic"
        ext = ".heic"
    elif target == "bmp":
        im.save(out, format="BMP")
        mime = "image/bmp"
        ext = ".bmp"
    elif target == "tiff":
        im.save(out, format="TIFF", compression="tiff_lzw")
        mime = "image/tiff"
        ext = ".tiff"
    else:
        raise ValueError(f"Unhandled format: {target}")

    return out.getvalue(), mime, ext


app = FastAPI(title="JFIF Converter", version="1.0.0")


@app.post("/api/convert")
async def api_convert(
    file: UploadFile = File(...),
    output_format: str = Form(...),
    width: Optional[int] = Form(None),
    height: Optional[int] = Form(None),
    quality: int = Form(90),
    png_compress: int = Form(6),
):
    if not file.filename:
        raise HTTPException(400, "No filename")

    data = await file.read()
    if len(data) > MAX_UPLOAD_BYTES:
        raise HTTPException(413, f"File too large (max {MAX_UPLOAD_BYTES // (1024 * 1024)} MB)")

    if width is not None and (width < 1 or width > 16384):
        raise HTTPException(400, "width must be between 1 and 16384")
    if height is not None and (height < 1 or height > 16384):
        raise HTTPException(400, "height must be between 1 and 16384")

    try:
        out_bytes, mime, ext = convert_bytes(
            data,
            output_format,
            width,
            height,
            quality,
            png_compress,
        )
    except ValueError as e:
        raise HTTPException(400, str(e)) from e
    except Exception as e:
        raise HTTPException(422, f"Could not convert image: {e}") from e

    base = _safe_filename(file.filename)
    if "." in base:
        base = base.rsplit(".", 1)[0]
    download_name = f"{base}_converted{ext}"

    return Response(
        content=out_bytes,
        media_type=mime,
        headers={
            "Content-Disposition": f'attachment; filename="{download_name}"',
            "Cache-Control": "no-store",
        },
    )


app.mount("/", StaticFiles(directory="static", html=True), name="static")
