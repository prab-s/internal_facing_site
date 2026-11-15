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
