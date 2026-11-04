import asyncio
from io import BytesIO

import pytest
from fastapi import HTTPException, UploadFile
from PIL import Image
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from backend import main
from backend.database import Base
from backend.models import Product, ProductImage, ProductType, Series, SeriesImage


def image_bytes(fmt='PNG', transparent=False):
    output = BytesIO()
    Image.new('RGBA' if transparent else 'RGB', (60, 40),
              (100, 80, 60, 100) if transparent else (100, 80, 60)).save(output, format=fmt)
    return output.getvalue()


@pytest.fixture
def catalogue(tmp_path, monkeypatch):
    engine = create_engine('sqlite://')
    Base.metadata.create_all(engine)
    sessions = sessionmaker(bind=engine)
    monkeypatch.setattr(main, 'SessionLocal', sessions)
    monkeypatch.setattr(main, 'PRODUCT_IMAGES_DIR', tmp_path / 'product_images')
    monkeypatch.setattr(main, 'SERIES_IMAGES_DIR', tmp_path / 'series_images')
    monkeypatch.setattr(main, 'notify_public_catalogue_cache_refresh', lambda: None)
    with sessions() as db:
        product_type = ProductType(key='test', label='Test')
        series = Series(name='Test series', product_type=product_type)
        product = Product(model='Test product', product_type=product_type, series=series)
        db.add_all([product_type, series, product])
        db.commit()
        yield db, product.id, series.id
    engine.dispose()


@pytest.mark.parametrize('kind', ['product', 'series'])
def test_regular_upload_stores_only_converted_image_and_preview(catalogue, kind):
    db, product_id, series_id = catalogue
    owner_id = product_id if kind == 'product' else series_id
    upload = UploadFile(BytesIO(image_bytes(fmt='BMP')), filename='example.bmp')
    handler = getattr(main, f'upload_{kind}_images')
    result = asyncio.run(handler(owner_id, [upload], db))
    assert len(result) == 1
    assert result[0].file_name.endswith('.jpg')
    assert '.webp' not in result[0].public_url
    directory = getattr(main, f'{kind}_image_directory')(owner_id)
    files = list(directory.iterdir())
    assert len(files) == 2
    for path in files:
        with Image.open(path) as image:
            assert image.format == 'JPEG'
            assert image.info['progressive']
    response = getattr(main, f'serve_cms_{kind}_image')(owner_id, result[0].public_url.split('/')[-1].split('?')[0])
    assert response.media_type == 'image/jpeg'
    assert response.headers['x-accel-buffering'] == 'no'


@pytest.mark.parametrize('kind', ['product', 'series'])
def test_bulk_overwrite_handles_transparency_change(catalogue, kind):
    db, product_id, series_id = catalogue
    owner_id = product_id if kind == 'product' else series_id
    asyncio.run(main._bulk_upload_images(kind, owner_id, [
        UploadFile(BytesIO(image_bytes(transparent=True)), filename='example.png')], db))
    result = asyncio.run(main._bulk_upload_images(kind, owner_id, [
        UploadFile(BytesIO(image_bytes()), filename='example.png')], db))
    assert result.image_count == 1
    assert result.overwritten_file_names == ['example.jpg']
    directory = getattr(main, f'{kind}_image_directory')(owner_id)
    assert {path.name for path in directory.iterdir()} == {'example.jpg', 'example.jpg.preview.jpg'}


def test_migration_updates_records_removes_originals_and_is_repeatable(catalogue):
    db, product_id, series_id = catalogue
    product_image = ProductImage(product_id=product_id, file_name='photo.bmp', sort_order=0)
    series_image = SeriesImage(series_id=series_id, file_name='transparent.webp', sort_order=0)
    db.add_all([product_image, series_image])
    db.commit()
    product_path = main.product_image_target_path(product_id, product_image.file_name)
    series_path = main.series_image_target_path(series_id, series_image.file_name)
    product_path.write_bytes(image_bytes(fmt='BMP'))
    series_path.write_bytes(image_bytes(fmt='WEBP', transparent=True))
    obsolete = product_path.with_name(product_path.name + '.webp')
    obsolete.write_bytes(b'old preview')
    orphan_preview = product_path.with_name('retired_upload.png.webp')
    orphan_preview.write_bytes(b'orphan preview')
    assert main.migrate_catalogue_images() == 2
    db.expire_all()
    assert product_image.file_name.endswith('.jpg')
    assert series_image.file_name.endswith('.png')
    assert not product_path.exists()
    assert not series_path.exists()
    assert not obsolete.exists()
    assert not orphan_preview.exists()
    converted = main.product_image_path(product_id, product_image.file_name)
    before = converted.read_bytes()
    timestamp = converted.stat().st_mtime_ns
    assert main.migrate_catalogue_images() == 0
    assert converted.read_bytes() == before
    assert converted.stat().st_mtime_ns == timestamp


def test_invalid_upload_has_no_database_or_file_side_effects(catalogue):
    db, product_id, _ = catalogue
    with pytest.raises(HTTPException) as exc:
        asyncio.run(main.upload_product_images(product_id, [UploadFile(BytesIO(b'invalid'), filename='bad.jpg')], db))
    assert exc.value.status_code == 400
    assert db.query(ProductImage).count() == 0
    assert not main.PRODUCT_IMAGES_DIR.exists()


def test_failed_migration_keeps_source_and_database_reference(catalogue):
    db, product_id, _ = catalogue
    image = ProductImage(product_id=product_id, file_name='broken.bmp', sort_order=0)
    db.add(image)
    db.commit()
    source = main.product_image_target_path(product_id, image.file_name)
    source.write_bytes(b'broken image')
    with pytest.raises(RuntimeError, match='broken.bmp'):
        main.migrate_catalogue_images()
    db.expire_all()
    assert image.file_name == 'broken.bmp'
    assert source.read_bytes() == b'broken image'
