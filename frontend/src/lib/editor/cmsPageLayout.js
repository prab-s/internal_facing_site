// Each row has four persistent positions. Cards are never packed or nested.
export const makeLayoutId = () =>
  globalThis.crypto?.randomUUID?.() ||
  `${Date.now()}-${Math.random().toString(36).slice(2)}`;
export const emptyRow = () => ({
  id: makeLayoutId(),
  type: 'row',
  slots: [null, null, null, null],
});
export const makeCard = () => ({
  id: makeLayoutId(),
  content: '',
  image: '',
  imageAlt: '',
  actionEnabled: false,
  surfaceEnabled: true,
  size: 'normal',
});
export function locateCard(rows, id) {
  for (let row = 0; row < rows.length; row++) {
    const column = rows[row].slots.findIndex((card) => card?.id === id);
    if (column !== -1) return { row, column, card: rows[row].slots[column] };
  }
  return null;
}
// Preserve stored preset keys while exposing every width/height combination.
export const CARD_SIZES = Object.fromEntries(
  Array.from({ length: 4 }, (_, heightIndex) =>
    Array.from({ length: 4 }, (_, widthIndex) => {
      const width = widthIndex + 1,
        height = heightIndex + 1;
      const key =
        width === 1 && height === 1
          ? 'normal'
          : width === 4 && height === 1
            ? 'wide'
            : width === 2 && height === 2
              ? 'square'
              : `${width}x${height}`;
      return [
        key,
        {
          width,
          height,
          label: `${width} column${width === 1 ? '' : 's'} wide × ${height} row${height === 1 ? '' : 's'} high`,
        },
      ];
    }),
  ).flat(),
);
export const cardFootprint = (card) =>
  CARD_SIZES[card?.size || 'normal'] || CARD_SIZES.normal;
const copyRows = (rows) =>
  withLayoutGroups(
    rows.map((row) => ({ ...row, slots: [...row.slots] })),
    layoutGroups(rows).map((group) => ({
      ...group,
      bounds: { ...groupBounds(rows, group) },
    })),
  );
function insertRowsAt(rows, index, count) {
  const groups = layoutGroups(rows).map((group) => {
    const bounds = groupBounds(rows, group);
    return {
      ...group,
      bounds: {
        ...bounds,
        row: bounds.row >= index ? bounds.row + count : bounds.row,
      },
    };
  });
  return withLayoutGroups(
    [
      ...rows.slice(0, index),
      ...Array.from({ length: count }, emptyRow),
      ...rows.slice(index),
    ],
    groups,
  );
}
const ensureRows = (rows, count) => {
  while (rows.length < count) rows.push(emptyRow());
  return rows;
};
export function layoutOccupancy(rows, ignoredIds = []) {
  const cells = rows.map(() => [null, null, null, null]);
  for (let r = 0; r < rows.length; r++)
    for (let c = 0; c < 4; c++) {
      const card = rows[r].slots[c];
      if (!card || ignoredIds.includes(card.id)) continue;
      const { width, height } = cardFootprint(card);
      for (let rr = r; rr < r + height; rr++)
        for (let cc = c; cc < c + width; cc++) {
          if (rr < cells.length && cc < 4)
            cells[rr][cc] = { card, row: r, column: c };
        }
    }
  return cells;
}
function fits(cells, r, c, card) {
  const { width, height } = cardFootprint(card);
  return (
    r >= 0 &&
    c >= 0 &&
    c + width <= 4 &&
    r + height <= cells.length &&
    cells
      .slice(r, r + height)
      .every((row) => row.slice(c, c + width).every((cell) => !cell))
  );
}
export function safeInsertionIndex(rows, index) {
  let boundary = index,
    changed = true;
  while (changed) {
    changed = false;
    rows.forEach((row, r) =>
      row.slots.forEach((card) => {
        if (card && r < boundary && r + cardFootprint(card).height > boundary) {
          boundary = r + cardFootprint(card).height;
          changed = true;
        }
      }),
    );
  }
  for (const group of layoutGroups(rows)) {
    const box = groupBounds(rows, group);
    if (box && box.row < boundary && box.row + box.height > boundary)
      return safeInsertionIndex(rows, box.row + box.height);
  }
  return Math.min(boundary, rows.length);
}
export function insertLayoutRow(rows, index) {
  const boundary = safeInsertionIndex(rows, index);
  return insertRowsAt(rows, boundary, 1);
}
function rawResizeLayoutCard(rows, updated) {
  const source = locateCard(rows, updated.id);
  if (!source) return rows;
  let next = copyRows(rows);
  next[source.row].slots[source.column] = null;
  const { width, height } = cardFootprint(updated);
  const column = width === 4 ? 0 : Math.min(source.column, 4 - width);
  ensureRows(next, source.row + height);
  if (fits(layoutOccupancy(next), source.row, column, updated)) {
    next[source.row].slots[column] = updated;
    return next;
  }
  next.length = rows.length;
  const boundary = safeInsertionIndex(next, source.row + 1);
  next = insertRowsAt(next, boundary, height);
  next[boundary].slots[column] = updated;
  return next;
}
export function updateLayoutCard(rows, card) {
  const old = locateCard(rows, card.id);
  if (old && (old.card.size || 'normal') !== (card.size || 'normal'))
    return resizeLayoutCard(rows, card);
  return rows.map((row) => ({
    ...row,
    slots: row.slots.map((item) => (item?.id === card.id ? card : item)),
  }));
}
function rawPutCard(rows, rowIndex, column, card) {
  if (
    !Number.isInteger(column) ||
    !fits(layoutOccupancy(rows), rowIndex, column, card)
  )
    return rows;
  const next = copyRows(rows);
  next[rowIndex].slots[column] = card;
  return next;
}
function rawMoveLayoutCard(rows, cardId, rowIndex, column) {
  const source = locateCard(rows, cardId);
  if (
    !source ||
    !rows[rowIndex] ||
    !Number.isInteger(column) ||
    column < 0 ||
    column > 3
  )
    return rows;
  const occupied = layoutOccupancy(rows)[rowIndex][column];
  if (occupied?.card.id === cardId) return rows;
  const target = occupied || { row: rowIndex, column, card: null };
  const next = copyRows(rows);
  next[source.row].slots[source.column] = null;
  if (target.card) next[target.row].slots[target.column] = null;
  const sourceColumn = Math.min(
    target.column,
    4 - cardFootprint(source.card).width,
  );
  ensureRows(next, target.row + cardFootprint(source.card).height);
  if (!fits(layoutOccupancy(next), target.row, sourceColumn, source.card))
    return rows;
  next[target.row].slots[sourceColumn] = source.card;
  if (target.card) {
    const targetColumn = Math.min(
      source.column,
      4 - cardFootprint(target.card).width,
    );
    ensureRows(next, source.row + cardFootprint(target.card).height);
    if (!fits(layoutOccupancy(next), source.row, targetColumn, target.card))
      return rows;
    next[source.row].slots[targetColumn] = target.card;
  }
  return next;
}
function rawRemoveLayoutCard(rows, cardId) {
  return rows.map((row) => ({
    ...row,
    slots: row.slots.map((card) => (card?.id === cardId ? null : card)),
  }));
}
function rawCopyLayout(rows) {
  return structuredClone(rows).map((row) => ({
    ...row,
    id: makeLayoutId(),
    slots: row.slots.map((card) =>
      card ? { ...card, id: makeLayoutId() } : null,
    ),
  }));
}
export function cardTitle(card) {
  // Use the opening content, whether it starts with a paragraph or a heading.
  const html = String(card.content || '');
  let text;
  if (typeof document !== 'undefined') {
    const template = document.createElement('template');
    template.innerHTML = html.replace(
      /<br\s*\/?>|<\/(?:p|div|h[1-6]|li|blockquote)>/gi,
      ' ',
    );
    template.content
      .querySelectorAll('script,style')
      .forEach((node) => node.remove());
    text = template.content.textContent || '';
  } else {
    text = html
      .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'");
  }
  text = text.replace(/\s+/g, ' ').trim();
  return text
    ? text.length > 80
      ? text.slice(0, 77).trimEnd() + '…'
      : text
    : 'Empty card';
}

// Group records live on the first row, independently of their member cards.
// Coordinates and footprints continue to use the single page-wide grid.
export const layoutGroups = (rows) => rows.flatMap((row) => row.groups || []);
export function withLayoutGroups(rows, groups) {
  return rows.map((row, index) => {
    const { groups: ignored, ...rest } = row;
    return index === 0 && groups.length ? { ...rest, groups } : rest;
  });
}
export function groupBounds(rows, group) {
  if (group.bounds) return group.bounds;
  const members = group.cardIds
    .map((id) => locateCard(rows, id))
    .filter(Boolean);
  if (!members.length) return null;
  const row = Math.min(...members.map((item) => item.row));
  const column = Math.min(...members.map((item) => item.column));
  return {
    row,
    column,
    width:
      Math.max(
        ...members.map((item) => item.column + cardFootprint(item.card).width),
      ) - column,
    height:
      Math.max(
        ...members.map((item) => item.row + cardFootprint(item.card).height),
      ) - row,
  };
}
const inside = (box, r, c) =>
  r >= box.row &&
  r < box.row + box.height &&
  c >= box.column &&
  c < box.column + box.width;
export function groupAt(rows, row, column) {
  return layoutGroups(rows).find((group) =>
    inside(groupBounds(rows, group), row, column),
  );
}
export function validateLayoutGroups(rows, groups = layoutGroups(rows)) {
  const owners = new Set(),
    ids = new Set(),
    rectangles = [];
  const cells = layoutOccupancy(rows);
  for (const group of groups) {
    if (!group.id || ids.has(group.id))
      throw Error('Each card group needs a unique identity.');
    ids.add(group.id);
    if (!Array.isArray(group.cardIds) || !group.cardIds.length)
      throw Error(
        'A group must contain at least one card. Ungroup it before removing the last card.',
      );
    for (const id of group.cardIds) {
      if (!locateCard(rows, id) || owners.has(id))
        throw Error(
          'Cards can belong to only one group. Groups cannot contain other groups.',
        );
      owners.add(id);
    }
    const box = groupBounds(rows, group),
      members = new Set(group.cardIds);
    if (
      !box ||
      !['row', 'column', 'width', 'height'].every((key) =>
        Number.isInteger(box[key]),
      ) ||
      box.row < 0 ||
      box.column < 0 ||
      box.width < 1 ||
      box.height < 1 ||
      box.column + box.width > 4 ||
      box.row + box.height > rows.length
    )
      throw Error(
        'A group boundary must fit within the page rows and four columns.',
      );
    for (const id of group.cardIds) {
      const item = locateCard(rows, id),
        size = cardFootprint(item.card);
      if (
        item.row < box.row ||
        item.column < box.column ||
        item.row + size.height > box.row + box.height ||
        item.column + size.width > box.column + box.width
      )
        throw Error('The group edge cannot cut into a card.');
    }
    for (let r = box.row; r < box.row + box.height; r++)
      for (let c = box.column; c < box.column + box.width; c++) {
        if (cells[r][c] && !members.has(cells[r][c].card.id))
          throw Error('A group cannot enclose cards outside the group.');
      }
    if (
      rectangles.some(
        (other) =>
          box.row < other.row + other.height &&
          box.row + box.height > other.row &&
          box.column < other.column + other.width &&
          box.column + box.width > other.column,
      )
    )
      throw Error('Card groups cannot overlap or contain other groups.');
    if (!groupMembersAdjacent(rows, group.cardIds))
      throw Error(
        'Grouped cards must stay next to one another, sharing edges.',
      );
    rectangles.push(box);
  }
  return rows;
}
export function createLayoutGroup(rows, cardIds) {
  const unique = [...new Set(cardIds)];
  if (unique.length < 2)
    throw Error('Select at least two neighbouring cards to group.');
  if (
    layoutGroups(rows).some((group) =>
      group.cardIds.some((id) => unique.includes(id)),
    )
  )
    throw Error('Ungroup these cards before creating a different group.');
  const group = {
    id: makeLayoutId(),
    cardIds: unique,
    surfaceEnabled: true,
    headerEnabled: false,
    header: '',
    footerEnabled: false,
    footer: '',
  };
  group.bounds = groupBounds(rows, group);
  const next = withLayoutGroups(rows, [...layoutGroups(rows), group]);
  validateLayoutGroups(next);
  return next;
}
export function updateLayoutGroup(rows, group) {
  const next = withLayoutGroups(
    rows,
    layoutGroups(rows).map((item) => (item.id === group.id ? group : item)),
  );
  return validateLayoutGroups(next);
}
export const ungroupLayoutCards = (rows, id) =>
  withLayoutGroups(
    rows,
    layoutGroups(rows).filter((group) => group.id !== id),
  );
export function resizeLayoutCard(rows, card) {
  return validateLayoutGroups(rawResizeLayoutCard(rows, card));
}
export function putCard(rows, r, c, card) {
  const next = rawPutCard(rows, r, c, card);
  if (next === rows) return rows;
  const group = groupAt(rows, r, c);
  return validateLayoutGroups(
    group
      ? updateLayoutGroup(next, {
          ...group,
          cardIds: [...group.cardIds, card.id],
        })
      : next,
  );
}
export function moveLayoutCard(rows, id, r, c) {
  const source = locateCard(rows, id);
  if (!source) return rows;
  const from = groupAt(rows, source.row, source.column),
    to = groupAt(rows, r, c);
  if (from?.id !== to?.id)
    throw Error(
      'Move grouped cards within their orange boundary, or drag the group to move it together.',
    );
  const next = validateLayoutGroups(rawMoveLayoutCard(rows, id, r, c));
  if (from) {
    const before = groupBounds(rows, from),
      after = groupBounds(next, from);
    if (
      after.row < before.row ||
      after.column < before.column ||
      after.row + after.height > before.row + before.height ||
      after.column + after.width > before.column + before.width
    )
      throw Error('Keep the whole card inside its group, or ungroup it first.');
  }
  return next;
}
export function moveLayoutGroup(rows, id, row, column) {
  const group = layoutGroups(rows).find((item) => item.id === id);
  if (
    !group ||
    !Number.isInteger(row) ||
    row < 0 ||
    !Number.isInteger(column) ||
    column < 0
  )
    return rows;
  const box = groupBounds(rows, group);
  if (column + box.width > 4)
    throw Error('The entire group must fit within the four page columns.');
  const dr = row - box.row,
    dc = column - box.column;
  if (!dr && !dc) return rows;
  const next = copyRows(rows),
    members = group.cardIds.map((key) => locateCard(rows, key));
  members.forEach((item) => {
    next[item.row].slots[item.column] = null;
  });
  ensureRows(next, row + box.height);
  const cells = layoutOccupancy(next);
  for (let r = row; r < row + box.height; r++)
    for (let c = column; c < column + box.width; c++)
      if (cells[r][c])
        throw Error('Move the group to a clear rectangular area.');
  members.forEach((item) => {
    next[item.row + dr].slots[item.column + dc] = item.card;
  });
  return validateLayoutGroups(
    withLayoutGroups(
      next,
      layoutGroups(rows).map((item) =>
        item.id === id ? { ...item, bounds: { ...box, row, column } } : item,
      ),
    ),
  );
}
export function duplicateLayoutCard(rows, id) {
  const source = locateCard(rows, id);
  if (!source) return rows;
  const card = { ...structuredClone(source.card), id: makeLayoutId() };
  for (let r = source.row; r < rows.length; r++)
    for (let c = 0; c < 4; c++) {
      if (!fits(layoutOccupancy(rows), r, c, card) || groupAt(rows, r, c))
        continue;
      try {
        return validateLayoutGroups(rawPutCard(rows, r, c, card));
      } catch {
        /* Try another clear footprint. */
      }
    }
  let next = copyRows(rows);
  const boundary = safeInsertionIndex(next, source.row + 1);
  next = insertRowsAt(next, boundary, cardFootprint(card).height);
  next[boundary].slots[Math.min(source.column, 4 - cardFootprint(card).width)] =
    card;
  return validateLayoutGroups(next);
}
export function removeLayoutCard(rows, id) {
  const groups = layoutGroups(rows).map((group) => ({
    ...group,
    cardIds: group.cardIds.filter((key) => key !== id),
  }));
  return validateLayoutGroups(
    withLayoutGroups(rawRemoveLayoutCard(rows, id), groups),
  );
}
export function copyLayout(rows) {
  const next = rawCopyLayout(rows),
    ids = new Map();
  rows.forEach((row, r) =>
    row.slots.forEach((card, c) => {
      if (card) ids.set(card.id, next[r].slots[c].id);
    }),
  );
  return withLayoutGroups(
    next,
    layoutGroups(rows).map((group) => ({
      ...structuredClone(group),
      id: makeLayoutId(),
      cardIds: group.cardIds.map((id) => ids.get(id)),
    })),
  );
}

export function removeLayoutRow(rows, index) {
  if (layoutOccupancy(rows)[index]?.some(Boolean)) return rows;
  if (
    layoutGroups(rows).some((group) => {
      const box = groupBounds(rows, group);
      return index >= box.row && index < box.row + box.height;
    })
  )
    return rows;
  return withLayoutGroups(
    rows.filter((_, i) => i !== index),
    layoutGroups(rows).map((group) => {
      const bounds = groupBounds(rows, group);
      return {
        ...group,
        bounds: {
          ...bounds,
          row: bounds.row > index ? bounds.row - 1 : bounds.row,
        },
      };
    }),
  );
}

function groupMembersAdjacent(rows, unique) {
  // Adjacency means sharing an edge, including the edges of spanning cards.
  const cells = layoutOccupancy(rows),
    reached = new Set([unique[0]]);
  let changed = true;
  while (changed) {
    changed = false;
    for (let r = 0; r < cells.length; r++)
      for (let c = 0; c < 4; c++) {
        if (!reached.has(cells[r][c]?.card.id)) continue;
        for (const [rr, cc] of [
          [r - 1, c],
          [r + 1, c],
          [r, c - 1],
          [r, c + 1],
        ]) {
          const id = cells[rr]?.[cc]?.card.id;
          if (unique.includes(id) && !reached.has(id)) {
            reached.add(id);
            changed = true;
          }
        }
      }
  }
  return reached.size === unique.length;
}

function resizedGroupBounds(bounds, direction, grow) {
  const next = { ...bounds },
    delta = grow ? 1 : -1;
  if (direction === 'left') {
    next.column -= delta;
    next.width += delta;
  }
  if (direction === 'right') next.width += delta;
  if (direction === 'up') {
    next.row -= delta;
    next.height += delta;
  }
  if (direction === 'down') next.height += delta;
  return next;
}

// Control availability uses current footprints directly. It does not simulate
// a whole-layout edit (or retain a copy of the cards from an earlier selection).
export function groupResizeError(rows, id, direction, grow = true) {
  const group = layoutGroups(rows).find((item) => item.id === id);
  if (!group) return 'Select an existing card group.';
  if (!['left', 'right', 'up', 'down'].includes(direction))
    return 'Choose a group edge.';
  const box = resizedGroupBounds(groupBounds(rows, group), direction, grow);
  if (
    box.row < 0 ||
    box.column < 0 ||
    box.width < 1 ||
    box.height < 1 ||
    box.column + box.width > 4
  )
    return 'The group must stay inside the four page columns and cannot shrink to zero slots.';
  const members = new Set(group.cardIds);
  for (const key of members) {
    const item = locateCard(rows, key);
    if (!item) return 'A grouped card is no longer available.';
    const size = cardFootprint(item.card);
    if (
      item.row < box.row ||
      item.column < box.column ||
      item.row + size.height > box.row + box.height ||
      item.column + size.width > box.column + box.width
    )
      return 'The group edge cannot cut into a card.';
  }
  for (let r = 0; r < rows.length; r++)
    for (let c = 0; c < 4; c++) {
      const card = rows[r].slots[c];
      if (!card || members.has(card.id)) continue;
      const size = cardFootprint(card);
      if (
        r < box.row + box.height &&
        r + size.height > box.row &&
        c < box.column + box.width &&
        c + size.width > box.column
      )
        return 'A group cannot enclose cards outside the group.';
    }
  for (const other of layoutGroups(rows)) {
    if (other.id === id) continue;
    const occupied = groupBounds(rows, other);
    if (
      box.row < occupied.row + occupied.height &&
      box.row + box.height > occupied.row &&
      box.column < occupied.column + occupied.width &&
      box.column + box.width > occupied.column
    )
      return 'Card groups cannot overlap or contain other groups.';
  }
  return '';
}
export function groupResizeControls(rows, id) {
  return [true, false].flatMap((grow) =>
    ['up', 'right', 'down', 'left'].map((direction) => ({
      grow,
      direction,
      error: groupResizeError(rows, id, direction, grow),
    })),
  );
}
export function resizeLayoutGroup(rows, id, direction, grow = true) {
  const error = groupResizeError(rows, id, direction, grow);
  if (error) throw Error(error);
  const group = layoutGroups(rows).find((item) => item.id === id);
  const bounds = resizedGroupBounds(groupBounds(rows, group), direction, grow);
  const next = copyRows(rows);
  ensureRows(next, bounds.row + bounds.height);
  return updateLayoutGroup(next, { ...group, bounds });
}
