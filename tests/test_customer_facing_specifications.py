import ast
from pathlib import Path
import sys
from xml.etree import ElementTree as ET

import html5lib

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'customer_facing'))
from app.view_templates import templates


def parameter(name, order, *, number=None, text=None, unit=None):
    return dict(parameter_name=name, sort_order=order, value_number=number,
                value_string=text, unit=unit)


def test_specification_cards_preserve_data_order_units_and_escape_html():
    product = {'parameter_groups': [
        dict(group_name='Motor', sort_order=2, parameters=[
            parameter('Power', 2, number=1.5, unit='kW'),
            parameter('Voltage', 1, number=0, unit='V'),
        ]),
        dict(group_name='Main', sort_order=1, parameters=[
            parameter('Mounting', 1, text='<script>unsafe</script>', unit='custom'),
            parameter('Unknown', 2),
        ]),
        dict(group_name='Custom group', sort_order=3, parameters=[]),
    ]}
    rendered = templates.env.get_template('partials/specs_table.html').render(product=product)
    doc = html5lib.parseFragment(rendered, namespaceHTMLElements=False)
    headings = [''.join(h.itertext()).strip() for h in doc.findall('.//h3')]
    assert headings == ['Main', 'Motor', 'Custom group']
    uses = doc.findall('.//{http://www.w3.org/2000/svg}use')
    assert [use.attrib['href'].split('#')[-1] for use in uses] == ['mounting', 'motor', 'spec']
    values = [' '.join(''.join(dd.itertext()).split()) for dd in doc.findall('.//dd')]
    assert values == ['<script>unsafe</script> custom', '—', '0 V', '1.5 kW']
    assert not doc.findall('.//script')
    assert not doc.findall('.//table')
    assert 'No specifications available.' in rendered


def test_website_specification_artwork_matches_pdf():
    module = ast.parse((ROOT / 'backend/main.py').read_text())
    icons = next(ast.literal_eval(node.value) for node in module.body
                 if isinstance(node, ast.Assign) and any(
                     isinstance(target, ast.Name) and target.id == 'SPECIFICATION_ICONS'
                     for target in node.targets))
    sprite = ET.parse(ROOT / 'customer_facing/app/static/media/specification-icons.svg').getroot()
    for symbol in sprite:
        expected = ET.fromstring(f'<symbol xmlns="http://www.w3.org/2000/svg">{icons[symbol.attrib["id"]]}</symbol>')
        assert [ET.tostring(path) for path in symbol] == [ET.tostring(path) for path in expected]
    assert (ROOT / 'templates/fonts/RobotoCondensed.ttf').read_bytes() == (
        ROOT / 'customer_facing/app/static/fonts/RobotoCondensed.ttf').read_bytes()
