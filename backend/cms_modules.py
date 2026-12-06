"""The CMS contract: rows of four fixed slots, containing plain cards.

Legacy layouts are converted on read, without overwriting stored drafts or live
content. Saving adopts this contract; draft and published versions stay separate.
"""
from copy import deepcopy
from html import escape

from backend.security import (sanitize_rich_text, bleach, RICH_TEXT_TAGS,
                              RICH_TEXT_ATTRIBUTES, RICH_TEXT_CSS_SANITIZER)


def sanitize_content(value):
    if bleach is None:
        return sanitize_rich_text(value) or ""
    return bleach.clean(value, tags=RICH_TEXT_TAGS | {"img"},
                        attributes={**RICH_TEXT_ATTRIBUTES, "img": ["src", "alt", "title"]},
                        protocols={"http", "https", "mailto", "tel"},
                        css_sanitizer=RICH_TEXT_CSS_SANITIZER, strip=True, strip_comments=True)

CARD_TEXT = ("title", "eyebrow", "content", "image", "imageAlt", "imageCaption", "actionLabel")
CARD_OPTIONS = {"actionEnabled":"actionLabel"}
CARD_SIZES = {
    ("normal" if (width, height) == (1, 1) else
     "wide" if (width, height) == (4, 1) else
     "square" if (width, height) == (2, 2) else f"{width}x{height}"): (height, width)
    for height in range(1, 5) for width in range(1, 5)
}
LEGACY_TYPES = {"rich-text", "image-text", "hero", "cta", "cards", "carousel", "accordion"}


def _normalize_legacy_grids(layout, validate_action=lambda value: deepcopy(value)):
    if layout is None:
        return None
    if not isinstance(layout, list):
        raise ValueError("A page layout must be a list of grids.")
    result = []
    ids = set()

    def identity(value, fallback):
        key = str(value or fallback)
        while key in ids:
            key += "-copy"
        ids.add(key)
        return key

    def columns(value, default):
        if isinstance(value, bool) or str(value) not in {"1", "2", "3", "4"}:
            if value is None:
                return default
            raise ValueError("Grid columns must be between 1 and 4.")
        return int(value)

    def card(source, fallback):
        if not isinstance(source, dict):
            raise ValueError("Every grid card must be an object.")
        output = {key: str(source.get(key) or "") for key in CARD_TEXT}
        output["id"] = identity(source.get("id"), fallback)
        output["content"] = sanitize_content(output["content"])
        image = output["image"].strip()
        if image and not (image.startswith("/") and not image.startswith("//") or image.startswith(("https://", "http://"))):
            raise ValueError("Images must use a site path or an http(s) URL.")
        output["image"] = image
        size = source.get('size', 'normal')
        if not isinstance(size, str) or size not in CARD_SIZES:
            raise ValueError('Choose a card size between 1 and 4 columns wide and 1 and 4 rows high.')
        surface = source.get('surfaceEnabled', True)
        if not isinstance(surface, bool):
            raise ValueError('Card background and border must be enabled or disabled together.')
        output['size'] = size
        output['surfaceEnabled'] = surface
        for option, field in CARD_OPTIONS.items():
            if option in source and not isinstance(source[option], bool):
                raise ValueError('Card option switches must be true or false.')
            output[option] = source.get(option, bool(output[field].strip()))
        for key in ("action",):
            if output[f'{key}Enabled']:
                output[key] = validate_action(source.get(key))
            else:
                inactive = source.get(key)
                if inactive is not None and not isinstance(inactive, dict):
                    raise ValueError('Card button destinations must be objects.')
                output[key] = deepcopy(inactive)
        return output

    for index, source in enumerate(layout):
        if not isinstance(source, dict):
            raise ValueError("Every page grid must be an object.")
        kind = source.get("type", "rich-text")
        if kind not in LEGACY_TYPES | {"grid"}:
            raise ValueError(f"Unsupported page section: {kind}.")
        grid_id = identity(source.get("id"), f"grid-{index + 1}")
        grouped = kind in {"grid", "cards", "carousel", "accordion"}
        raw_cards = source.get("cards") or [] if grouped else [source]
        if not isinstance(raw_cards, list):
            raise ValueError("Grid cards must be a list.")
        grid_cards = []
        for item_index, item in enumerate(raw_cards):
            item = deepcopy(item)
            if not grouped:
                # The legacy title was an editor label; headings live in rich text.
                item["title"] = ""
                item["id"] = f"{grid_id}-card"
                if kind == "cta" and "action" not in item:
                    item["action"] = {"type": "modal", "target": "quoteRequestModal"}
                    item.setdefault("actionLabel", "Make an enquiry")
            grid_cards.append(card(item, f"{grid_id}-card-{item_index + 1}"))
        result.append({
            "id": grid_id, "type": "grid",
            "width": source.get("width") if source.get("width") in {"half", "third", "two-thirds"} else "full",
            "title": str(source.get("title") or "") if grouped else "",
            "eyebrow": str(source.get("eyebrow") or ""),
            "content": sanitize_content(str(source.get("content") or "")) if grouped else "",
            "columns": columns(source.get("columns"), 3) if grouped else 1,
            "tabletColumns": columns(source.get("tabletColumns"), 2) if grouped else 1,
            "cards": grid_cards,
            # Keep existing section actions, rather than silently dropping CTAs.
            "actionLabel": str(source.get("actionLabel") or "") if grouped else "",
            "action": validate_action(source.get("action")) if grouped else None,
        })
    return result


def normalize_layout(layout, validate_action=lambda value: deepcopy(value)):
    """Read old layouts non-destructively; save only flat four-slot rows.

    A slot is either null or one card. Empty positions never collapse. Legacy
    group headings and buttons become ordinary cards, so no text or action is lost.
    """
    if layout is None:
        return None
    if not isinstance(layout, list):
        raise ValueError('A page layout must be a list of rows.')
    result, used = [], set()
    raw_groups = []

    def unique(value, fallback):
        value = str(value or fallback)
        while value in used:
            value += '-copy'
        used.add(value)
        return value

    def row(slots, key):
        row_id = unique(key, f'row-{len(result) + 1}')
        checked = []
        for index, item in enumerate(slots):
            if item is None:
                checked.append(None)
                continue
            if not isinstance(item, dict) or item.get('type') not in (None, 'card') or 'cards' in item or 'slots' in item:
                raise ValueError('Each slot must contain one plain card, without nested cards.')
            cleaned = _normalize_legacy_grids([{'type':'grid', 'id':f'{row_id}-validation', 'cards':[item]}], validate_action)[0]['cards'][0]
            # Older cards used separate headings; keep their visible copy in
            # the rich text once, then use content as the only text source.
            prefix = ''
            if cleaned.get('eyebrow'):
                prefix += f"<p>{escape(cleaned['eyebrow'])}</p>"
            if cleaned.get('title'):
                prefix += f"<h3>{escape(cleaned['title'])}</h3>"
            cleaned['content'] = sanitize_content(prefix + cleaned['content'])
            cleaned.pop('eyebrow', None)
            cleaned.pop('title', None)
            cleaned['id'] = unique(cleaned['id'], f'{row_id}-card-{index + 1}')
            checked.append(cleaned)
        result.append({'id':row_id, 'type':'row', 'slots':checked})

    for index, source in enumerate(layout):
        if not isinstance(source, dict):
            raise ValueError('Every page row must be an object.')
        if source.get('type') == 'row':
            groups = source.get('groups', [])
            if not isinstance(groups, list):
                raise ValueError('Card groups must be a list.')
            raw_groups.extend(groups)
            slots = source.get('slots')
            if not isinstance(slots, list) or len(slots) != 4:
                raise ValueError('Every row must have exactly four slots.')
            if 'cards' in source:
                raise ValueError('Rows contain slots, not nested card grids.')
            row(slots, source.get('id') or f'row-{index + 1}')
            continue
        grid = _normalize_legacy_grids([source], validate_action)[0]
        cards = grid['cards']
        if grid['title'] or grid['content']:
            row([{'id':f"{grid['id']}-introduction", 'title':grid['title'], 'eyebrow':grid['eyebrow'], 'content':grid['content']}, None, None, None], f"{grid['id']}-introduction-row")
        elif grid['eyebrow'] and cards:
            cards[0]['eyebrow'] = cards[0].get('eyebrow') or grid['eyebrow']
        columns = grid['columns']
        for offset in range(0, len(cards), columns):
            batch = cards[offset:offset + columns]
            row(batch + [None] * (4 - len(batch)), f"{grid['id']}-row-{offset // columns + 1}")
        if grid['actionLabel']:
            row([{key:value for key, value in grid.items() if key in CARD_TEXT or key == 'action'} | {'id':f"{grid['id']}-buttons", 'title':'', 'content':'', 'eyebrow':''}, None, None, None], f"{grid['id']}-buttons-row")
    occupied = {}
    for row_index, page_row in enumerate(result):
        for column, card in enumerate(page_row['slots']):
            if card is None:
                continue
            height, width = CARD_SIZES[card['size']]
            if column + width > 4:
                raise ValueError('This card size extends beyond the four page columns.')
            while len(result) < row_index + height:
                row([None] * 4, f"{card['id']}-continuation-{len(result) + 1}")
            for covered_row in range(row_index, row_index + height):
                for covered_column in range(column, column + width):
                    position = (covered_row, covered_column)
                    if position in occupied:
                        raise ValueError('Card footprints overlap. Move the card to clear slots first.')
                    occupied[position] = card['id']
    groups, group_ids, grouped_cards, rectangles = [], set(), set(), []
    positions = {card['id']: (r, c, card) for r, page_row in enumerate(result)
                 for c, card in enumerate(page_row['slots']) if card}
    for source in raw_groups:
        if not isinstance(source, dict) or any(key in source for key in ('groups', 'cards', 'slots')):
            raise ValueError('Groups wrap existing cards; nested cards and groups are not supported.')
        group_id = source.get('id')
        members = source.get('cardIds')
        if not isinstance(group_id, str) or not group_id or group_id in group_ids:
            raise ValueError('Every card group must have a unique identity.')
        if not isinstance(members, list) or not members or any(not isinstance(key, str) for key in members):
            raise ValueError('A card group must contain existing cards and cannot be empty.')
        if len(set(members)) != len(members) or any(key not in positions or key in grouped_cards for key in members):
            raise ValueError('Each existing card can belong to only one group.')
        group_ids.add(group_id)
        grouped_cards.update(members)
        top = min(positions[key][0] for key in members)
        left = min(positions[key][1] for key in members)
        bottom = max(positions[key][0] + CARD_SIZES[positions[key][2]['size']][0] for key in members)
        right = max(positions[key][1] + CARD_SIZES[positions[key][2]['size']][1] for key in members)
        bounds = source.get('bounds', {'row': top, 'column': left, 'width': right-left, 'height': bottom-top})
        if not isinstance(bounds, dict) or any(type(bounds.get(key)) is not int for key in ('row', 'column', 'width', 'height')):
            raise ValueError('Group boundaries must use integer row, column, width, and height values.')
        r, c, w, h = (bounds[key] for key in ('row', 'column', 'width', 'height'))
        if r < 0 or c < 0 or w < 1 or h < 1 or c + w > 4 or r + h > len(result):
            raise ValueError('Group boundaries must fit within the page rows and four columns.')
        if r > top or c > left or r + h < bottom or c + w < right:
            raise ValueError('The group edge cannot cut into a card.')
        top, left, bottom, right = r, c, r+h, c+w
        for r in range(top, bottom):
            for c in range(left, right):
                if occupied.get((r, c)) and occupied[(r, c)] not in members:
                    raise ValueError('A card group cannot enclose unselected cards.')
        if any(top < b and bottom > t and left < r and right > l for t, l, b, r in rectangles):
            raise ValueError('Card group boundaries cannot overlap or contain other groups.')
        # A rectangular outline may contain holes, but its cards stay connected.
        selected_cells = {position for position, key in occupied.items() if key in members}
        pending = [next(iter(selected_cells))]
        reached = set(pending)
        while pending:
            r, c = pending.pop()
            for neighbour in ((r - 1, c), (r + 1, c), (r, c - 1), (r, c + 1)):
                if neighbour in selected_cells and neighbour not in reached:
                    reached.add(neighbour)
                    pending.append(neighbour)
        if reached != selected_cells:
            raise ValueError('Grouped cards must stay next to one another, sharing edges.')
        rectangles.append((top, left, bottom, right))
        group = {'id': group_id, 'cardIds': list(members),
                 'bounds': {'row': top, 'column': left, 'width': right-left, 'height': bottom-top}}
        for key, default in [('surfaceEnabled', True), ('headerEnabled', False), ('footerEnabled', False)]:
            flag = source.get(key, default)
            if not isinstance(flag, bool):
                raise ValueError('Card group options must be true or false.')
            group[key] = flag
        group['header'] = sanitize_content(str(source.get('header') or ''))
        group['footer'] = sanitize_content(str(source.get('footer') or ''))
        groups.append(group)
    if groups:
        result[0]['groups'] = groups
    return result
