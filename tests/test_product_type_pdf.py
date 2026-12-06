import pytest
from pypdf import PdfReader, PdfWriter

from backend.main import (
    SEPARATOR_PAGE_HEIGHT_PT,
    SEPARATOR_PAGE_WIDTH_PT,
    _append_pdf_page_slice,
)


def test_combined_pdf_page_slice_normalises_mixed_a4_boxes(tmp_path):
    source = tmp_path / "mixed.pdf"
    writer = PdfWriter()
    writer.add_blank_page(width=594.96, height=841.92)
    writer.add_blank_page(width=595.275591, height=841.889764)
    with source.open("wb") as handle:
        writer.write(handle)

    combined = PdfWriter()
    assert _append_pdf_page_slice(combined, source, 0) == 2
    output = tmp_path / "combined.pdf"
    with output.open("wb") as handle:
        combined.write(handle)

    pages = PdfReader(str(output)).pages
    assert len(pages) == 2
    for page in pages:
        assert float(page.mediabox.width) == pytest.approx(SEPARATOR_PAGE_WIDTH_PT)
        assert float(page.mediabox.height) == pytest.approx(SEPARATOR_PAGE_HEIGHT_PT)
        assert float(page.cropbox.width) == pytest.approx(SEPARATOR_PAGE_WIDTH_PT)
        assert float(page.cropbox.height) == pytest.approx(SEPARATOR_PAGE_HEIGHT_PT)


def test_stamp_pdf_preserves_content_and_adds_numbered_tabs(tmp_path):
    from reportlab.pdfgen import canvas
    from backend.main import stamp_pdf_file

    source = tmp_path / "source.pdf"
    drawing = canvas.Canvas(str(source))
    for label in ("First catalogue page", "Second catalogue page"):
        drawing.drawString(50, 500, label)
        drawing.showPage()
    drawing.save()
    output = tmp_path / "stamped.pdf"
    stamp_pdf_file(source, output, [{"tab_label": "Fans", "tab_color": "#336699"}])

    pages = PdfReader(str(output)).pages
    assert len(pages) == 2
    for index, label in enumerate(("First catalogue page", "Second catalogue page")):
        text = pages[index].extract_text()
        assert label in text
        assert str(index + 1) in text
    assert "Fans" in pages[0].extract_text()
    assert "Fans" not in pages[1].extract_text()
    assert "Fans" not in PdfReader(str(source)).pages[0].extract_text()


def test_combined_pdf_scales_content_after_import(tmp_path):
    from reportlab.pdfgen import canvas

    source = tmp_path / "non_a4.pdf"
    drawing = canvas.Canvas(str(source), pagesize=(600, 850))
    drawing.drawString(50, 500, "Keep this content")
    drawing.showPage()
    drawing.save()
    writer = PdfWriter()
    assert _append_pdf_page_slice(writer, source, 0) == 1
    output = tmp_path / "combined.pdf"
    writer.write(str(output))
    page = PdfReader(str(output)).pages[0]
    assert "Keep this content" in page.extract_text()
    assert float(page.mediabox.width) == pytest.approx(SEPARATOR_PAGE_WIDTH_PT)
    assert float(page.mediabox.height) == pytest.approx(SEPARATOR_PAGE_HEIGHT_PT)


def _labelled_pdf(path, labels):
    from reportlab.pdfgen import canvas
    drawing = canvas.Canvas(str(path))
    for label in labels:
        drawing.drawString(50, 500, label)
        drawing.showPage()
    drawing.save()
    return path


@pytest.mark.parametrize('intro_count', [3, 4, 5, 6])
@pytest.mark.parametrize('series_counts', [(4, 4), (3, 4), (4, 3)])
def test_series_covers_share_left_right_spread(tmp_path, intro_count, series_counts):
    from backend.main import _append_pdf_pages, _append_product_type_series_pdfs
    intro = _labelled_pdf(tmp_path / 'intro.pdf', ['Contents'] * intro_count)
    paths = [
        _labelled_pdf(tmp_path / f'series-{i}.pdf',
                      [f'Series {i} left', f'Series {i} right'] + ['Product'] * (count - 2))
        for i, count in enumerate(series_counts)
    ]
    writer = PdfWriter()
    _append_pdf_pages(writer, intro)
    count = _append_product_type_series_pdfs(writer, paths, intro_count)
    assert count == len(writer.pages)
    expected_buffers = 0
    cursor = intro_count
    for series_count in series_counts:
        if cursor % 2 == 0:
            expected_buffers += 1
            cursor += 1
        cursor += series_count
    assert count == intro_count + sum(series_counts) + expected_buffers
    for i in range(len(paths)):
        left_index = next(index for index, page in enumerate(writer.pages)
                          if f'Series {i} left' in page.extract_text())
        assert (left_index + 1) % 2 == 0
        assert f'Series {i} right' in writer.pages[left_index + 1].extract_text()


def test_full_catalogue_recalculates_alignment_and_contents(tmp_path, monkeypatch):
    from types import SimpleNamespace
    import backend.main as main

    types = [SimpleNamespace(id=i, sort_order=i, key=f'type-{i}', label=f'Type {i}') for i in (1, 2)]
    sources = {}
    paths = {}
    summaries = {}
    for item in types:
        sources[item.id] = _labelled_pdf(tmp_path / f'type-{item.id}.pdf',
            ['Shared cover', 'Company', 'Contact', 'Old contents', 'Obsolete buffer'])
        paths[item.id] = [_labelled_pdf(tmp_path / f'series-{item.id}.pdf',
            [f'Series {item.id} left', f'Series {item.id} right', 'Overview', 'Product'])]
        summaries[item.id] = [dict(id=item.id, name=f'Series {item.id}', page_count=4, cover_page_count=3)]
    monkeypatch.setattr(main, 'product_type_pdf_path', lambda item: sources[item.id])
    monkeypatch.setattr(main, 'build_product_type_series_pdf_summaries',
                        lambda item, **kwargs: (summaries[item.id], paths[item.id]))
    monkeypatch.setattr(main, '_product_type_pdf_intro_page_count', lambda *args: 4)
    monkeypatch.setattr(main, 'product_type_contents_page_chunks', lambda summaries: [summaries])
    monkeypatch.setattr(main, 'product_type_pdf_series_names', lambda item: [])
    monkeypatch.setattr(main, 'build_product_type_series_collage_image_uri', lambda *args: '')
    monkeypatch.setattr(main, 'build_product_type_pdf_html', lambda *args: ('intro', ''))
    monkeypatch.setattr(main, 'render_pdf_from_html', lambda html, path, css:
                        _labelled_pdf(path, ['Shared cover', 'Company', 'Contact', 'New contents']))
    output = tmp_path / 'combined.pdf'
    monkeypatch.setattr(main, 'new_all_product_types_pdf_path', lambda: output)
    monkeypatch.setattr(main, '_catalogue_invalidation_token', lambda: None)
    monkeypatch.setattr(main, 'publish_all_product_types_pdf', lambda writer, path, token: writer.write(str(path)))
    main.generate_all_product_types_pdf(types)
    reader = PdfReader(output)
    texts = [page.extract_text() for page in reader.pages]
    assert not any('Obsolete buffer' in text or 'Old contents' in text for text in texts)
    assert sum('Shared cover' in text for text in texts) == 1
    for item in types:
        summary = summaries[item.id][0]
        index = next(i for i, text in enumerate(texts) if f'Series {item.id} left' in text)
        assert (index + 1) % 2 == 0
        assert summary['page_start'] == index + 1
        assert f'Series {item.id} right' in texts[index + 1]
    assert len(reader.outline) > 0
