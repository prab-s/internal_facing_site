import { textStyleForBlock } from './richTextStyles.js';
// Read the selected characters, rather than only the selection's first node.
// Empty values and aria-pressed="mixed" represent heterogeneous formatting.
export function readTextSelection(editor, selection = window.getSelection()) {
  if (
    !selection?.rangeCount ||
    !editor?.contains(selection.anchorNode) ||
    !editor.contains(selection.focusNode)
  )
    return null;
  const range = selection.getRangeAt(0);
  const elements = [];
  if (!range.collapsed) {
    const walker = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      if (!node.textContent || !range.intersectsNode(node)) continue;
      if (node === range.startContainer && range.startOffset === node.length)
        continue;
      if (node === range.endContainer && range.endOffset === 0) continue;
      elements.push(node.parentElement);
    }
  }
  if (!elements.length) {
    const node = selection.anchorNode;
    elements.push(
      node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement,
    );
  }
  const styles = elements.map((element) => {
    const style = getComputedStyle(element);
    const ancestors = [];
    for (let node = element; node && node !== editor; node = node.parentElement)
      ancestors.push(node);
    const block = ancestors.find((node) =>
      /^(P|DIV|H[1-6]|LI|BLOCKQUOTE)$/.test(node.tagName),
    );
    const list = ancestors.find((node) => /^(UL|OL)$/.test(node.tagName));
    const decoration = ancestors
      .map((node) => getComputedStyle(node).textDecorationLine)
      .join(' ');
    const rgb = style.color.match(/[\d.]+/g);
    const color =
      rgb?.length >= 3
        ? '#' +
          rgb
            .slice(0, 3)
            .map((value) =>
              Math.round(Number(value)).toString(16).padStart(2, '0'),
            )
            .join('')
        : '';
    const alignment =
      {
        left: 'justifyLeft',
        start: 'justifyLeft',
        center: 'justifyCenter',
        right: 'justifyRight',
        end: 'justifyRight',
        justify: 'justifyFull',
      }[style.textAlign] || '';
    return {
      bold: Number(style.fontWeight) >= 600 || style.fontWeight === 'bold',
      italic: style.fontStyle === 'italic' || style.fontStyle === 'oblique',
      underline: decoration.includes('underline'),
      strikeThrough: decoration.includes('line-through'),
      insertUnorderedList: list?.tagName === 'UL',
      insertOrderedList: list?.tagName === 'OL',
      link: ancestors.some((node) => node.tagName === 'A'),
      block:
        !block || ['DIV', 'LI', 'BLOCKQUOTE'].includes(block.tagName)
          ? 'p'
          : block.tagName.toLowerCase(),
      textStyle: textStyleForBlock(block),
      alignment,
      color,
      font: style.fontFamily
        .split(',')[0]
        .trim()
        .replace(/^['"]|['"]$/g, ''),
      fontSize: `${parseFloat(style.fontSize) / parseFloat(getComputedStyle(document.documentElement).fontSize)}rem`,
      lineHeight:
        style.lineHeight === 'normal'
          ? ''
          : String(
              Math.round(
                (parseFloat(style.lineHeight) / parseFloat(style.fontSize)) *
                  100,
              ) / 100,
            ),
    };
  });
  const state = Object.fromEntries(
    Object.keys(styles[0]).map((key) => {
      const first = styles[0][key];
      return [
        key,
        styles.every((style) => style[key] === first)
          ? first
          : typeof first === 'boolean'
            ? 'mixed'
            : '',
      ];
    }),
  );
  if (range.collapsed) {
    for (const key of [
      'bold',
      'italic',
      'underline',
      'strikeThrough',
      'insertUnorderedList',
      'insertOrderedList',
    ]) {
      state[key] = document.queryCommandState(key);
    }
  }
  return state;
}
