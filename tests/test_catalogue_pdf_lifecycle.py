"""Published catalogues remain readable during invalidation and replacement."""
import ast
import os
from pathlib import Path
import tempfile
from uuid import uuid4

import pytest
from pypdf import PdfReader, PdfWriter


@pytest.fixture
def catalogue_functions(tmp_path):
    tree = ast.parse(Path('backend/main.py').read_text())
    names = {'invalidate_all_product_types_pdf', 'all_product_types_pdf_is_stale',
             'publish_all_product_types_pdf', 'all_product_types_pdf_path', '_latest_generated_path', '_catalogue_invalidation_token'}
    nodes = [node for node in tree.body if isinstance(node, ast.FunctionDef) and node.name in names]
    namespace = dict(Path=Path, tempfile=tempfile, os=os, uuid4=uuid4, PRODUCT_TYPE_PDFS_DIR=tmp_path,
                     ALL_PRODUCT_TYPES_PDF_FILE_NAME='product_type_printed_all.pdf')
    exec(compile(ast.Module(body=nodes, type_ignores=[]), 'catalogue_lifecycle', 'exec'), namespace)
    return namespace


def test_invalidation_keeps_published_download(catalogue_functions, tmp_path):
    functions = catalogue_functions
    path = tmp_path / 'product_type_printed_all_20261206_120000.pdf'
    path.write_bytes(b'published catalogue')
    functions['invalidate_all_product_types_pdf']()
    assert functions['all_product_types_pdf_path']() == path
    assert path.read_bytes() == b'published catalogue'
    assert functions['all_product_types_pdf_is_stale'](path)


def test_replacement_is_published_only_when_complete(catalogue_functions, tmp_path):
    functions = catalogue_functions
    path = tmp_path / 'product_type_printed_all.pdf'
    path.write_bytes(b'last complete catalogue')
    functions['invalidate_all_product_types_pdf']()

    class FailingWriter:
        def write(self, handle):
            handle.write(b'partial PDF')
            # Staging files must never be chosen by the public download resolver.
            assert functions['all_product_types_pdf_path']() == path
            assert path.read_bytes() == b'last complete catalogue'
            raise OSError('disk full')

    with pytest.raises(OSError, match='disk full'):
        functions['publish_all_product_types_pdf'](FailingWriter(), path)
    assert path.read_bytes() == b'last complete catalogue'
    assert functions['all_product_types_pdf_is_stale'](path)
    writer = PdfWriter()
    writer.add_blank_page(width=300, height=400)
    functions['publish_all_product_types_pdf'](writer, path)
    assert len(PdfReader(path).pages) == 1
    assert not functions['all_product_types_pdf_is_stale'](path)
    assert not list(tmp_path.glob('.catalogue-build-*'))


def test_changes_during_generation_remain_stale(catalogue_functions, tmp_path):
    functions = catalogue_functions
    path = tmp_path / 'product_type_printed_all.pdf'
    functions['invalidate_all_product_types_pdf']()
    generation_token = functions['_catalogue_invalidation_token']()
    functions['invalidate_all_product_types_pdf']()
    writer = PdfWriter()
    writer.add_blank_page(width=300, height=400)
    functions['publish_all_product_types_pdf'](writer, path, generation_token)
    assert len(PdfReader(path).pages) == 1
    assert functions['all_product_types_pdf_is_stale'](path)
