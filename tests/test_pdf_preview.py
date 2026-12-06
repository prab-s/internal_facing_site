from concurrent.futures import ThreadPoolExecutor

import pytest
from fastapi import HTTPException
from PIL import Image
from pypdf import PdfWriter

from backend import pdf_preview


def make_pdf(path, pages=3):
    writer = PdfWriter()
    for _ in range(pages):
        writer.add_blank_page(width=300, height=400)
    writer.add_outline_item(title='Specifications', page_number=1)
    with path.open('wb') as output:
        writer.write(output)


def test_metadata_and_version_change(tmp_path):
    source = tmp_path / 'spec.pdf'
    make_pdf(source)
    info = pdf_preview.metadata(source)
    assert info['pages'] == 3
    assert info['aspect_ratios'] == [.75, .75, .75]
    assert info['contents'] == [{'title': 'Specifications', 'page': 2, 'depth': 0}]
    make_pdf(source, 4)
    assert pdf_preview.metadata(source)['pages'] == 4
    assert pdf_preview.metadata(source)['version'] != info['version']
    with pytest.raises(HTTPException) as error:
        pdf_preview.page_image(source, 1, 2000, info['version'])
    assert error.value.status_code == 409


def test_render_and_cache_only_requested_page(tmp_path, monkeypatch):
    monkeypatch.setattr(pdf_preview, '_CACHE', tmp_path / 'cache')
    source = tmp_path / 'spec.pdf'
    make_pdf(source)
    revision = pdf_preview.version(source)
    with ThreadPoolExecutor(max_workers=2) as workers:
        paths = list(workers.map(lambda _: pdf_preview.page_image(source, 2, 2000, revision), range(2)))
    assert paths[0] == paths[1]
    with Image.open(paths[0]) as image:
        assert image.size == (1500, 2000)
        assert image.info.get('progressive') or image.info.get('progression')
    assert list(paths[0].parent.iterdir()) == [paths[0]]
    for page, width in [(0, 2000), (4, 2000), (1, 200000)]:
        with pytest.raises(HTTPException) as error:
            pdf_preview.page_image(source, page, width, revision)
        assert error.value.status_code == 400


def test_public_preview_routes_and_source_restrictions(tmp_path):
    # Exercise the real route functions without initializing the unrelated database.
    import ast
    from pathlib import Path
    from fastapi import FastAPI
    from fastapi.responses import FileResponse, JSONResponse
    from fastapi.testclient import TestClient

    source = tmp_path / 'catalogue.pdf'
    make_pdf(source)
    series = tmp_path / 'series'
    series.mkdir()
    make_pdf(series / 'sheet.pdf')
    product_types = tmp_path / 'product_types'
    product_types.mkdir()
    make_pdf(product_types / 'fans.pdf')
    tree = ast.parse(Path('backend/main.py').read_text())
    names = {'_preview_source', 'public_pdf_preview_metadata', 'public_pdf_preview_page'}
    nodes = [node for node in tree.body if isinstance(node, ast.FunctionDef) and node.name in names]
    app = FastAPI()
    namespace = dict(app=app, Path=Path, HTTPException=HTTPException, FileResponse=FileResponse,
                     JSONResponse=JSONResponse, SERIES_PDFS_DIR=series, PRODUCT_TYPE_PDFS_DIR=product_types, all_product_types_pdf_path=lambda: source)
    exec(compile(ast.Module(body=nodes, type_ignores=[]), 'preview_routes', 'exec'), namespace)
    client = TestClient(app)
    response = client.get('/api/public/media/pdf-preview/metadata', params={'document': 'catalogue'})
    assert response.status_code == 200
    assert response.headers['cache-control'] == 'no-store'
    revision = response.json()['version']
    response = client.get('/api/public/media/pdf-preview/page', params={
        'document': 'catalogue', 'page': 1, 'width': 240, 'version': revision})
    assert response.status_code == 200
    assert response.headers['content-type'] == 'image/jpeg'
    for document in ['series:../catalogue.pdf', 'series:..\\catalogue.pdf', 'series:missing.pdf', 'https://example.com/file.pdf', 'product-type:../catalogue.pdf', 'product-type:..\\catalogue.pdf', 'product-type:missing.pdf']:
        assert client.get('/api/public/media/pdf-preview/metadata', params={'document': document}).status_code == 404
    assert client.get('/api/public/media/pdf-preview/metadata', params={'document': 'series:sheet.pdf'}).status_code == 200
    response = client.get('/api/public/media/pdf-preview/metadata', params={'document': 'product-type:fans.pdf'})
    assert response.status_code == 200
    assert response.json()['pages'] == 3
    response = client.get('/api/public/media/pdf-preview/page', params={
        'document': 'product-type:fans.pdf', 'page': 2, 'width': 240, 'version': response.json()['version']})
    assert response.status_code == 200
    assert response.headers['content-type'] == 'image/jpeg'

    preview_index = next(i for i, node in enumerate(tree.body) if getattr(node, 'name', '') == 'public_pdf_preview_metadata')
    spa_index = next(i for i, node in enumerate(tree.body) if isinstance(node, ast.If) and any(getattr(child, 'name', '') == 'serve_spa' for child in node.body))
    assert preview_index < spa_index


def test_layout_metadata_accounts_for_rotated_pages(tmp_path):
    source = tmp_path / 'rotated.pdf'
    writer = PdfWriter()
    writer.add_blank_page(width=300, height=400)
    writer.add_blank_page(width=300, height=400).rotate(90)
    with source.open('wb') as output:
        writer.write(output)
    assert pdf_preview.metadata(source)['aspect_ratios'] == [.75, 4 / 3]


def test_contents_preserve_series_hierarchy(tmp_path):
    source = tmp_path / 'contents.pdf'
    writer = PdfWriter()
    for _ in range(4):
        writer.add_blank_page(width=300, height=400)
    catalogue = writer.add_outline_item(title='Catalogue', page_number=0)
    series = writer.add_outline_item(title='A series', page_number=1, parent=catalogue)
    writer.add_outline_item(title='Model A1', page_number=2, parent=series)
    writer.add_outline_item(title='B series', page_number=3, parent=catalogue)
    with source.open('wb') as output:
        writer.write(output)
    assert pdf_preview.metadata(source)['contents'] == [
        {'title': 'Catalogue', 'page': 1, 'depth': 0},
        {'title': 'A series', 'page': 2, 'depth': 1},
        {'title': 'Model A1', 'page': 3, 'depth': 2},
        {'title': 'B series', 'page': 4, 'depth': 1},
    ]
