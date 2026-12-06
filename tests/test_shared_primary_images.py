import pytest
from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from backend.database import Base
from backend.models import Product, ProductImage, ProductType, Series, SeriesImage
from backend import main


@pytest.fixture
def catalogue(tmp_path, monkeypatch):
    engine = create_engine('sqlite://')
    Base.metadata.create_all(engine)
    monkeypatch.setattr(main, 'PRODUCT_IMAGES_DIR', tmp_path / 'product_images')
    monkeypatch.setattr(main, 'SERIES_IMAGES_DIR', tmp_path / 'series_images')
    monkeypatch.setattr(main, 'notify_public_catalogue_cache_refresh', lambda: None)
    with Session(engine) as db:
        series = Series(name='AX3', product_type=ProductType(key='fan', label='Fan'), share_primary_image=True)
        first = Product(model='AX3-1', series=series)
        second = Product(model='AX3-2', series=series)
        source = ProductImage(product=first, file_name='cropped.jpg', sort_order=0)
        own = ProductImage(product=second, file_name='old.jpg', sort_order=0)
        db.add_all([series, source, own]); db.flush()
        series.primary_product_image = source
        db.commit()
        yield db, series, first, second, source, own


def test_live_link_and_reversible_override(catalogue):
    db, series, first, second, source, own = catalogue
    assert second.effective_primary_image is source
    assert second.primary_product_image_url == source.url
    second.override_series_image = True
    assert second.effective_primary_image is own
    second.override_series_image = False
    replacement = SeriesImage(series=series, file_name='new.jpg', sort_order=0)
    db.add(replacement); db.flush()
    series.primary_product_image = None
    assert second.effective_primary_image is replacement
    series.share_primary_image = False
    assert second.effective_primary_image is own


def test_cleanup_protects_assignments_and_rechecks(catalogue):
    db, series, first, second, source, own = catalogue
    directory = main.PRODUCT_IMAGES_DIR / f'product_{second.id}'
    directory.mkdir(parents=True)
    (directory / own.file_name).write_bytes(b'original')
    assert main.image_cleanup_candidates(db, series.id) == []
    with pytest.raises(HTTPException):
        main.release_series_fallbacks(series.id, {'image_ids': [source.id]}, db)
    main.release_series_fallbacks(series.id, {'image_ids': [own.id]}, db)
    items = main.image_cleanup_candidates(db, series.id)
    assert len(items) == 1
    new_assignment = ProductImage(product=second, file_name='old.jpg', sort_order=0)
    db.add(new_assignment); db.commit()
    with pytest.raises(HTTPException):
        main.delete_unused_images({'series_id': series.id, 'items': [items[0]['key']]}, db)
    assert (directory / 'old.jpg').exists()
    db.delete(new_assignment); db.commit()
    assert main.delete_unused_images({'series_id': series.id, 'items': [items[0]['key']]}, db)['deleted'] == 1
    assert not (directory / 'old.jpg').exists()


def test_linked_source_cannot_be_deleted(catalogue):
    db, series, first, second, source, own = catalogue
    with pytest.raises(HTTPException) as exc:
        main.delete_product_image(first.id, source.id, db)
    assert exc.value.status_code == 409
    with pytest.raises(HTTPException) as exc:
        main.delete_product_assets(first)
    assert exc.value.status_code == 409


def test_cleanup_filters_product_type_and_rechecks_delete_scope(catalogue):
    db, series, first, second, source, own = catalogue
    other_type = ProductType(key='controller', label='Controller')
    other_series = Series(name='Controllers', product_type=other_type)
    other_product = Product(model='Controller 1', product_type=other_type, series=other_series)
    first.product_type = series.product_type
    db.add(other_product)
    db.commit()
    for product in (first, other_product):
        directory = main.PRODUCT_IMAGES_DIR / f'product_{product.id}'
        directory.mkdir(parents=True)
        (directory / 'unused.png').write_bytes(b'image')
    scoped = main.image_cleanup_candidates(db, product_type_key='fan')
    assert len(scoped) == 1
    assert scoped[0]['key'].startswith(f'product/{first.id}/')
    assert len(main.image_cleanup_candidates(db)) == 2
    with pytest.raises(HTTPException):
        main.delete_unused_images({'product_type_key': 'controller', 'items': [scoped[0]['key']]}, db)
