"""Failure recovery against isolated databases and fake renderer/network boundaries."""
import io
from contextlib import contextmanager
from types import SimpleNamespace
from unittest.mock import Mock

import pytest
from fastapi import UploadFile, HTTPException
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from backend import main
from backend.database import Base
from backend.models import Product, ProductType, Series, ProductParameterGroup
from backend.schemas import BulkImportResponse


def test_failed_sheet_rolls_back_metadata_and_graph_changes_and_later_sheets_continue(monkeypatch):
    engine = create_engine('sqlite://')
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        kind = ProductType(key='fan', label='Fan', supports_graph=True)
        series = Series(name='AX5', product_type=kind)
        products = [Product(model=name, product_type=kind, series=series, show_rpm_band_shading=False)
                    for name in ['first', 'bad', 'last']]
        db.add_all([kind, series, *products])
        db.commit()
        ids = {product.model: product.id for product in products}
        series_id = series.id
        real_replace = main.replace_product_graph_data

        def replace(session, product, *args):
            if product.model == 'bad':
                session.add(ProductParameterGroup(product_id=product.id, group_name=None))
                session.flush()  # Real database IntegrityError, after the metadata save helper.
            return real_replace(session, product, *args)

        monkeypatch.setattr(main, 'replace_product_graph_data', replace)
        monkeypatch.setattr(main, 'sync_product_image_files', Mock())
        monkeypatch.setattr(main, 'sync_series_image_files', Mock())
        render = Mock()
        monkeypatch.setattr(main, 'sync_graph_image', render)
        monkeypatch.setattr(main, 'refresh_series_graph', Mock())
        monkeypatch.setattr(main, 'notify_public_catalogue_cache_refresh', Mock())
        tables = {name: [{'airflow_l_s': 0, 'pressure_1000rpm': 100},
                         {'airflow_l_s': 10, 'pressure_1000rpm': 0}]
                  for name in ids}
        tables['__manifest__'] = {'defaults': {'series_id': series_id, 'permissible_use_mode': 'none'}}
        db.info['bulk_import_deferred_series'] = {}
        report = main.bulk_import_process_payloads(db, tables, {}, {}, False)
        assert report.updated_products == 2
        assert len(report.errors) == 1
        assert "'bad'" in report.errors[0]
        assert not report.finalization_failures
        assert render.call_count == 2
        assert db.get(Product, ids['first']).show_rpm_band_shading is True
        assert db.get(Product, ids['bad']).show_rpm_band_shading is False
        assert db.get(Product, ids['last']).show_rpm_band_shading is True
        assert len(db.get(Product, ids['first']).rpm_lines) == 1
        assert not db.get(Product, ids['bad']).rpm_lines
        assert len(db.get(Product, ids['last']).rpm_lines) == 1
    engine.dispose()


@pytest.mark.parametrize('names', [('AX5', 'AX5'), ('AX5', 'ax5')])
def test_duplicate_sheet_names_across_workbooks_fail_before_processing(monkeypatch, names):
    monkeypatch.setattr(main, 'load_bulk_import_workbook', Mock(side_effect=[
        ({names[0]: [{'first': 1}]}, {}), ({names[1]: [{'second': 2}]}, {})]))
    uploads = [UploadFile(filename=name, file=io.BytesIO(b'workbook')) for name in ['first.xlsx', 'second.xlsx']]
    with pytest.raises(ValueError, match='Duplicate sheet/table name') as error:
        main.bulk_import_sources_from_uploads(uploads)
    assert 'first.xlsx' in str(error.value) and 'second.xlsx' in str(error.value)


def test_graph_failure_does_not_stop_other_graphs_or_lose_report(monkeypatch, tmp_path):
    monkeypatch.setattr(main, 'IMPORTS_DIR', tmp_path)
    db = Mock()
    products = {key: SimpleNamespace(id=key, rpm_lines=[], efficiency_points=[]) for key in [1, 2]}
    render = Mock(side_effect=[RuntimeError('Renderer failed'), None])
    monkeypatch.setattr(main, 'sync_graph_image', render)
    monkeypatch.setattr(main, 'sync_product_image_files', Mock())
    monkeypatch.setattr(main, 'refresh_series_graph', Mock())
    monkeypatch.setattr(main, 'sync_series_image_files', Mock())
    monkeypatch.setattr(main, 'notify_public_catalogue_cache_refresh', Mock())
    report = BulkImportResponse(dry_run=False, created_products=2)
    main.bulk_import_finalize(db, report, products, {3: SimpleNamespace(id=3)})
    assert render.call_count == 2
    assert db.commit.call_count == 2
    db.rollback.assert_called_once()
    assert report.created_products == 2
    assert report.finalization_failures == [{'kind': 'product', 'id': 1, 'error': 'Renderer failed'}]
    result = main.save_bulk_import_report(report)
    stored = main.get_bulk_import_report(result['result_download_url'].rsplit('/', 1)[-1])
    assert stored == report


def test_retry_only_finalizes_failed_records_and_keeps_original_report(monkeypatch, tmp_path):
    monkeypatch.setattr(main, 'IMPORTS_DIR', tmp_path)
    original = BulkImportResponse(dry_run=False, created_products=3,
        finalization_failures=[{'kind': 'product', 'id': 8, 'error': 'Renderer unavailable'}])
    original_id = main.save_bulk_import_report(original)['result_download_url'].rsplit('/', 1)[-1]
    captured = {}

    def start(kind, work):
        assert kind == 'bulk_workbook_retry'
        captured['work'] = work
        return dict(id='a' * 32, job_type=kind, status='queued', created_at='2026-12-06T00:00:00+13:00')

    @contextmanager
    def session():
        yield Mock()

    monkeypatch.setattr(main, 'start_maintenance_job', start)
    monkeypatch.setattr(main, 'SessionLocal', session)
    finalize = Mock()
    monkeypatch.setattr(main, 'bulk_import_finalize', finalize)
    main.retry_bulk_import_finalization(original_id, db=Mock())
    result = captured['work'](Mock())
    assert finalize.call_args.args[2] == {8: None}
    assert finalize.call_args.args[3] == {}
    recovered = main.get_bulk_import_report(result['result_download_url'].rsplit('/', 1)[-1])
    assert recovered.created_products == 3
    assert not recovered.finalization_failures
    assert main.get_bulk_import_report(original_id) == original


def test_retry_refuses_dry_runs_and_reports_without_pending_updates(monkeypatch):
    monkeypatch.setattr(main, 'get_bulk_import_report', lambda _: BulkImportResponse(dry_run=True))
    with pytest.raises(HTTPException) as error:
        main.retry_bulk_import_finalization('a' * 32, db=Mock())
    assert error.value.status_code == 400


def test_failed_sheet_retry_does_not_process_unselected_new_sheets(monkeypatch):
    db = Mock()
    db.info = {}
    monkeypatch.setattr(main, 'bulk_import_find_product', lambda *args: None)
    row = [{'airflow_l_s': 0, 'pressure_1000rpm': 100}]
    tables = {'bad': row, 'good': row, 'new_unrelated_sheet': row,
              '__manifest__': {'defaults': {'only_sheet_names': ['bad'], 'permissible_use_mode': 'none'}}}
    report = main.bulk_import_process_payloads(db, tables, {}, {}, True)
    assert report.created_products == 1
    assert report.skipped_sheets == ['good', 'new_unrelated_sheet']


def test_missing_selected_retry_sheet_is_rejected_before_writes():
    db = Mock()
    with pytest.raises(ValueError, match='Selected retry sheets were not found'):
        main.bulk_import_process_payloads(db, {'__manifest__': {'defaults': {'only_sheet_names': ['missing']}}}, {}, {}, False)
    db.commit.assert_not_called()
    db.flush.assert_not_called()


def test_failed_new_product_does_not_leave_a_partially_created_record(monkeypatch):
    engine = create_engine('sqlite://')
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        db.add(ProductType(key='fan', label='Fan', supports_graph=True))
        db.commit()
        real_create = main.create_product

        def create(body, session):
            product = real_create(body, session)
            if body.model == 'bad':
                raise RuntimeError('Failed after product creation')
            return product

        monkeypatch.setattr(main, 'create_product', create)
        monkeypatch.setattr(main, 'sync_product_image_files', Mock())
        monkeypatch.setattr(main, 'sync_series_image_files', Mock())
        monkeypatch.setattr(main, 'sync_graph_image', Mock())
        monkeypatch.setattr(main, 'refresh_series_graph', Mock())
        monkeypatch.setattr(main, 'notify_public_catalogue_cache_refresh', Mock())
        db.info['bulk_import_deferred_series'] = {}
        tables = {name: [{'airflow_l_s': 0, 'pressure_1000rpm': 100}] for name in ['first', 'bad', 'last']}
        tables['__manifest__'] = {'defaults': {'series_name': 'AX5', 'permissible_use_mode': 'none'}}
        report = main.bulk_import_process_payloads(db, tables, {}, {}, False)
        assert report.created_products == 2
        assert report.created_series == 1
        assert len(report.errors) == 1
        assert {product.model for product in db.query(Product).all()} == {'first', 'last'}
        assert db.query(Series).count() == 1
    engine.dispose()
