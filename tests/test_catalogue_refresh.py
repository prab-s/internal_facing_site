"""Exercise the refresh HTTP boundary without importing the database application."""
import ast
import json
from pathlib import Path
from types import SimpleNamespace
import urllib.error
import urllib.request

from fastapi import HTTPException
import pytest


def refresh_functions(monkeypatch, opener):
    source = (Path(__file__).resolve().parents[1] / 'backend/main.py').read_text()
    tree = ast.parse(source)
    functions = [node for node in tree.body if isinstance(node, ast.FunctionDef) and node.name in {
        '_request_public_catalogue_cache_refresh', 'refresh_public_catalogue_cache'
    }]
    monkeypatch.setattr(urllib.request, 'urlopen', opener)
    namespace = dict(urllib=urllib, json=json, HTTPException=HTTPException,
                     PUBLIC_CATALOGUE_SITE_URL='http://customer_facing:8004', CMS_API_TOKEN='test-token')
    exec(compile(ast.Module(body=functions, type_ignores=[]), '<refresh>', 'exec'), namespace)
    return namespace


def test_refresh_uses_private_url_with_token_and_allows_slow_refresh(monkeypatch):
    class Response:
        def __enter__(self): return self
        def __exit__(self, *args): pass
        def read(self): return b'{"products":279}'

    def open_request(request, timeout):
        assert request.full_url == 'http://customer_facing:8004/api/cache/refresh'
        assert request.method == 'POST'
        assert request.get_header('Authorization') == 'Bearer test-token'
        assert timeout == 30
        return Response()

    functions = refresh_functions(monkeypatch, open_request)
    assert functions['refresh_public_catalogue_cache']() == {'products': 279}


def test_refresh_timeout_returns_a_controlled_gateway_error(monkeypatch):
    def timeout(*args, **kwargs): raise TimeoutError('slow refresh')
    functions = refresh_functions(monkeypatch, timeout)
    with pytest.raises(HTTPException) as error:
        functions['refresh_public_catalogue_cache']()
    assert error.value.status_code == 502
    assert 'unavailable' in error.value.detail
