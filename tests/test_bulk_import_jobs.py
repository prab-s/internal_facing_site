"""Workbook jobs own their inputs and sessions beyond the upload request."""
import asyncio
import inspect
import io
from contextlib import contextmanager
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import Mock

import pytest
from fastapi import HTTPException, UploadFile

from backend import main
from backend.schemas import BulkImportResponse


def job_response():
    return dict(id='a' * 32, job_type='bulk_workbook_import', status='queued',
                created_at='2026-11-30T00:00:00+13:00')


def test_job_stages_upload_and_retains_report_after_request_closes(monkeypatch, tmp_path):
    monkeypatch.setattr(main, 'IMPORTS_DIR', tmp_path)
    captured = {}
    request_db = Mock()
    worker_db = SimpleNamespace(info={})

    @contextmanager
    def session():
        yield worker_db

    def start(job_type, work):
        request_db.close.assert_called_once()
        captured['work'] = work
        assert job_type == 'bulk_workbook_import'
        return job_response()

    def sources(uploads, manifest):
        assert uploads[0].filename == 'AX5.xlsx'
        assert uploads[0].file.read() == b'workbook contents'
        assert manifest == '{"defaults":{}}'
        captured['staging'] = Path(uploads[0].file.name).parent
        return {'AX5-1': [{'airflow': 1}]}, {}, {}

    report = BulkImportResponse(dry_run=False, created_products=12, errors=['One sheet failed'])
    process = Mock(return_value=report)
    monkeypatch.setattr(main, 'SessionLocal', session)
    monkeypatch.setattr(main, 'start_maintenance_job', start)
    monkeypatch.setattr(main, 'bulk_import_sources_from_uploads', sources)
    monkeypatch.setattr(main, 'bulk_import_process_payloads', process)
    upload = UploadFile(filename='AX5.xlsx', file=io.BytesIO(b'workbook contents'))
    result = main.start_bulk_import_job(
        files=[upload], manifest_json='{"defaults":{}}', db=request_db,
        downsample_imported_curves=True, downsample_point_count=5,
    )
    asyncio.run(upload.close())
    assert result.status == 'queued'
    progress = Mock()
    completed = captured['work'](progress)
    assert not captured['staging'].exists()
    assert process.call_args.args[0] is worker_db
    assert process.call_args.kwargs['default_downsample_imported_curves'] is True
    assert process.call_args.kwargs['progress'] is progress
    report_id = completed['result_download_url'].rsplit('/', 1)[-1]
    assert main.get_bulk_import_report(report_id) == report


def test_failed_worker_cleans_up_staged_files(monkeypatch, tmp_path):
    staging = tmp_path / 'staged'
    staging.mkdir()
    monkeypatch.setattr(main.tempfile, 'mkdtemp', lambda **kw: str(staging))
    captured = {}

    def start(kind, work):
        captured['work'] = work
        return job_response()

    monkeypatch.setattr(main, 'start_maintenance_job', start)
    monkeypatch.setattr(main, 'bulk_import_sources_from_uploads', Mock(side_effect=ValueError('Bad workbook')))
    main.start_bulk_import_job(files=[UploadFile(filename='AX5.xlsx', file=io.BytesIO(b'bad'))],
                                          manifest_json=None, db=Mock())
    with pytest.raises(ValueError, match='Bad workbook'):
        captured['work'](Mock())
    assert not staging.exists()


def test_rejected_job_cleans_up_staged_files(monkeypatch, tmp_path):
    staging = tmp_path / 'staged'
    staging.mkdir()
    monkeypatch.setattr(main.tempfile, 'mkdtemp', lambda **kw: str(staging))
    monkeypatch.setattr(main, 'start_maintenance_job', Mock(side_effect=HTTPException(409, 'Already running')))
    with pytest.raises(HTTPException) as error:
        main.start_bulk_import_job(files=[UploadFile(filename='AX5.xlsx', file=io.BytesIO(b'data'))],
                                              manifest_json=None, db=Mock())
    assert error.value.status_code == 409
    assert not staging.exists()


@pytest.mark.parametrize('report_id', ['../secret', 'missing', 'a' * 32])
def test_missing_or_invalid_report_is_not_read(monkeypatch, tmp_path, report_id):
    monkeypatch.setattr(main, 'IMPORTS_DIR', tmp_path)
    with pytest.raises(HTTPException) as error:
        main.get_bulk_import_report(report_id)
    assert error.value.status_code == 404


def test_bulk_graph_refresh_defers_series_until_finalisation(monkeypatch):
    series = SimpleNamespace(id=7)
    db = SimpleNamespace(info={'bulk_import_deferred_series': {}})
    render = Mock()
    monkeypatch.setattr(main, 'sync_graph_image', render)
    for _ in range(20):
        main.refresh_graph_for_product(db, SimpleNamespace(series=series))
    assert db.info['bulk_import_deferred_series'] == {7: series}
    render.assert_not_called()


def test_legacy_import_runs_in_threadpool():
    assert not inspect.iscoroutinefunction(main.bulk_import_assets)


def test_multi_sheet_import_renders_products_once_and_shared_series_once(monkeypatch):
    series = SimpleNamespace(id=7, name='AX5')
    db = Mock()
    db.info = {'bulk_import_deferred_series': {}}
    render_product = Mock()
    render_series = Mock()
    notify = Mock()
    monkeypatch.setattr(main, 'sync_graph_image', render_product)
    monkeypatch.setattr(main, 'refresh_series_graph', render_series)
    monkeypatch.setattr(main, 'sync_series_image_files', Mock())
    monkeypatch.setattr(main, 'sync_product_image_files', Mock())
    monkeypatch.setattr(main, 'notify_public_catalogue_cache_refresh', notify)
    monkeypatch.setattr(main, 'bulk_import_find_product', lambda *args: None)
    products = []

    def create(body, session):
        product = SimpleNamespace(id=len(products) + 1, model=body.model,
                                  product_type_key='fan', series_name='AX5', series=series,
                                  rpm_lines=[], efficiency_points=[])
        products.append(product)
        main.refresh_graph_for_product(session, product)
        render_product.assert_not_called()
        render_series.assert_not_called()
        return product

    monkeypatch.setattr(main, 'create_product', create)
    tables = {f'AX5-{index}': [{'airflow_l_s': 0, 'pressure_1000rpm': 100},
                              {'airflow_l_s': 10, 'pressure_1000rpm': 0}]
              for index in range(3)}
    tables['__manifest__'] = {'defaults': {'permissible_use_mode': 'none'}}
    progress = Mock()
    report = main.bulk_import_process_payloads(db, tables, {}, {}, False, progress=progress)
    assert report.errors == []
    assert report.created_products == 3
    assert render_product.call_count == 3
    render_series.assert_called_once_with(series)
    notify.assert_called_once()
    assert 'bulk_import_deferred_series' not in db.info
    assert any('AX5-2' in call.args[0] for call in progress.call_args_list)


@pytest.mark.parametrize('job_type', ['bulk_workbook_analysis', 'bulk_workbook_import', 'bulk_workbook_retry'])
def test_overlapping_workbook_jobs_are_rejected(monkeypatch, job_type):
    db = Mock()
    db.query.return_value.filter.return_value.first.return_value = SimpleNamespace(status='running')

    @contextmanager
    def session():
        yield db

    monkeypatch.setattr(main, 'SessionLocal', session)
    with pytest.raises(HTTPException) as error:
        main.create_maintenance_job(job_type)
    assert error.value.status_code == 409
    db.add.assert_not_called()
