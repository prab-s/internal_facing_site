// One catalogue for every internal rich-text editor. Inline metrics also travel
// with saved content into public pages, previews and document templates.
const sans = 'Arial, Helvetica, sans-serif';
export const TEXT_STYLES = [
  {
    id: 'h1',
    tag: 'h1',
    label: 'Page title',
    group: 'Headings',
    description: 'Main title of a page',
    size: '2.25rem',
    leading: '1.15',
    weight: '700',
    tracking: '-0.02em',
  },
  {
    id: 'h2',
    tag: 'h2',
    label: 'Section heading',
    group: 'Headings',
    description: 'Introduces a major section',
    size: '1.75rem',
    leading: '1.2',
    weight: '700',
    tracking: '-0.015em',
  },
  {
    id: 'h3',
    tag: 'h3',
    label: 'Subheading',
    group: 'Headings',
    description: 'Introduces a subsection or card',
    size: '1.375rem',
    leading: '1.25',
    weight: '700',
    tracking: '-0.01em',
  },
  {
    id: 'h4',
    tag: 'h4',
    label: 'Small heading',
    group: 'Headings',
    description: 'Labels a smaller content section',
    size: '1.125rem',
    leading: '1.3',
    weight: '700',
    tracking: '0',
  },
  {
    id: 'lead',
    tag: 'p',
    label: 'Lead paragraph',
    group: 'Text',
    description: 'Larger introductory text',
    size: '1.125rem',
    leading: '1.55',
    weight: '400',
    tracking: '0',
  },
  {
    id: 'p',
    tag: 'p',
    label: 'Body text',
    group: 'Text',
    description: 'Standard reading text',
    size: '1rem',
    leading: '1.6',
    weight: '400',
    tracking: '0',
  },
  {
    id: 'small',
    tag: 'p',
    label: 'Small print',
    group: 'Text',
    description: 'Supporting notes and captions',
    size: '0.875rem',
    leading: '1.5',
    weight: '400',
    tracking: '0',
  },
].map(({ size, leading, weight, tracking, ...style }) => ({
  ...style,
  css: {
    fontFamily: sans,
    fontSize: size,
    lineHeight: leading,
    fontWeight: weight,
    letterSpacing: tracking,
  },
}));
export const TEXT_STYLE_GROUPS = ['Headings', 'Text'];
export const TEXT_SIZES = [
  ...new Set([
    '0.75rem',
    '1.25rem',
    ...TEXT_STYLES.map((style) => style.css.fontSize),
  ]),
]
  .sort((a, b) => parseFloat(a) - parseFloat(b))
  .map((value) => ({ value, label: `${parseFloat(value) * 16} px` }));
export const LINE_SPACINGS = [
  ...new Set(['1', '2', ...TEXT_STYLES.map((style) => style.css.lineHeight)]),
]
  .sort((a, b) => Number(a) - Number(b))
  .map((value) => ({ value, label: `${value}×` }));

export function textStyleForBlock(block) {
  const marker = block?.getAttribute('data-text-style');
  const tag = block?.tagName?.toLowerCase();
  if (TEXT_STYLES.some((style) => style.id === marker && style.tag === tag))
    return marker;
  return TEXT_STYLES.some((style) => style.id === tag) ? tag : 'p';
}
function selectedBlocks(editor, selection) {
  const range = selection.getRangeAt(0),
    result = new Set();
  const add = (node) => {
    const element =
      node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
    const block = element?.closest('p,h1,h2,h3,h4,div,li');
    if (block && block !== editor && editor.contains(block)) result.add(block);
  };
  if (range.collapsed) add(selection.anchorNode);
  else {
    const walker = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      if (!range.intersectsNode(node)) continue;
      if (node === range.startContainer && range.startOffset === node.length)
        continue;
      if (node === range.endContainer && range.endOffset === 0) continue;
      add(node);
    }
    if (!result.size) add(selection.anchorNode);
  }
  return [...result];
}
export function applyTextStyle(editor, id) {
  const preset = TEXT_STYLES.find((style) => style.id === id);
  const selection = window.getSelection();
  if (
    !preset ||
    !selection?.rangeCount ||
    !editor?.contains(selection.anchorNode) ||
    !editor.contains(selection.focusNode)
  )
    return false;
  let blocks = selectedBlocks(editor, selection);
  if (blocks.some((block) => block.closest('li'))) {
    // Native formatBlock can wrap/split entire lists. Format each item's text
    // block directly while retaining its list, nesting and selection.
    const original = selection.getRangeAt(0);
    const start = [original.startContainer, original.startOffset];
    const end = [original.endContainer, original.endOffset];
    const collapsed = original.collapsed;
    blocks = blocks.map((block) => {
      if (block.tagName === 'LI') {
        const inline = [...block.childNodes].filter(
          (node) =>
            node.nodeType !== Node.ELEMENT_NODE ||
            !/^(UL|OL|P|DIV|H[1-6])$/.test(node.tagName),
        );
        const wrapper = document.createElement(preset.tag);
        if (inline.length) {
          block.insertBefore(wrapper, inline[0]);
          inline.forEach((node) => wrapper.append(node));
        } else {
          block.prepend(wrapper);
          wrapper.append(document.createElement('br'));
        }
        return wrapper;
      }
      if (block.tagName.toLowerCase() === preset.tag) return block;
      const replacement = document.createElement(preset.tag);
      for (const attribute of [...block.attributes])
        replacement.setAttribute(attribute.name, attribute.value);
      while (block.firstChild) replacement.append(block.firstChild);
      block.replaceWith(replacement);
      return replacement;
    });
    const restored = document.createRange();
    if (start[0].isConnected && end[0].isConnected) {
      restored.setStart(...start);
      restored.setEnd(...end);
    } else {
      restored.selectNodeContents(blocks[0]);
      if (!collapsed)
        restored.setEnd(blocks.at(-1), blocks.at(-1).childNodes.length);
      else restored.collapse(true);
    }
    selection.removeAllRanges();
    selection.addRange(restored);
  } else {
    document.execCommand('formatBlock', false, preset.tag);
    blocks = selectedBlocks(editor, selection);
  }
  for (const block of blocks) {
    // Reset type metrics that would otherwise fight the preset. Keep semantic
    // bold/italic emphasis, links, colour, alignment and indentation intact.
    for (const node of [block, ...block.querySelectorAll('*')]) {
      for (const property of [
        'font-size',
        'font-family',
        'line-height',
        'letter-spacing',
      ])
        node.style.removeProperty(property);
      if (node.tagName === 'FONT') {
        node.removeAttribute('size');
        node.removeAttribute('face');
      }
      if (node !== block) node.removeAttribute('data-text-style');
      if (!node.getAttribute('style')?.trim()) node.removeAttribute('style');
    }
    block.setAttribute('data-text-style', preset.id);
    Object.assign(block.style, preset.css);
  }
  return true;
}

export function applyLineSpacing(editor, value) {
  const selection = window.getSelection();
  if (
    !selection?.rangeCount ||
    !editor?.contains(selection.anchorNode) ||
    !editor.contains(selection.focusNode)
  )
    return false;
  let blocks = selectedBlocks(editor, selection);
  if (!blocks.length) {
    document.execCommand('formatBlock', false, 'p');
    blocks = selectedBlocks(editor, selection);
  }
  for (const block of blocks) {
    for (const node of block.querySelectorAll('[style]'))
      node.style.removeProperty('line-height');
    block.style.lineHeight = value;
  }
  return !!blocks.length;
}
