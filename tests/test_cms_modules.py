"""Contract and lifecycle regressions for the modular CMS."""
from copy import deepcopy
from html import escape
from datetime import datetime, timezone
from pathlib import Path
from types import SimpleNamespace
import ast
import re

import pytest
from fastapi import HTTPException
from jinja2 import Environment, FileSystemLoader, select_autoescape

from backend.cms_modules import normalize_layout, sanitize_content
from backend.cms_preview import PUBLIC_APP, render_preview
from backend.site_cms import default_site_page_map


def test_preview_template_engine_is_a_hash_locked_backend_runtime_dependency():
    """Development also installs public-site packages, which can mask omissions."""
    from packaging.requirements import Requirement
    root = Path(__file__).parents[1]
    direct = [Requirement(line) for line in (root / 'backend/requirements.txt').read_text().splitlines()
              if line.strip() and not line.startswith('#')]
    requirement = next((item for item in direct if item.name.lower() == 'jinja2'), None)
    assert requirement is not None, 'The backend preview must declare its own Jinja2 dependency.'
    locked = re.search(r'^jinja2==([^\s]+) \\\n((?:    --hash=sha256:[0-9a-f]+(?: \\)?\n)+)',
                       (root / 'backend/requirements.lock').read_text(), re.MULTILINE)
    assert locked and locked.group(1) in requirement.specifier


@pytest.mark.parametrize('slug', ['about-us', 'contact', 'engineering-services', 'past-projects', 'terms-and-conditions'])
def test_existing_layout_conversion_is_lossless_for_visible_content_and_idempotent(slug):
    old = default_site_page_map()[slug]['layout']
    untouched = deepcopy(old)
    result = normalize_layout(old)
    assert old == untouched
    assert normalize_layout(result) == result
    assert all(row['type'] == 'row' and len(row['slots']) == 4 for row in result)
    cards = [card for row in result for card in row['slots'] if card]
    assert all('cards' not in card and 'slots' not in card for card in cards)
    for source in old:
        if source['type'] in {'cards', 'carousel', 'accordion'}:
            if source.get('title'):
                assert any(escape(source['title']) in card['content'] for card in cards)
            if source.get('content'):
                assert any(sanitize_content(source['content']) in card['content'] for card in cards)
            for before in source['cards']:
                assert any(sanitize_content(before.get('content', '')) in after['content']
                           and escape(before.get('title', '')) in after['content']
                           and after['image'] == before.get('image', '') for after in cards)
        else:
            assert any(sanitize_content(source.get('content', '')) in card['content']
                       and card['image'] == source.get('image', '') and card['action'] == source.get('action') for card in cards)


def test_card_presentation_is_not_part_of_the_contract():
    layout = normalize_layout([{'type':'cards', 'radius':'none', 'backgroundColor':'red', 'gradientEnabled':True,
                               'cards':[{'content':'<p>Keep me</p>', 'backgroundColor':'blue', 'radius':'lg'}]}])
    for item in [layout[0], next(card for row in layout for card in row['slots'] if card)]:
        assert not {'radius', 'backgroundColor', 'gradientEnabled'} & item.keys()


@pytest.mark.parametrize('layout', [{}, [{'type':'unknown'}], [{'type':'grid', 'columns':5}], [{'type':'grid', 'cards':[None]}], [{'type':'grid', 'cards':[{'image':'javascript:alert(1)'}]}]])
def test_invalid_layouts_are_rejected(layout):
    with pytest.raises(ValueError):
        normalize_layout(layout)


def test_rich_text_keeps_images_and_phone_links_and_removes_executable_markup():
    layout = normalize_layout([{'type':'rich-text', 'content':'<h1>Heading</h1><p><strong>Bold</strong> <a href="tel:+644123456">Call</a><img src="/static/media/photo.png" onerror="alert(1)"></p><script>alert(1)</script>'}])
    html = next(card for row in layout for card in row['slots'] if card)['content']
    assert '<strong>Bold</strong>' in html
    assert 'href="tel:+644123456"' in html
    assert '<img src="/static/media/photo.png"' in html
    assert 'onerror' not in html and '<script' not in html


def test_preview_uses_the_public_template_and_stylesheet():
    layout = normalize_layout(default_site_page_map()['contact']['layout'])
    env = Environment(loader=FileSystemLoader(PUBLIC_APP / 'templates'), autoescape=select_autoescape())
    from customer_facing.app.cms_rendering import card_content_with_button, grouped_layout
    env.filters['card_content_with_button'] = card_content_with_button
    env.filters['grouped_layout'] = grouped_layout
    public_markup = str(env.get_template('partials/cms_sections.html').module.render_sections(layout))
    preview = render_preview(layout)
    assert public_markup.replace('/static/media/', '/api/cms/preview-media/') in preview
    assert (PUBLIC_APP / 'static/css/cms-modules.css').read_text() in preview
    assert '<style>' in preview


# Exercise endpoint functions with an isolated database boundary. No real database,
# application startup, credentials, or production data are involved.
def endpoints():
    names = {'_site_page_response', '_validate_site_page_layout', '_marketing_layout_fallback',
             'update_site_page', 'publish_site_page', 'unpublish_site_page', 'get_public_site_page',
             '_site_asset_usage', '_site_asset_response', 'get_public_site_navigation'}
    tree = ast.parse((Path(__file__).parents[1] / 'backend/main.py').read_text())
    nodes = [n for n in tree.body if isinstance(n, ast.FunctionDef) and n.name in names]
    for node in nodes:
        node.decorator_list = []
    scope = {'SitePage':type('SitePage', (), {'slug':None}), 'SiteAsset':object,
             'SitePageUpdateRequest':object, 'Session':object, 'HTTPException':HTTPException,
             'Depends':lambda *a:None, 'get_db':lambda:None,
             '_validate_action':lambda action:deepcopy(action),
             '_validate_site_page_content':lambda page, content:content,
             'backend_now':lambda:datetime.now(timezone.utc), 'PROTECTED_SITE_PAGE_SLUGS':{'enquiries-modal'}}
    exec(compile(ast.Module(body=nodes, type_ignores=[]), '<cms endpoints>', 'exec'), scope)
    return scope


class DB:
    def __init__(self, page): self.page = page
    def query(self, *args): return self
    def filter(self, *args): return self
    def first(self): return self.page
    def all(self): return [self.page]
    def commit(self): pass
    def refresh(self, *args): pass


def page_fixture():
    return SimpleNamespace(id=1, slug='custom', label='Custom', content_type='page',
                           draft_content={}, published_content={}, draft_seo={}, published_seo={},
                           draft_layout=[{'type':'rich-text', 'content':'<p>Live text</p>'}],
                           published_layout=[{'type':'rich-text', 'content':'<p>Live text</p>'}],
                           status='published', published_at=None, updated_at=datetime.now(timezone.utc))


def test_draft_save_keeps_live_version_and_navigation_until_publish_or_unpublish():
    api = endpoints(); page = page_fixture(); db = DB(page)
    body = SimpleNamespace(content={}, seo={}, layout=[{'type':'grid', 'cards':[{'content':'<p>Private edits</p>'}]}])
    api['update_site_page'](page.slug, body, db)
    assert page.status == 'draft' and page.published_at
    public = api['get_public_site_page'](page.slug, db)
    assert public['layout'][0]['slots'][0]['content'] == '<p>Live text</p>'
    api['_cms_navigation_items'] = lambda db: [{'status':'draft', 'is_live':True, 'slug':'custom', 'show_in_nav':True}]
    assert api['get_public_site_navigation'](db)
    api['publish_site_page'](page.slug, db)
    assert api['get_public_site_page'](page.slug, db)['layout'][0]['slots'][0]['content'] == '<p>Private edits</p>'
    api['unpublish_site_page'](page.slug, db)
    with pytest.raises(HTTPException) as exc:
        api['get_public_site_page'](page.slug, db)
    assert exc.value.status_code == 404
    assert page.draft_layout[0]['slots'][0]['content'] == '<p>Private edits</p>'


def test_asset_deletion_checks_draft_and_published_layout_references():
    api = endpoints(); page = page_fixture()
    page.draft_layout = [{'type':'grid', 'cards':[{'image':'/api/public/cms-media/image.png'}]}]
    assert api['_site_asset_usage'](DB(page), SimpleNamespace(file_name='image.png')) == ['Custom']
    page.published_layout = page.draft_layout; page.draft_layout = []
    assert api['_site_asset_usage'](DB(page), SimpleNamespace(file_name='image.png')) == ['Custom']


def test_asset_response_supplies_the_required_public_url():
    from backend.schemas import SiteAssetResponse
    asset = SimpleNamespace(id=1, file_name='image.png', original_file_name='image.png',
                            mime_type='image/png', file_size_bytes=128, created_at=None)
    result = endpoints()['_site_asset_response'](asset, ['Custom'])
    assert SiteAssetResponse.model_validate(result).url == '/api/public/cms-media/image.png'


def test_invalid_grids_return_a_controlled_bad_request():
    with pytest.raises(HTTPException) as exc:
        endpoints()['_validate_site_page_layout']([{'type':'grid', 'columns':0}])
    assert exc.value.status_code == 400


@pytest.mark.parametrize('prefix', ['/api/public/cms-media', '/api/public/media'])
def test_public_media_proxy_forwards_cms_images_without_exposing_the_private_backend(monkeypatch, prefix):
    import asyncio
    import httpx
    from starlette.requests import Request
    monkeypatch.syspath_prepend(str(Path(__file__).parents[1] / 'customer_facing'))
    from app.routes import media
    original_client = httpx.AsyncClient
    requested = []

    class ImageStream(httpx.AsyncByteStream):
        async def __aiter__(self):
            yield b'image bytes'

    def upstream(request):
        requested.append(request.url.path)
        return httpx.Response(200, stream=ImageStream(), headers={'content-type':'image/png'})

    monkeypatch.setattr(media.httpx, 'AsyncClient', lambda **kwargs: original_client(transport=httpx.MockTransport(upstream), **kwargs))
    async def run():
        request = Request({'type':'http', 'method':'GET', 'path':f'{prefix}/photo.png',
                           'headers':[], 'scheme':'http', 'server':('test',80), 'query_string':b''})
        response = await media.proxy_public_media(request, 'photo.png')
        return b''.join([chunk async for chunk in response.body_iterator])
    assert asyncio.run(run()) == b'image bytes'
    assert requested == [f'{prefix}/photo.png']


def test_four_slot_positions_and_empty_rows_survive_validation_and_rendering():
    source = [
        {'id':'first','type':'row','slots':[{'id':'a','title':'Column one'},None,None,{'id':'b','title':'Column four'}]},
        {'id':'second','type':'row','slots':[None,None,{'id':'c','title':'Column three'},None]},
        {'id':'empty','type':'row','slots':[None,None,None,None]},
    ]
    result = normalize_layout(source)
    assert [card['id'] if card else None for card in result[0]['slots']] == ['a',None,None,'b']
    assert [card['id'] if card else None for card in result[1]['slots']] == [None,None,'c',None]
    assert result[2]['slots'] == [None]*4
    assert normalize_layout(result) == result
    markup = render_preview(result)
    assert 'data-column="1"' in markup and 'data-column="4"' in markup and 'data-column="3"' in markup
    assert markup.count('class="cms-module-card"') == 3
    assert 'class="cms-module-grid"' not in markup


@pytest.mark.parametrize('slots', [[None]*3, [None]*5, [{'cards':[]},None,None,None], [{'slots':[]},None,None,None], [{'type':'grid'},None,None,None]])
def test_rows_cannot_have_extra_columns_or_nested_cards(slots):
    with pytest.raises(ValueError): normalize_layout([{'type':'row','slots':slots}])


def test_legacy_group_headings_intros_buttons_and_child_cards_become_plain_cards():
    result = normalize_layout([{'id':'old','type':'grid','columns':2,'title':'Services','eyebrow':'Workshop',
                               'content':'<p>Introduction</p>', 'actionLabel':'Contact us', 'action':{'type':'page','target':'/contact'},
                               'cards':[{'title':'One','content':'<p>First</p>'},{'title':'Two','content':'<p>Second</p>'}]}])
    cards = [card for row in result for card in row['slots'] if card]
    assert len(cards) == 4
    assert cards[0]['content'] == '<p>Workshop</p><h3>Services</h3><p>Introduction</p>'
    assert cards[1]['content'] == '<h3>One</h3><p>First</p>'
    assert cards[2]['content'] == '<h3>Two</h3><p>Second</p>'
    assert cards[3]['actionLabel'] == 'Contact us' and cards[3]['action']['target'] == '/contact'
    assert not any('cards' in card or 'slots' in card for card in cards)


def test_old_heading_and_introductory_label_move_into_content_once():
    original = [{'type':'row','id':'r','slots':[{'id':'c','title':'Heading & title','eyebrow':'Intro <label>','content':'<p>Existing text</p>'},None,None,None]}]
    before = deepcopy(original)
    result = normalize_layout(original)
    card = result[0]['slots'][0]
    assert card['content'] == '<p>Intro &lt;label&gt;</p><h3>Heading &amp; title</h3><p>Existing text</p>'
    assert 'title' not in card and 'eyebrow' not in card
    assert normalize_layout(result) == result
    assert original == before


def test_existing_button_starts_enabled_and_disabled_values_are_preserved():
    source = [{'id':'r','type':'row','slots':[{'id':'c','content':'<p>Body</p>',
               'actionLabel':'Read more','action':{'type':'page','target':'/contact'}},None,None,None]}]
    initial = normalize_layout(source)
    card = initial[0]['slots'][0]
    assert card['actionEnabled'] is True
    assert 'Read more' in render_preview(initial)
    card['actionEnabled'] = False
    disabled = normalize_layout(initial)
    assert 'Read more' not in render_preview(disabled)
    assert disabled[0]['slots'][0]['actionLabel'] == 'Read more'
    disabled[0]['slots'][0]['actionEnabled'] = True
    assert 'Read more' in render_preview(normalize_layout(disabled))


def test_removed_badges_and_second_buttons_do_not_survive_the_card_contract():
    layout = normalize_layout([{'id':'r','type':'row','slots':[{'id':'c','content':'<p>Body</p>',
        'actionLabel':'Only button','actionEnabled':True,'action':{'type':'page','target':'/contact'},
        'secondaryActionLabel':'Removed second','secondaryActionEnabled':True,'secondaryAction':{'type':'page','target':'/contact'},
        'badge':'Removed badge','badgeEnabled':True},None,None,None]}])
    card = layout[0]['slots'][0]
    assert not {'secondaryAction','secondaryActionLabel','secondaryActionEnabled','badge','badgeEnabled'} & card.keys()
    html = render_preview(layout)
    assert 'Only button' in html and 'Removed second' not in html and 'Removed badge' not in html


def test_option_switches_must_be_boolean():
    with pytest.raises(ValueError): normalize_layout([{'type':'row','slots':[{'actionEnabled':'false'},None,None,None]}])


def test_disabled_button_can_keep_an_unfinished_destination_until_reenabled():
    def validate(action):
        if action and action.get('target') == 'unfinished':
            raise ValueError('Choose a valid destination.')
        return deepcopy(action)
    source = [{'type':'row','slots':[{'id':'c','content':'<p>Body</p>', 'actionEnabled':False,
                                     'actionLabel':'Read more','action':{'type':'external_url','target':'unfinished'}},None,None,None]}]
    result = normalize_layout(source,validate)
    assert result[0]['slots'][0]['action']['target'] == 'unfinished'
    assert 'Read more' not in render_preview(result)
    result[0]['slots'][0]['actionEnabled'] = True
    with pytest.raises(ValueError): normalize_layout(result,validate)


def test_foreground_text_color_survives_save_normalization_and_public_rendering():
    content = '<p><font color="#1267ab">Blue text</font> and <span style="color:#ab2312">red text</span>.</p>'
    layout = normalize_layout([{'type':'row','slots':[{'id':'color','content':content},None,None,None]}])
    saved = layout[0]['slots'][0]['content']
    assert 'color="#1267ab"' in saved
    assert 'color:#ab2312' in saved
    assert saved in render_preview(layout)
    assert normalize_layout(layout) == layout


@pytest.mark.parametrize('alignment', ['left', 'center', 'right', 'justify'])
def test_paragraph_alignment_and_indentation_survive_normalization_and_preview(alignment):
    content = f'<blockquote style="margin-left:40px"><p style="text-align:{alignment}">Formatted paragraph</p></blockquote>'
    layout = normalize_layout([{'type':'row','slots':[{'id':'format','content':content},None,None,None]}])
    saved = layout[0]['slots'][0]['content']
    assert 'margin-left:40px' in saved
    assert f'text-align:{alignment}' in saved
    assert saved in render_preview(layout)
    assert normalize_layout(layout) == layout


def test_card_sizes_and_surface_switch_persist_and_render_spans():
    source = [{'id':'r1','type':'row','slots':[{'id':'a','size':'square','surfaceEnabled':False,'content':'<p>Tall card</p>'},None,None,None]},
              {'id':'r2','type':'row','slots':[None,None,{'id':'b','content':'<p>Normal card</p>'},None]},
              {'id':'r3','type':'row','slots':[{'id':'c','size':'wide','content':'<p>Wide card</p>'},None,None,None]}]
    result = normalize_layout(source)
    assert result[0]['slots'][0]['surfaceEnabled'] is False
    assert normalize_layout(result) == result
    markup = render_preview(result)
    assert '--cms-width:2;--cms-height:2' in markup
    assert '--cms-width:4;--cms-height:1' in markup
    assert 'cms-module-card-plain' in markup
    assert 'cms-slot-layout' in markup


@pytest.mark.parametrize('slots', [
    [{'id':'wide','size':'wide'},None,{'id':'collision'},None],
    [None,None,None,{'id':'outside','size':'square'}],
    [{'id':'bad','size':'arbitrary'},None,None,None],
    [{'id':'bad','size':[]},None,None,None],
    [{'id':'bad','surfaceEnabled':'false'},None,None,None],
])
def test_invalid_card_footprints_and_background_switches_are_rejected(slots):
    with pytest.raises(ValueError):normalize_layout([{'type':'row','slots':slots}])


def test_tall_card_blocks_cards_in_its_second_row_and_extends_final_row():
    with pytest.raises(ValueError):
        normalize_layout([{'type':'row','slots':[{'id':'square','size':'square'},None,None,None]},
                          {'type':'row','slots':[None,{'id':'blocked'},None,None]}])
    result=normalize_layout([{'id':'last','type':'row','slots':[None,None,{'id':'tall','size':'square'},None]}])
    assert len(result)==2
    assert result[1]['slots']==[None]*4
    assert normalize_layout(result)==result


def test_cms_modal_buttons_use_automatic_context_even_with_old_manual_switches():
    layout = normalize_layout([{'type':'row','slots':[{'id':'trigger','content':'<p>Enquire</p>',
        'actionEnabled':True,'actionLabel':'Ask the team','action':{'type':'modal','target':'quoteRequestModal',
        'defaultType':'unsure','contextFields':{'airflow':False,'pressure':False}}},None,None,None]}])
    markup = render_preview(layout)
    assert 'data-bs-target="#quoteRequestModal"' in markup
    assert 'data-quote-request-default-type="unsure"' in markup
    assert 'data-quote-request-context-fields' not in markup


@pytest.mark.parametrize('width', range(1, 5))
@pytest.mark.parametrize('height', range(1, 5))
def test_all_sixteen_card_sizes_validate_extend_and_render(width, height):
    from backend.cms_modules import CARD_SIZES
    size = next(key for key, footprint in CARD_SIZES.items() if footprint == (height, width))
    slots = [None] * 4
    slots[4 - width] = {'id': 'sized', 'size': size, 'content': '<p>Body</p>'}
    result = normalize_layout([{'id': 'row', 'type': 'row', 'slots': slots}])
    assert len(result) == height
    assert normalize_layout(result) == result
    markup = render_preview(result)
    assert f'--cms-width:{width};--cms-height:{height}' in markup
    if height > 1:
        result[-1]['slots'][3] = {'id': 'collision'}
        with pytest.raises(ValueError, match='overlap'):
            normalize_layout(result)


@pytest.mark.parametrize('content, expected', [
    ('<p>Text <strong>bold</strong></p>', '<p>Text <strong>bold</strong>BUTTON</p>'),
    ('<h2>Heading</h2><p>Last line</p>', '<h2>Heading</h2><p>Last lineBUTTON</p>'),
    ('<p>Text</p><p><br></p>', '<p>Text</p><p>BUTTON</p>'),
    ('<p>Text</p><p><strong><br></strong></p>', '<p>Text</p><p><strong></strong>BUTTON</p>'),
    ('<p>Text<br><br></p>', '<p>Text<br>BUTTON</p>'),
    ('<ul><li>First</li><li>Last</li></ul>', '<ul><li>First</li><li>LastBUTTON</li></ul>'),
    ('<div><p>Nested</p></div>', '<div><p>NestedBUTTON</p></div>'),
    ('Text without a paragraph', 'Text without a paragraphBUTTON'),
    ('<p>First</p>Trailing text', '<p>First</p>Trailing textBUTTON'),
    ('<p>Line one</p>\n<p>Line two</p>', '<p>Line one</p>\n<p>Line twoBUTTON</p>'),
    ('', 'BUTTON'),
])
def test_card_button_joins_final_content_block_without_rewriting_saved_content(content, expected):
    from customer_facing.app.cms_rendering import card_content_with_button, grouped_layout
    assert str(card_content_with_button(content, 'BUTTON')) == expected
    assert str(card_content_with_button(content, '')) == content


def grouped_source():
    return [{'id': 'r1', 'type': 'row', 'slots': [
        {'id': 'a', 'content': '<p>A</p>'}, {'id': 'b', 'content': '<p>B</p>'}, None, {'id': 'outside', 'content': '<p>Outside</p>'}],
        'groups': [{'id': 'g', 'cardIds': ['a', 'b', 'c'], 'surfaceEnabled': False,
                    'headerEnabled': True, 'header': '<h2>Group heading</h2>',
                    'footerEnabled': True, 'footer': '<p>Group footer</p>'}]},
        {'id': 'r2', 'type': 'row', 'slots': [{'id': 'c', 'content': '<p>C</p>', 'surfaceEnabled': True}, None, None, None]}]


def test_card_groups_preserve_sparse_positions_sanitize_and_round_trip():
    source = grouped_source()
    source[0]['groups'][0]['header'] += '<img src="/static/media/test.png" onerror="bad()"><script>bad()</script>'
    snapshot = deepcopy(source)
    result = normalize_layout(source)
    assert source == snapshot
    assert normalize_layout(result) == result
    group = result[0]['groups'][0]
    assert group['cardIds'] == ['a', 'b', 'c']
    assert 'onerror' not in group['header'] and '<script' not in group['header']
    assert result[1]['slots'][1] is None
    assert group['surfaceEnabled'] is False and result[1]['slots'][0]['surfaceEnabled'] is True
    assert result[0]['slots'][3]['id'] == 'outside'


@pytest.mark.parametrize('change', [
    lambda source: source[0]['groups'][0].update(cardIds=[]),
    lambda source: source[0]['groups'][0].update(cardIds=['missing']),
    lambda source: source[0]['groups'][0].update(cardIds=['b', 'outside']),
    lambda source: source[0]['groups'][0].update(cardIds=['a', 'a']),
    lambda source: source[0]['groups'][0].update(cardIds=['a', 'outside']),
    lambda source: source[0]['groups'][0].update(headerEnabled='yes'),
    lambda source: source[0]['groups'][0].update(surfaceEnabled=1),
    lambda source: source[0]['groups'][0].update(cards=[]),
    lambda source: source[0]['groups'].append({'id': 'another', 'cardIds': ['a']}),
    lambda source: source[0]['groups'].append({'id': 'g', 'cardIds': ['outside']}),
    lambda source: source[0].update(groups='invalid'),
])
def test_invalid_empty_nested_and_overlapping_groups_are_rejected(change):
    source = grouped_source()
    change(source)
    with pytest.raises(ValueError):
        normalize_layout(source)


def test_public_and_preview_groups_wrap_cards_and_keep_global_coordinates():
    from customer_facing.app.cms_rendering import grouped_layout
    layout = normalize_layout(grouped_source())
    prepared = grouped_layout(layout)
    group = next(item for item in prepared['items'] if item['type'] == 'group')
    outside = next(item for item in prepared['items'] if item['type'] == 'card')
    assert group['column'] == 1 and group['width'] == 2
    assert group['height'] == 4  # header, two existing rows, footer
    assert outside['column'] == 4 and outside['row'] == 2
    assert [(item['card']['id'], item['column'], item['row']) for item in group['cards']] == [('a', 1, 2), ('b', 2, 2), ('c', 1, 3)]
    html = render_preview(layout)
    assert html.count('data-group-id="g"') == 1
    assert 'cms-card-group-plain' in html
    assert 'Group heading' in html and 'Group footer' in html
    assert html.count('<article ') == 4
    layout[0]['groups'][0]['headerEnabled'] = False
    layout[0]['groups'][0]['footerEnabled'] = False
    hidden = render_preview(layout)
    assert 'Group heading' not in hidden and 'Group footer' not in hidden
    assert normalize_layout(layout)[0]['groups'][0]['header'] == '<h2>Group heading</h2>'


def test_group_records_follow_first_row_without_altering_member_positions():
    source = grouped_source()
    record = source[0].pop('groups')
    source[1]['groups'] = record
    result = normalize_layout(source)
    assert result[0]['groups'][0]['id'] == 'g'
    assert 'groups' not in result[1]
    assert normalize_layout(result) == result


@pytest.mark.parametrize('header', [False, True])
@pytest.mark.parametrize('footer', [False, True])
def test_group_header_and_footer_can_be_enabled_independently(header, footer):
    from customer_facing.app.cms_rendering import grouped_layout
    source = grouped_source()
    source[0]['groups'][0].update(headerEnabled=header, footerEnabled=footer)
    result = normalize_layout(source)
    item = next(item for item in grouped_layout(result)['items'] if item['type'] == 'group')
    assert item['height'] == 2 + int(header) + int(footer)
    markup = render_preview(result)
    assert ('Group heading' in markup) is header
    assert ('Group footer' in markup) is footer


def test_group_boundaries_include_full_footprints_of_tall_and_wide_cards():
    from customer_facing.app.cms_rendering import grouped_layout
    source = [{'id': 'r', 'type': 'row', 'slots': [
        {'id': 'tall', 'size': 'square'}, None, {'id': 'neighbour'}, None],
        'groups': [{'id': 'g', 'cardIds': ['tall', 'neighbour'], 'headerEnabled': True, 'header': '<h2>Heading</h2>'}]}]
    layout = normalize_layout(source)
    group = next(item for item in grouped_layout(layout)['items'] if item['type'] == 'group')
    assert group['width'] == 3 and group['height'] == 3
    assert group['cards'][0]['height'] == 2
    assert len(layout) == 2


def test_expanded_group_boundaries_preserve_empty_margins_and_public_tracks():
    from customer_facing.app.cms_rendering import grouped_layout
    source = grouped_source()
    source[0]['slots'][3] = None
    source.insert(0, {'id': 'empty-top', 'type': 'row', 'slots': [None]*4})
    source.append({'id': 'empty-bottom', 'type': 'row', 'slots': [None]*4})
    source[1]['groups'][0]['bounds'] = {'row': 0, 'column': 0, 'width': 4, 'height': 4}
    result = normalize_layout(source)
    assert normalize_layout(result) == result
    assert result[0]['groups'][0]['bounds'] == {'row': 0, 'column': 0, 'width': 4, 'height': 4}
    item = grouped_layout(result)['items'][0]
    assert item['width'] == 4 and item['height'] == 6  # Four reserved rows plus header/footer.
    assert item['cards'][0]['row'] == 3
    assert item['cards'][0]['column'] == 1
    assert '--cms-width:4;--cms-height:6' in render_preview(result)


@pytest.mark.parametrize('bounds', [
    None, [], {}, {'row': 0, 'column': 0, 'width': 0, 'height': 2},
    {'row': False, 'column': 0, 'width': 2, 'height': 2},
    {'row': -1, 'column': 0, 'width': 2, 'height': 2},
    {'row': 0, 'column': -1, 'width': 2, 'height': 2},
    {'row': 0, 'column': 0, 'width': 5, 'height': 2},
    {'row': 0, 'column': 0, 'width': 2, 'height': 3},
    {'row': 0, 'column': 0, 'width': 1, 'height': 2},
    {'row': 0, 'column': 0, 'width': 2, 'height': 1},
    {'row': 0, 'column': 0, 'width': 4, 'height': 2}, # Encloses outside card.
])
def test_invalid_explicit_group_bounds_are_rejected(bounds):
    source = grouped_source()
    source[0]['groups'][0]['bounds'] = bounds
    with pytest.raises(ValueError):
        normalize_layout(source)


def test_expanded_groups_cannot_overlap_even_in_reserved_empty_slots():
    source = [
        {'type': 'row', 'slots': [{'id': 'a'}, {'id': 'b'}, None, None], 'groups': [
            {'id': 'first', 'cardIds': ['a', 'b'], 'bounds': {'row': 0, 'column': 0, 'width': 3, 'height': 2}},
            {'id': 'second', 'cardIds': ['c', 'd'], 'bounds': {'row': 1, 'column': 2, 'width': 2, 'height': 2}}]},
        {'type': 'row', 'slots': [None]*4},
        {'type': 'row', 'slots': [None, None, {'id': 'c'}, {'id': 'd'}]},
    ]
    with pytest.raises(ValueError, match='overlap'):
        normalize_layout(source)


def test_group_copy_tracks_do_not_absorb_extra_height_from_neighbouring_spanning_cards():
    from customer_facing.app.cms_rendering import grouped_layout
    source = grouped_source()
    source[0]['slots'][3] = None
    source[0]['slots'][2] = {'id': 'photo', 'size': 'square', 'image': '/static/media/photo.jpg', 'content': '<p>Photo caption content</p>'}
    layout = normalize_layout(source)
    prepared = grouped_layout(layout)
    # fit-content caps growth at the header/footer's own content contribution.
    assert prepared['tracks'].count('fit-content(0px)') == 2
    markup = render_preview(layout)
    assert 'cms-module-card-tall' in markup
    assert 'Group heading' in markup and 'Group footer' in markup


def test_typography_presets_survive_card_group_and_preview_round_trips():
    content = '<p data-text-style="small" style="font-size:0.875rem;line-height:1.5;font-weight:400;letter-spacing:0px">Supporting note</p>'
    source = grouped_source()
    source[0]['groups'][0]['header'] = content
    source[0]['slots'][0]['content'] = content
    layout = normalize_layout(source)
    assert normalize_layout(layout) == layout
    for saved in (layout[0]['groups'][0]['header'], layout[0]['slots'][0]['content']):
        assert 'data-text-style="small"' in saved
        assert 'line-height:1.5' in saved.replace(' ', '')
    rendered = render_preview(layout)
    assert rendered.count('data-text-style="small"') == 2
    assert '[data-text-style]' in rendered
