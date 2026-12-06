"""Shared card rendering for the public site and the internal CMS preview."""
import re
from html.parser import HTMLParser

from markupsafe import Markup


class _FinalBlock(HTMLParser):
    blocks = {'p', 'div', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'li', 'blockquote'}
    voids = {'br', 'img', 'hr', 'input', 'wbr', 'source', 'area', 'meta', 'link'}

    def __init__(self, html):
        super().__init__(convert_charrefs=False)
        self.html = html
        self.lines = [0]
        for match in re.finditer('\n', html):
            self.lines.append(match.end())
        self.stack = []
        self.candidates = []
        self.feed(html)

    def source_offset(self):
        line, column = self.getpos()
        return self.lines[line - 1] + column

    def handle_starttag(self, tag, attrs):
        if tag not in self.voids:
            self.stack.append((tag, self.source_offset(), self.source_offset() + len(self.get_starttag_text())))

    def handle_startendtag(self, tag, attrs):
        pass

    def handle_endtag(self, tag):
        for index in range(len(self.stack) - 1, -1, -1):
            if self.stack[index][0] == tag:
                _, start, content_start = self.stack[index]
                if tag in self.blocks:
                    end = self.source_offset()
                    suffix = self.html[end:]
                    if re.fullmatch(r'(?:\s|</[a-zA-Z0-9]+\s*>)*', suffix):
                        self.candidates.append((start, content_start, end))
                del self.stack[index:]
                break


def card_content_with_button(content, button):
    """Place a trusted template button outside inline formatting in the final block.

    Native editors use <p><br></p> for a blank final paragraph. Replace its
    placeholder break, leaving that paragraph as the button's intentional row.
    """
    html = str(content or '')
    if not str(button).strip():
        return Markup(html)
    parsed = _FinalBlock(html)
    if parsed.candidates:
        _, start, end = max(parsed.candidates)
        tail = html[start:end]
        placeholder = re.fullmatch(
            r'(?:\s|&nbsp;|<br\s*/?>|</?(?:b|strong|i|em|u|s|span|font)(?:\s[^>]*)?>)*',
            tail, re.IGNORECASE,
        )
        if placeholder:
            tail = re.sub(r'<br\s*/?>', '', tail, flags=re.IGNORECASE)
            html = html[:start] + tail + str(button) + html[end:]
        else:
            # The last of two breaks is the editor's empty-line placeholder.
            tail = re.sub(r'(<br\s*/?>\s*)<br\s*/?>\s*$', r'\1', tail, flags=re.IGNORECASE)
            html = html[:start] + tail + str(button) + html[end:]
    else:
        html += str(button)
    return Markup(html)


def grouped_layout(layout):
    """Render group wrappers using the original page columns and row boundaries.

    Header/footer tracks are shared by the whole page, so another card never
    slides into a grouped card's discrete position. Subgrids inherit those tracks.
    """
    positions = {}
    for r, row in enumerate(layout):
        for c, card in enumerate(row['slots']):
            if card:
                size = card.get('size', 'normal')
                width, height = ((4, 1) if size == 'wide' else (2, 2) if size == 'square'
                                 else tuple(map(int, size.split('x'))) if 'x' in size else (1, 1))
                positions[card['id']] = {'card': card, 'row': r, 'column': c, 'width': width, 'height': height}
    groups = [group for row in layout for group in row.get('groups', [])]
    headers, footers = set(), set()
    boxes = []
    for group in groups:
        members = [positions[key] for key in group['cardIds']]
        top = min(item['row'] for item in members)
        left = min(item['column'] for item in members)
        bottom = max(item['row'] + item['height'] for item in members)
        right = max(item['column'] + item['width'] for item in members)
        if group.get('bounds'):
            bounds = group['bounds']
            top, left = bounds['row'], bounds['column']
            bottom, right = top + bounds['height'], left + bounds['width']
        if group['headerEnabled']:
            headers.add(top)
        if group['footerEnabled']:
            footers.add(bottom)
        boxes.append((group, members, top, left, bottom, right))
    tracks, header_tracks, footer_tracks = {}, {}, {}
    track_sizes = []
    track = 1
    for r in range(len(layout) + 1):
        if r in footers:
            track_sizes.append('fit-content(0px)')
            footer_tracks[r] = track
            track += 1
        if r in headers:
            track_sizes.append('fit-content(0px)')
            header_tracks[r] = track
            track += 1
        if r < len(layout):
            track_sizes.append('minmax(4rem,auto)')
            tracks[r] = track
            track += 1
    def placed(item, top=1, left=0):
        bottom_row = item['row'] + item['height'] - 1
        return {**item, 'row': tracks[item['row']] - top + 1,
                'column': item['column'] - left + 1,
                'height': tracks[bottom_row] - tracks[item['row']] + 1}
    grouped = {key for group in groups for key in group['cardIds']}
    items = [{'type': 'card', 'sort': (item['row'], item['column']), **placed(item)}
             for key, item in positions.items() if key not in grouped]
    for group, members, top, left, bottom, right in boxes:
        start = header_tracks[top] if group['headerEnabled'] else tracks[top]
        end = footer_tracks[bottom] if group['footerEnabled'] else tracks[bottom - 1]
        items.append({'type': 'group', 'sort': (top, left), 'group': group,
                      'row': start, 'column': left + 1, 'height': end - start + 1, 'width': right - left,
                      'cards': [placed(item, start, left) for item in sorted(members, key=lambda item: (item['row'], item['column']))]})
    return {'rows': track - 1, 'tracks': ' '.join(track_sizes), 'items': sorted(items, key=lambda item: item['sort'])}
