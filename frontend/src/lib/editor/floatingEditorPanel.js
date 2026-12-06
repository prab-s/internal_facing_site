// Move fixed panels outside editor ancestors (which may establish a containing
// block) and reserve their measured height in the document's scroll area.
export function floatingEditorPanel(node, edge = 'bottom') {
  const spacer = document.createElement('div');
  spacer.setAttribute('aria-hidden', 'true');
  spacer.style.pointerEvents = 'none';
  const scrollProperty = edge === 'bottom' ? 'scroll-padding-bottom' : 'scroll-padding-top';
  const previousPadding = document.documentElement.style.getPropertyValue(scrollProperty);
  node.classList.add('floating-editor-panel', `floating-editor-panel-${edge}`);
  if (edge === 'bottom') document.body.append(spacer);
  else (node.closest('main') || document.body).prepend(spacer);
  document.body.append(node);
  function measure() {
    if (edge === 'top') {
      const header = document.querySelector('.topbar');
      node.style.top = `${Math.max(16, (header?.getBoundingClientRect().bottom || 0) + 16)}px`;
    }
    const height = Math.ceil(node.getBoundingClientRect().height);
    spacer.style.height = `${height + 32}px`;
    const inset = edge === 'top' ? node.getBoundingClientRect().top : Math.max(16, window.innerHeight - node.getBoundingClientRect().bottom);
    document.documentElement.style.setProperty(scrollProperty, `${height + inset + 16}px`);
  }
  const observer = new ResizeObserver(measure);
  observer.observe(node);
  window.addEventListener('resize', measure);
  measure();
  return {
    destroy() {
      observer.disconnect();
      window.removeEventListener('resize', measure);
      document.documentElement.style.setProperty(scrollProperty, previousPadding);
      spacer.remove();
      node.remove();
    }
  };
}
