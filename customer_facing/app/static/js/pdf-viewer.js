(() => {
  const dialog = document.querySelector('#pdfViewer');
  if (!dialog) return;
  const get = name => dialog.querySelector(`[data-pdf-${name}]`);
  const mobile = window.matchMedia('(max-width: 767px)');
  let info, documentId, page = 1, zoom = 1, generation = 0, opener, controller;
  const endpoint = '/api/public/media/pdf-preview/';
  const imageUrl = (number, width) => endpoint + 'page?' + new URLSearchParams({document: documentId, page: number, width, version: info.version});
  const startPage = number => mobile.matches || number === 1 ? number : number - (number % 2);
  const lastPage = () => !mobile.matches && page > 1 ? Math.min(page + 1, info.pages) : page;
  function fitPages() {
    const viewport = dialog.querySelector('.pdf-viewer__viewport');
    const images = [...get('pages').querySelectorAll('img')];
    if (!images.length) return;
    const ratioSum = images.reduce((sum, img) => sum + Number(img.dataset.ratio), 0);
    const gap = images.length > 1 ? 8 : 0;
    const availableWidth = Math.max(100, viewport.clientWidth - 32);
    const height = Math.min(Math.max(100, viewport.getBoundingClientRect().height - 32), (availableWidth - gap) / ratioSum);
    get('pages').style.width = `${Math.max(availableWidth, height * ratioSum * zoom + gap)}px`;
    for (const img of images) {
      img.style.width = `${height * Number(img.dataset.ratio) * zoom}px`;
      img.style.height = `${height * zoom}px`;
    }
  }
  function updateZoomControls() {
    get('in').disabled = zoom >= 3;
    get('out').disabled = zoom <= 1;
    get('zoom').textContent = `${Math.round(zoom * 100)}%`;
  }
  function sharpenPages() {
    const width = zoom >= 2 ? 4800 : zoom > 1 ? 3200 : 2000;
    const renderGeneration = generation;
    for (const img of get('pages').querySelectorAll('img')) {
      if (width <= Number(img.dataset.requestedWidth)) continue;
      img.dataset.requestedWidth = width;
      const replacement = new Image();
      replacement.src = imageUrl(Number(img.dataset.page), width);
      // Decode offscreen and keep the current image until the sharper one is ready.
      replacement.decode().then(() => {
        if (renderGeneration !== generation || !dialog.open || !img.isConnected || width <= Number(img.dataset.width)) return;
        img.dataset.width = width;
        img.src = replacement.src;
      }).catch(() => {
        if (renderGeneration === generation && Number(img.dataset.requestedWidth) === width) {
          img.dataset.requestedWidth = img.dataset.width;
        }
      });
    }
  }
  function changeZoom(amount) {
    if (!info) return;
    zoom = Math.max(1, Math.min(3, zoom + amount));
    updateZoomControls();
    fitPages();
    sharpenPages();
  }
  function render() {
    if (!info) return;
    page = startPage(Math.max(1, Math.min(info.pages, page)));
    const end = lastPage();
    get('jump').value = page;
    get('count').textContent = `${end > page ? '& ' + end : ''} of ${info.pages}`;
    get('prev').disabled = page === 1;
    get('next').disabled = end === info.pages;
    updateZoomControls();
    const pages = get('pages');
    pages.replaceChildren();
    get('status').textContent = 'Loading pages…';
    let loaded = 0;
    const renderGeneration = ++generation;
    for (let number = page; number <= end; number++) {
      const img = new Image();
      img.alt = `Page ${number}`;
      img.dataset.page = number;
      img.dataset.ratio = info.aspect_ratios?.[number - 1] || 1 / Math.sqrt(2);
      img.dataset.width = img.dataset.requestedWidth = 2000;
      img.onload = () => {
        img.onload = null;
        if (renderGeneration !== generation) return;
        if (!info.aspect_ratios?.[number - 1]) img.dataset.ratio = img.naturalWidth / img.naturalHeight;
        if (renderGeneration === generation && ++loaded === end - page + 1) { get('status').textContent = ''; fitPages(); }
      };
      img.onerror = () => {
        if (renderGeneration === generation) get('status').textContent = 'Could not load this page. Close and reopen to retry, or download the PDF.';
      };
      img.src = imageUrl(number, 2000);
      pages.append(img);
    }
    fitPages();
    sharpenPages();
    const viewport = dialog.querySelector('.pdf-viewer__viewport');
    viewport.scrollTop = viewport.scrollLeft = 0;
  }
  function navigate(direction) {
    if (!info) return;
    if (direction > 0) page = Math.min(info.pages, lastPage() + 1);
    else page = Math.max(1, page - (mobile.matches ? 1 : 2));
    render();
  }
  function buildContents() {
    const sidebar = get('sidebar');
    sidebar.replaceChildren();
    const entries = info.contents.length ? info.contents : Array.from({length: info.pages}, (_, i) => ({title: `Page ${i + 1}`, page: i + 1}));
    const root = document.createElement('ul');
    root.className = 'pdf-viewer__contents-list';
    sidebar.append(root);
    const lists = [root];
    for (const entry of entries) {
      const depth = Math.min(Math.max(0, Number(entry.depth) || 0), lists.length);
      while (lists.length > depth + 1) lists.pop();
      if (lists.length <= depth && lists.at(-1).lastElementChild) {
        const children = document.createElement('ul');
        children.className = 'pdf-viewer__contents-list';
        lists.at(-1).lastElementChild.append(children);
        lists.push(children);
      }
      const item = document.createElement('li');
      const link = document.createElement('a');
      link.href = `#pdf-page-${entry.page}`;
      link.className = 'pdf-viewer__contents-link';
      if (!info.contents.length) {
        const img = new Image();
        img.loading = 'lazy'; img.alt = ''; img.src = imageUrl(entry.page, 240);
        link.append(img);
      }
      link.append(document.createTextNode(entry.title));
      link.onclick = event => { event.preventDefault(); page = entry.page; render(); };
      item.append(link);
      lists.at(-1).append(item);
    }
  }

  document.addEventListener('click', async event => {
    const trigger = event.target.closest('[data-pdf-preview]');
    if (!trigger) return;
    opener = trigger;
    controller?.abort(); controller = new AbortController();
    const requestController = controller;
    info = null; page = 1; zoom = 1; generation++;
    documentId = trigger.dataset.pdfPreview;
    get('pages').replaceChildren(); get('sidebar').replaceChildren(); get('sidebar').hidden = true;
    get('contents').setAttribute('aria-expanded', 'false');
    for (const name of ['contents', 'prev', 'next', 'in', 'out', 'jump']) get(name).disabled = true;
    get('count').textContent = ''; get('jump').value = 1; get('zoom').textContent = '100%';
    get('download').href = trigger.dataset.pdfUrl;
    get('download').textContent = `Download PDF${trigger.dataset.pdfSize ? ' (' + trigger.dataset.pdfSize + ')' : ''}`;
    dialog.querySelector('#pdfViewerTitle').textContent = trigger.dataset.pdfTitle || 'PDF preview';
    get('status').textContent = 'Loading preview…';
    dialog.showModal(); document.body.style.overflow = 'hidden';
    try {
      const response = await fetch(endpoint + 'metadata?' + new URLSearchParams({document: documentId}), {signal: requestController.signal});
      if (!response.ok) throw new Error('Preview unavailable');
      const metadata = await response.json();
      if (!dialog.open || controller !== requestController) return;
      info = metadata;
      get('jump').max = info.pages;
      get('jump').disabled = get('contents').disabled = false;
      render();
    } catch (error) {
      if (error.name !== 'AbortError') get('status').textContent = 'Preview is unavailable. Please try again or use Download PDF.';
    }
  });
  get('close').onclick = () => dialog.close();
  dialog.addEventListener('close', () => { controller?.abort(); generation++; get('pages').replaceChildren(); get('sidebar').replaceChildren(); document.body.style.overflow = ''; opener?.focus(); });
  get('prev').onclick = () => navigate(-1);
  get('next').onclick = () => navigate(1);
  get('jump').onchange = () => { const value = Number(get('jump').value); if (Number.isInteger(value)) { page = value; render(); } };
  get('in').onclick = () => changeZoom(.5);
  get('out').onclick = () => changeZoom(-.5);
  get('contents').onclick = () => {
    const sidebar = get('sidebar'); sidebar.hidden = !sidebar.hidden;
    if (!sidebar.hidden && !sidebar.childElementCount) buildContents();
    get('contents').setAttribute('aria-expanded', String(!sidebar.hidden));
    fitPages();
  };
  dialog.addEventListener('keydown', event => {
    if (event.target.closest('input')) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') { event.preventDefault(); navigate(event.key === 'ArrowLeft' ? -1 : 1); }
  });
  window.addEventListener('resize', () => { if (dialog.open) fitPages(); });
  mobile.addEventListener('change', () => { if (dialog.open) render(); });
})();
