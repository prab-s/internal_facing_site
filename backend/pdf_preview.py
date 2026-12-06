"""Versioned, on-demand PDF page previews; original PDFs never reach the viewer."""
import hashlib
import subprocess
import tempfile
import threading
from functools import lru_cache
from pathlib import Path

from fastapi import HTTPException
from pypdf import PdfReader

# Include the encoding revision so old baseline JPEGs cannot be reused.
_CACHE = Path(tempfile.gettempdir()) / 'vent-tech-pdf-previews-v2'
_RENDER_LIMIT = threading.Semaphore(2)


def version(path):
    stat = path.stat()
    return hashlib.sha256(f'progressive-v2:{path.resolve()}:{stat.st_mtime_ns}:{stat.st_size}'.encode()).hexdigest()[:24]


@lru_cache(maxsize=32)
def _metadata(path, revision):
    reader = PdfReader(path)
    contents = []

    def walk(items, depth=0):
        for item in items:
            if isinstance(item, list):
                walk(item, depth + 1)
            else:
                try:
                    page = reader.get_destination_page_number(item)
                    if page is not None:
                        contents.append({'title': str(item.title), 'page': page + 1, 'depth': depth})
                except (ValueError, KeyError):
                    continue
    walk(reader.outline)
    aspect_ratios = []
    for page in reader.pages:
        width, height = float(page.mediabox.width), float(page.mediabox.height)
        if page.rotation % 180:
            width, height = height, width
        aspect_ratios.append(width / height if width > 0 and height > 0 else 1 / 2 ** .5)
    return {'pages': len(reader.pages), 'contents': contents, 'version': revision,
            'aspect_ratios': aspect_ratios}


def metadata(path):
    return _metadata(str(path), version(path))


def page_image(path, page, width, revision):
    info = metadata(path)
    if revision != info['version']:
        raise HTTPException(409, 'This document has changed. Close and reopen the preview.')
    if page < 1 or page > info['pages'] or width not in (240, 2000, 3200, 4800):
        raise HTTPException(400, 'Invalid preview page or size.')
    directory = _CACHE / revision
    directory.mkdir(parents=True, exist_ok=True)
    target = directory / f'{page}-{width}.jpg'
    with _RENDER_LIMIT:
        if not target.exists():
            with tempfile.TemporaryDirectory(dir=directory) as work:
                prefix = Path(work) / 'page'
                try:
                    subprocess.run([
                        'pdftoppm', '-f', str(page), '-l', str(page), '-singlefile',
                        '-scale-to', str(width), '-jpeg', '-jpegopt', 'quality=92,progressive=y,optimize=y',
                        str(path), str(prefix),
                    ], check=True, timeout=60, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
                except (OSError, subprocess.SubprocessError) as exc:
                    raise HTTPException(503, 'Preview is unavailable. Please try again or download the PDF.') from exc
                prefix.with_suffix('.jpg').replace(target)
    return target
