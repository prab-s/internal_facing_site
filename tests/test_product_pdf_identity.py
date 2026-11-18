import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from pypdf import PdfWriter, PdfReader

from backend import main, models
from backend.database import Base
from backend.models import Product


@pytest.fixture
def catalogue(tmp_path, monkeypatch):
    engine = create_engine('sqlite://')
    Base.metadata.create_all(engine)
    directory = tmp_path / 'data' / 'product_pdfs'
    directory.mkdir(parents=True)
    monkeypatch.setattr(models, '__file__', str(tmp_path / 'backend' / 'models.py'))
    monkeypatch.setattr(main, 'PRODUCT_PDFS_DIR', directory)
    with Session(engine) as db:
        yield db, directory
    engine.dispose()


def test_same_model_pdfs_are_generated_and_resolved_by_product(catalogue, monkeypatch):
    db, directory = catalogue
    first, second = Product(model='500-150'), Product(model='500-150')
    db.add_all([first, second]); db.commit()
    monkeypatch.setattr(main, 'build_product_pdf_html', lambda p: (f'Product {p.id}', ''))
    def render(content, path, *args, **kwargs):
        writer = PdfWriter()
        writer.add_blank_page(width=100, height=100)
        writer.add_metadata({'/Title': content})
        writer.write(path)
    monkeypatch.setattr(main, 'render_pdf_from_html', render)
    a, b = main.generate_product_pdf(first), main.generate_product_pdf(second)
    assert a != b
    assert PdfReader(a).metadata.title == f'Product {first.id}'
    assert PdfReader(b).metadata.title == f'Product {second.id}'
    for product, path in [(first, a), (second, b)]:
        assert main.product_pdf_path(product) == path
        assert path.name in product.product_pdf_url
        assert product.product_printed_pdf_size_bytes == path.stat().st_size
    first.model = 'Renamed model'; db.commit()
    assert main.product_pdf_path(first) == a
    assert a.name in first.product_pdf_url


@pytest.mark.parametrize('prefix', ['product_printed', 'product_online', 'product'])
def test_ambiguous_legacy_files_are_not_offered(catalogue, prefix):
    db, directory = catalogue
    # Different punctuation also collides in the old filename namespace.
    first, second = Product(model='500-150'), Product(model='500/150')
    db.add_all([first, second]); db.commit()
    legacy = directory / f'{prefix}_500_150_20261116_020512.pdf'
    legacy.write_bytes(b'wrong product')
    assert first.resolve_product_pdf_file(prefix) is None
    assert second.resolve_product_pdf_file(prefix) is None
    assert first._product_pdf_media_url(prefix) is None
    assert not main.product_pdf_path(first).exists()


def test_unique_legacy_pdf_is_available_until_regenerated(catalogue):
    db, directory = catalogue
    product = Product(model='Unique model')
    db.add(product); db.commit()
    legacy = directory / 'product_printed_unique_model.pdf'
    legacy.write_bytes(b'legacy')
    assert main.product_pdf_path(product) == legacy
    assert legacy.name in product.product_pdf_url
    current = directory / f'product_printed_record-{product.id}_20261118_120000.pdf'
    current.write_bytes(b'current')
    # Prefer owned output even if a legacy file has a later filesystem mtime.
    legacy.touch()
    assert main.product_pdf_path(product) == current
    assert current.name in product.product_pdf_url
