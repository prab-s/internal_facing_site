from types import SimpleNamespace as Record

import html5lib
import pytest

from backend import main


@pytest.mark.parametrize(('number', 'text', 'expected'), [
    (3.25, None, '3.25 A'), (0, None, '0 A'),
    (None, '2.1–4.2 A', '2.1–4.2 A'), (None, None, '—'),
])
def test_series_table_displays_motor_flc_in_place_of_sound_power(monkeypatch, number, text, expected):
    monkeypatch.setattr(main, 'get_template_definition', lambda *args: None)
    monkeypatch.setattr(main, '_series_performance_candidate_columns', lambda series: [('Main', 'Mounting style', 'Mounting style')])
    product = Record(model='100', rpm_lines=[], parameter_groups=[
        Record(group_name='Motor', parameters=[
            Record(parameter_name='FLC', value_number=number, value_string=text, unit='A'),
        ]),
    ], fan_acoustic_table={'rows': [{'sound_power_levels': {'63': 91, '125': 99}}]})
    series = Record(name='AX5', products=[product], printed_template_id=None, template_id=None)
    rendered = main.render_series_performance_table_html(series, include_product_links=False)
    doc = html5lib.parseFragment(rendered, namespaceHTMLElements=False)
    headers = [''.join(th.itertext()) for th in doc.findall('.//thead/tr/th')]
    cells = [''.join(td.itertext()) for td in doc.findall('.//tbody/tr/td')]
    assert 'FLC' in headers
    assert cells[headers.index('FLC')] == expected
    assert len(headers) == len(cells) == 10
    assert 'SWL' not in rendered
    assert 'dB' not in rendered
    assert 'performance-table__col--flc' in rendered
