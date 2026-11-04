import asyncio
from io import BytesIO
from pathlib import Path
import sys

import httpx
import pytest
from PIL import Image, features
from starlette.requests import Request

from backend.image_processing import convert_image, ensure_preview, preview_name


def encoded(mode='RGB', color='red', fmt='PNG', size=(80, 40), **options):
    image = Image.new(mode, size, color)
    output = BytesIO()
    image.save(output, format=fmt, **options)
    return output.getvalue()


@pytest.mark.parametrize('fmt', ['JPEG', 'PNG', 'BMP', 'TIFF', 'WEBP', 'GIF'])
def test_opaque_uploads_become_progressive_jpeg(fmt):
    contents, suffix = convert_image(encoded(fmt=fmt))
    with Image.open(BytesIO(contents)) as image:
        assert suffix == '.jpg'
        assert image.format == 'JPEG'
        assert image.info['progressive']
        assert image.size == (80, 40)


@pytest.mark.skipif(not features.check('avif'), reason='Installed Pillow lacks AVIF codec')
def test_avif_upload_becomes_progressive_jpeg():
    contents, suffix = convert_image(encoded(fmt='AVIF'))
    with Image.open(BytesIO(contents)) as image:
        assert suffix == '.jpg'
        assert image.format == 'JPEG'
        assert image.info['progressive']


@pytest.mark.parametrize('fmt', ['PNG', 'WEBP', 'TIFF'])
def test_transparency_is_preserved_as_png(fmt):
    contents, suffix = convert_image(encoded('RGBA', (30, 60, 90, 80), fmt))
    with Image.open(BytesIO(contents)) as image:
        assert suffix == '.png'
        assert image.format == 'PNG'
        assert image.getchannel('A').getextrema() == (80, 80)


def test_unused_alpha_channel_does_not_force_png():
    _, suffix = convert_image(encoded('RGBA', (30, 60, 90, 255)))
    assert suffix == '.jpg'


def test_palette_transparency_is_detected():
    image = Image.new('P', (20, 20), 0)
    output = BytesIO()
    image.save(output, format='PNG', transparency=0)
    result, suffix = convert_image(output.getvalue())
    assert suffix == '.png'
    with Image.open(BytesIO(result)) as converted:
        assert converted.convert('RGBA').getchannel('A').getextrema() == (0, 0)


def test_progressive_jpeg_is_not_recompressed():
    original = encoded(fmt='JPEG', progressive=True)
    assert convert_image(original) == (original, '.jpg')


def test_exif_orientation_is_applied_once():
    exif = Image.Exif()
    exif[274] = 6
    result, _ = convert_image(encoded(fmt='JPEG', progressive=True, exif=exif))
    with Image.open(BytesIO(result)) as image:
        assert image.size == (40, 80)
        assert image.getexif().get(274, 1) == 1
    assert convert_image(result)[0] == result


def test_preview_is_bounded_and_cached(tmp_path):
    source = tmp_path / 'large.jpg'
    source.write_bytes(encoded(size=(2000, 1000), fmt='JPEG'))
    target = tmp_path / preview_name(source.name)
    ensure_preview(source, target)
    with Image.open(target) as image:
        assert image.size == (1600, 800)
        assert image.info['progressive']
    timestamp = target.stat().st_mtime_ns
    ensure_preview(source, target)
    assert target.stat().st_mtime_ns == timestamp


def test_invalid_image_is_rejected():
    with pytest.raises(ValueError, match='supported by Pillow'):
        convert_image(b'not an image')


sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'customer_facing'))
from app.routes import media


class ChunkedImage(httpx.AsyncByteStream):
    def __init__(self):
        self.started = False
        self.closed = False

    async def __aiter__(self):
        self.started = True
        yield b'first scan'
        yield b'final scan'

    async def aclose(self):
        self.closed = True


def test_media_proxy_streams_without_reading_the_body_first(monkeypatch):
    async def run():
        stream = ChunkedImage()
        async def respond(request):
            return httpx.Response(200, headers={'content-type': 'image/jpeg'}, stream=stream)
        real_client = httpx.AsyncClient
        clients = []
        def client_factory(**kwargs):
            client = real_client(transport=httpx.MockTransport(respond), **kwargs)
            clients.append(client)
            return client
        monkeypatch.setattr(media.httpx, 'AsyncClient', client_factory)
        request = Request({'type': 'http', 'method': 'GET', 'path': '/', 'query_string': b'v=123', 'headers': []})
        response = await media.proxy_public_media(request, 'product_images/1/photo.jpg')
        assert response.headers['x-accel-buffering'] == 'no'
        assert not stream.started
        iterator = response.body_iterator
        assert await anext(iterator) == b'first scan'
        assert not stream.closed
        await iterator.aclose()
        assert stream.closed
        assert clients[0].is_closed
    asyncio.run(run())


def test_media_proxy_preserves_upstream_error(monkeypatch):
    async def run():
        real_client = httpx.AsyncClient
        monkeypatch.setattr(media.httpx, 'AsyncClient', lambda **kwargs: real_client(
            transport=httpx.MockTransport(lambda request: httpx.Response(404, text='Missing image')), **kwargs))
        request = Request({'type': 'http', 'method': 'GET', 'path': '/', 'query_string': b'', 'headers': []})
        with pytest.raises(media.HTTPException) as exc:
            await media.proxy_public_media(request, 'product_images/1/missing.jpg')
        assert exc.value.status_code == 404
        assert exc.value.detail == 'Missing image'
    asyncio.run(run())
