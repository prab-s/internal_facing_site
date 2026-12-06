"""The enquiry modal is application-owned, with historical email compatibility."""
import asyncio
from copy import deepcopy

import pytest
from fastapi import HTTPException
from starlette.requests import Request

from backend import main
from backend.enquiry_wording import DEFAULTS, record_wording
from backend.schemas import QuoteRequestCreate, SitePageUpdateRequest
from backend.site_cms import default_site_page_map


class DB:
    record = None
    def add(self, record):
        if isinstance(record, main.QuoteRequest): self.record = record
    def flush(self): self.record.id = 42
    def commit(self): pass
    def refresh(self, *args): pass
    def query(self, *args): raise AssertionError('The public enquiry form must not read CMS wording.')


def submit(monkeypatch, **overrides):
    db = DB()
    monkeypatch.setattr(main, '_quote_request_check_throttle', lambda key:None)
    monkeypatch.setattr(main, '_serialize_quote_request', lambda record:{'id':record.id})
    values = dict(name='Sam', email='sam@example.test', request_type='unsure', helper_thing='Fan',
                  helper_three_phase='yes', short_notes='Quiet please', page_context={})
    values.update(overrides)
    request = Request({'type':'http','headers':[], 'client':('192.0.2.1',1234)})
    asyncio.run(main.create_quote_request(QuoteRequestCreate(**values), request, db))
    return db.record


def test_no_wording_management_or_public_cms_wording_endpoints_exist():
    paths = {getattr(route, 'path', '') for route in main.app.routes}
    assert not any('/enquiry-wording' in path for path in paths)


def test_submission_uses_application_copy_and_ignores_client_supplied_wording(monkeypatch):
    record = submit(monkeypatch, page_context={'wording_token':'obsolete token', 'enquiry_wording':{'helper_thing_label':'Forged question'}})
    assert record.context_json['enquiry_wording'] == DEFAULTS
    assert 'wording_token' not in record.context_json
    for output in [main._quote_request_body(record), main._quote_request_acknowledgement_body(record),
                   main._quote_request_email_html(record), main._quote_request_email_html(record, acknowledgement=True)]:
        assert DEFAULTS['helper_thing_label'] in output and 'Fan' in output
        assert 'Forged question' not in output


def test_historical_submission_labels_are_preserved_in_both_email_formats(monkeypatch):
    record = submit(monkeypatch)
    snapshot = {**DEFAULTS, 'helper_thing_label':'Equipment needed?', 'helper_three_phase_label':'Power availability?',
                'name_label':'Contact person', 'notes_label':'Project notes', 'unsure_title':'Selection advice', 'helper_yes':'Available'}
    record.context_json['enquiry_wording'] = deepcopy(snapshot)
    assert record_wording(record) == snapshot
    for output in [main._quote_request_body(record), main._quote_request_acknowledgement_body(record),
                   main._quote_request_email_html(record), main._quote_request_email_html(record, acknowledgement=True)]:
        assert 'Equipment needed?' in output and 'Fan' in output
        assert 'Power availability?' in output and 'Available' in output
        assert 'Project notes' in output and 'Selection advice' in output


def test_tailored_requirements_keep_fixed_field_keys_and_application_labels(monkeypatch):
    record = submit(monkeypatch, request_type='tailored', attributes=['airflow'],
                    page_context={'tailored_requirements':{'airflow_max':{'label':'Forged label','value':'1800'}}})
    assert record.context_json['tailored_requirements']['airflow_max']['label'] == DEFAULTS['airflow_max_label']
    assert 'Maximum airflow: 1800' in main._quote_request_body(record)
    assert 'Maximum airflow: 1800' in main._quote_request_acknowledgement_body(record)


def test_generic_cms_cannot_update_or_publish_the_enquiry_modal():
    from types import SimpleNamespace
    page = SimpleNamespace(slug='enquiries-modal')
    class CMSDB:
        def query(self, *args): return self
        def filter(self, *args): return self
        def first(self): return page
    for operation in [lambda:main.update_site_page('enquiries-modal', SitePageUpdateRequest(content={'heading':'Changed'}), CMSDB()),
                      lambda:main.publish_site_page('enquiries-modal', CMSDB())]:
        with pytest.raises(HTTPException) as exc: operation()
        assert exc.value.status_code == 403


def test_public_pages_use_code_owned_modal_copy_without_a_cms_wording_request(monkeypatch):
    from types import SimpleNamespace
    from app.routes import pages
    async def navigation(): return []
    monkeypatch.setattr(pages.catalogue_cache, 'product_types', lambda:[{'key':'fan'}])
    monkeypatch.setattr(pages, 'api', SimpleNamespace(site_navigation=navigation))
    context = asyncio.run(pages.common_context())
    assert context['enquiry_cms'] == DEFAULTS
    assert 'enquiry_wording_token' not in context
