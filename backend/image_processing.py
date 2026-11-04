"""Canonical catalogue images: transparent PNG, otherwise progressive JPEG."""

import io
import os
import tempfile
from pathlib import Path

from PIL import Image, ImageOps, UnidentifiedImageError


def preview_name(file_name: str) -> str:
    suffix = ".png" if Path(file_name).suffix.lower() == ".png" else ".jpg"
    return f"{file_name}.preview{suffix}"


def convert_image(contents: bytes, max_size: int | None = None) -> tuple[bytes, str]:
    """Decode by content, preserve orientation/size, and discard source encoding.

    Animated/multipage uploads use their first frame, as catalogue images are
    static. Already progressive JPEGs pass through without another lossy encode.
    """
    try:
        with Image.open(io.BytesIO(contents)) as source:
            source.load()
            oriented = ImageOps.exif_transpose(source)
            rgba = oriented.convert("RGBA")
            transparent = rgba.getchannel("A").getextrema()[0] < 255
            suffix = ".png" if transparent else ".jpg"
            needs_resize = max_size is not None and max(oriented.size) > max_size
            if (
                not transparent and source.format == "JPEG"
                and source.info.get("progressive", source.info.get("progression"))
                and source.getexif().get(274, 1) == 1 and not needs_resize
            ):
                return contents, suffix
            if transparent and source.format == "PNG" and source.getexif().get(274, 1) == 1 and not needs_resize:
                return contents, suffix
            image = rgba if transparent else oriented.convert("RGB")
            if max_size:
                image.thumbnail((max_size, max_size), Image.Resampling.LANCZOS)
            output = io.BytesIO()
            options = {"icc_profile": source.info["icc_profile"]} if source.info.get("icc_profile") else {}
            if transparent:
                image.save(output, format="PNG", optimize=True, **options)
            else:
                image.save(output, format="JPEG", quality=90, progressive=True, optimize=True, **options)
            return output.getvalue(), suffix
    except (UnidentifiedImageError, OSError, ValueError, Image.DecompressionBombError) as exc:
        raise ValueError("Upload must be an image supported by Pillow.") from exc


def atomic_write(path: Path, contents: bytes) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, temporary = tempfile.mkstemp(dir=path.parent, suffix=".tmp")
    try:
        with os.fdopen(fd, "wb") as handle:
            handle.write(contents)
        os.replace(temporary, path)
    finally:
        Path(temporary).unlink(missing_ok=True)


def ensure_preview(source: Path, target: Path, max_size: int = 1600) -> Path:
    if source.is_file() and (
        not target.is_file() or target.stat().st_mtime_ns < source.stat().st_mtime_ns
    ):
        contents, _ = convert_image(source.read_bytes(), max_size=max_size)
        atomic_write(target, contents)
    return target
