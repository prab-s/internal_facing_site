<script>
  import { onMount, tick } from 'svelte';
  import { beforeNavigate } from '$app/navigation';
  import CmsPageLayout from '#lib/editor/CmsPageLayout.svelte';
  import {
    emptyRow,
    locateCard,
    updateLayoutCard,
    removeLayoutCard,
    copyLayout,
    duplicateLayoutCard,
    layoutGroups,
    updateLayoutGroup,
    resizeLayoutGroup,
    ungroupLayoutCards,
  } from '#lib/editor/cmsPageLayout.js';
  import CmsGroupEditor from '#lib/editor/CmsGroupEditor.svelte';
  import CmsCardEditor from '#lib/editor/CmsCardEditor.svelte';
  import ActionEditor from '#lib/editor/ActionEditor.svelte';
  import {
    getCmsPages,
    createCmsPage,
    deleteCmsPage,
    updateCmsPage,
    publishCmsPage,
    unpublishCmsPage,
    previewCmsPage,
    getCmsAssets,
    uploadCmsAsset,
    deleteCmsAsset,
    getCmsNavigation,
    updateCmsNavigation,
  } from '#lib/api.js';

  const clone = (value) => JSON.parse(JSON.stringify(value));
  const id = () =>
    globalThis.crypto?.randomUUID?.() ||
    `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  let pages = [],
    drafts = {},
    saved = {},
    histories = {},
    redos = {};
  let activeSlug = '',
    selectedCard = '',
    selectedGroup = '';
  let tab = 'pages',
    loading = true,
    loadError = '',
    busy = false;
  let message = '',
    error = '',
    search = '';
  let assets = [],
    mediaSearch = '',
    mediaLoaded = false,
    mediaBusy = false,
    mediaError = '';
  let picker = null,
    imagePath = '';
  let navigation = [],
    navigationSaved = '',
    navigationLoaded = false;
  let createOpen = false,
    pageLabel = '',
    pageSlug = '',
    copyPage = false;
  let previewOpen = false,
    previewHtml = '',
    previewWidth = '100%',
    previewBusy = false;

  $: active = pages.find((p) => p.slug === activeSlug);
  $: draft = drafts[activeSlug];
  $: layout = draft?.layout || [];
  $: group = layoutGroups(layout).find((item) => item.id === selectedGroup);
  $: cardPosition = locateCard(layout, selectedCard);
  $: card = cardPosition?.card;
  $: dirty = !!draft && JSON.stringify(draft) !== saved[activeSlug];
  $: anyDirty =
    Object.entries(drafts).some(
      ([slug, value]) => JSON.stringify(value) !== saved[slug],
    ) ||
    (navigationLoaded && JSON.stringify(navigation) !== navigationSaved);
  $: filteredPages = pages.filter((p) =>
    `${p.label} ${p.slug}`.toLowerCase().includes(search.toLowerCase()),
  );
  $: filteredAssets = assets.filter((a) =>
    a.original_file_name.toLowerCase().includes(mediaSearch.toLowerCase()),
  );
  $: live = !!active?.published_at || active?.status === 'published';

  beforeNavigate(({ cancel }) => {
    if (anyDirty && !window.confirm('Leave the CMS with unsaved changes?'))
      cancel();
  });
  function focusDialog(node, enabled = true) {
    let previous;
    const selector =
      'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]';
    function keydown(event) {
      if (event.key !== 'Tab') return;
      const items = [...node.querySelectorAll(selector)].filter(
        (item) => item.getClientRects().length,
      );
      const first = items[0],
        last = items.at(-1);
      if (!first) {
        event.preventDefault();
        node.focus();
      } else if (
        event.shiftKey &&
        (document.activeElement === first || document.activeElement === node)
      ) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    if (enabled) {
      previous = document.activeElement;
      requestAnimationFrame(() =>
        (node.querySelector(selector) || node).focus(),
      );
      node.addEventListener('keydown', keydown);
    }
    return {
      destroy() {
        node.removeEventListener('keydown', keydown);
        if (enabled && previous?.isConnected) previous.focus();
      },
    };
  }
  function reconcileNavigation(page, remove = false) {
    if (!navigationLoaded) return;
    const reconcile = (items) =>
      remove
        ? items.filter((item) => item.slug !== page.slug)
        : [
            ...items,
            {
              id: page.slug,
              slug: page.slug,
              label: page.label,
              status: 'draft',
              action: { type: 'page', target: `/${page.slug}` },
              show_in_nav: page.slug !== 'terms-and-conditions',
              show_in_footer: [
                'about-us',
                'contact',
                'engineering-services',
                'past-projects',
                'terms-and-conditions',
              ].includes(page.slug),
            },
          ];
    navigation = reconcile(navigation);
    navigationSaved = JSON.stringify(reconcile(JSON.parse(navigationSaved)));
  }
  function beforeUnload(event) {
    if (anyDirty) {
      event.preventDefault();
      event.returnValue = '';
    }
  }
  function report(e) {
    error = e?.message || 'The request failed. Please try again.';
  }
  function storePage(page) {
    pages = pages.some((p) => p.slug === page.slug)
      ? pages.map((p) => (p.slug === page.slug ? page : p))
      : [...pages, page];
    const value = {
      content: clone(page.draft_content || {}),
      seo: clone(page.draft_seo || {}),
      layout: clone(page.draft_layout || []),
    };
    drafts = { ...drafts, [page.slug]: value };
    saved = { ...saved, [page.slug]: JSON.stringify(value) };
  }
  function selectPage(slug) {
    selectedGroup = '';
    activeSlug = slug;
    selectedCard =
      drafts[slug]?.layout.flatMap((row) => row.slots).find(Boolean)?.id || '';
    const url = new URL(window.location.href);
    url.searchParams.set('page', slug);
    window.history.replaceState(window.history.state, '', url);
  }
  function commit(next) {
    if (JSON.stringify(next) === JSON.stringify(draft)) return;
    histories = {
      ...histories,
      [activeSlug]: [...(histories[activeSlug] || []).slice(-39), clone(draft)],
    };
    redos = { ...redos, [activeSlug]: [] };
    drafts = { ...drafts, [activeSlug]: next };
  }
  function changeLayout(next) {
    commit({ ...draft, layout: next });
  }
  function updateCard(value) {
    try {
      changeLayout(updateLayoutCard(layout, value));
      error = '';
    } catch (e) {
      report(e);
      // Restore dimension controls after rejecting a grouped-card footprint.
      drafts = { ...drafts, [activeSlug]: clone(draft) };
    }
  }
  function updateGroup(value) {
    try {
      changeLayout(updateLayoutGroup(layout, value));
      error = '';
    } catch (e) {
      report(e);
    }
  }
  function resizeGroup(value) {
    try {
      changeLayout(
        resizeLayoutGroup(layout, group.id, value.direction, value.grow),
      );
      error = '';
    } catch (e) {
      report(e);
    }
  }
  function ungroupSelected() {
    if (
      (group.header?.trim() || group.footer?.trim()) &&
      !window.confirm(
        'Ungroup these cards? The cards stay in place; the group header and footer will be removed. You can undo this change.',
      )
    )
      return;
    changeLayout(ungroupLayoutCards(layout, group.id));
    selectedGroup = '';
  }
  async function selectGroup(value) {
    selectedGroup = value.id;
    selectedCard = '';
    if (value.edit) {
      await tick();
      document
        .getElementById('cms-card-attributes')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }
  function move(items, index, step) {
    const next = [...items];
    [next[index], next[index + step]] = [next[index + step], next[index]];
    return next;
  }
  async function selectCard(cardId) {
    selectedCard = cardId;
    await tick();
    document
      .getElementById('cms-card-attributes')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function duplicateCard() {
    const next = duplicateLayoutCard(layout, selectedCard);
    const oldIds = new Set(
      layout.flatMap((row) => row.slots.filter(Boolean).map((card) => card.id)),
    );
    const added = next
      .flatMap((row) => row.slots)
      .find((card) => card && !oldIds.has(card.id));
    changeLayout(next);
    if (added) selectedCard = added.id;
  }
  function undo(redo = false) {
    const source = redo ? redos : histories,
      target = redo ? histories : redos;
    const stack = source[activeSlug] || [];
    if (!stack.length) return;
    const next = stack.at(-1);
    target[activeSlug] = [...(target[activeSlug] || []), clone(draft)];
    source[activeSlug] = stack.slice(0, -1);
    histories = { ...histories };
    redos = { ...redos };
    drafts = { ...drafts, [activeSlug]: next };
  }
  async function refreshNavigation() {
    navigation = await getCmsNavigation();
    navigationSaved = JSON.stringify(navigation);
    navigationLoaded = true;
  }
  async function load() {
    loading = true;
    loadError = '';
    try {
      const response = await getCmsPages();
      pages = [];
      for (const p of response.filter((p) => p.content_type === 'page'))
        storePage(p);
      const requested = new URLSearchParams(window.location.search).get('page');
      if (pages.length)
        selectPage(
          pages.some((p) => p.slug === requested) ? requested : pages[0].slug,
        );
    } catch (e) {
      loadError = e.message;
    } finally {
      loading = false;
    }
  }
  onMount(load);
  async function save(publish = false) {
    busy = true;
    error = '';
    message = '';
    const slug = activeSlug;
    try {
      const updated = await updateCmsPage(slug, clone(draft));
      storePage(updated);
      if (publish) storePage(await publishCmsPage(slug));
      message = publish
        ? 'Page published.'
        : 'Draft saved. The live page stays unchanged.';
      if (mediaLoaded) await loadMedia();
    } catch (e) {
      report(e);
    } finally {
      busy = false;
    }
  }
  async function unpublish() {
    if (
      !window.confirm(
        'Unpublish this page? Its public URL will become unavailable. Your draft will be kept.',
      )
    )
      return;
    busy = true;
    error = '';
    try {
      const updated = await unpublishCmsPage(activeSlug);
      pages = pages.map((p) => (p.slug === updated.slug ? updated : p));
      message = 'Page unpublished. Your draft is kept.';
    } catch (e) {
      report(e);
    } finally {
      busy = false;
    }
  }
  async function removePage() {
    if (
      !window.confirm(
        `Permanently delete “${active.label}”? Its saved content will be lost.`,
      )
    )
      return;
    busy = true;
    error = '';
    try {
      await deleteCmsPage(activeSlug);
      const slug = activeSlug;
      pages = pages.filter((p) => p.slug !== slug);
      delete drafts[slug];
      delete saved[slug];
      drafts = { ...drafts };
      activeSlug = '';
      if (pages.length) selectPage(pages[0].slug);
      reconcileNavigation({ slug }, true);
      message = 'Page deleted.';
    } catch (e) {
      report(e);
    } finally {
      busy = false;
    }
  }
  async function createPage() {
    busy = true;
    error = '';
    try {
      const source = copyPage
        ? clone(draft)
        : { content: {}, seo: {}, layout: [emptyRow()] };
      source.layout = copyLayout(source.layout);
      const created = await createCmsPage({
        label: pageLabel,
        slug: pageSlug || undefined,
        layout: source.layout,
      });
      storePage(created);
      selectPage(created.slug);
      if (copyPage) {
        drafts = { ...drafts, [created.slug]: source };
        storePage(await updateCmsPage(created.slug, source));
      }
      createOpen = false;
      pageLabel = '';
      pageSlug = '';
      copyPage = false;
      reconcileNavigation(created);
      message = 'Page created as a draft.';
    } catch (e) {
      report(e);
    } finally {
      busy = false;
    }
  }
  async function loadMedia() {
    mediaBusy = true;
    mediaError = '';
    try {
      assets = await getCmsAssets();
      mediaLoaded = true;
    } catch (e) {
      mediaError = e.message;
    } finally {
      mediaBusy = false;
    }
  }
  async function showTab(value) {
    tab = value;
    error = '';
    message = '';
    try {
      if (value === 'media' && !mediaLoaded) await loadMedia();
      if (value === 'navigation' && !navigationLoaded)
        await refreshNavigation();
    } catch (e) {
      report(e);
    }
  }
  async function openPicker() {
    picker = { slug: activeSlug, cardId: selectedCard };
    imagePath = card?.image || '';
    if (!mediaLoaded) await loadMedia();
  }
  function chooseImage(url) {
    if (!url.trim()) return;
    const target = picker;
    const value = drafts[target.slug];
    commit({
      ...value,
      layout: updateLayoutCard(value.layout, {
        ...locateCard(value.layout, target.cardId).card,
        image: url.trim(),
      }),
    });
    picker = null;
  }
  async function upload(event) {
    const file = event.currentTarget.files?.[0];
    if (!file) return;
    mediaBusy = true;
    mediaError = '';
    try {
      const asset = await uploadCmsAsset(file);
      await loadMedia();
      if (picker) chooseImage(asset.url);
    } catch (e) {
      mediaError = e.message;
    } finally {
      mediaBusy = false;
      event.target.value = '';
    }
  }
  async function removeAsset(asset) {
    if (
      Object.values(drafts).some((d) =>
        JSON.stringify(d).includes(asset.file_name),
      )
    ) {
      mediaError =
        'This file is used in a local draft. Remove it from the draft first.';
      return;
    }
    if (!window.confirm(`Delete “${asset.original_file_name}”?`)) return;
    mediaBusy = true;
    mediaError = '';
    try {
      await deleteCmsAsset(asset.file_name);
      await loadMedia();
    } catch (e) {
      mediaError = e.message;
    } finally {
      mediaBusy = false;
    }
  }
  async function showPreview() {
    previewOpen = true;
    previewBusy = true;
    previewHtml = '';
    error = '';
    try {
      const result = await previewCmsPage(clone(layout));
      previewHtml = result.html;
    } catch (e) {
      report(e);
      previewOpen = false;
    } finally {
      previewBusy = false;
    }
  }
  async function saveNavigation() {
    busy = true;
    error = '';
    try {
      const result = await updateCmsNavigation(navigation);
      navigation = result.items;
      navigationSaved = JSON.stringify(navigation);
      message = 'Navigation saved.';
    } catch (e) {
      report(e);
    } finally {
      busy = false;
    }
  }
  function navUpdate(index, key, value) {
    navigation = navigation.map((item, i) =>
      i === index ? { ...item, [key]: value } : item,
    );
  }
</script>

<svelte:head><title>CMS | Content management</title></svelte:head>
<svelte:window
  on:beforeunload={beforeUnload}
  on:keydown={(e) => {
    if (e.key === 'Escape') {
      picker = null;
      previewOpen = false;
      if (!busy) createOpen = false;
    }
  }}
/>

<div class="cms-workspace">
  <header class="cms-heading">
    <div>
      <p class="eyebrow">Website content</p>
      <h1>Content management</h1>
      <p class="text-body-secondary mb-0">
        Arrange cards on the page and edit their text, images, and buttons.
      </p>
    </div>
  </header>
  <nav class="cms-tabs" aria-label="CMS workspace">
    {#each [['pages', 'Pages'], ['media', 'Media library'], ['navigation', 'Navigation']] as [key, label]}<button
        type="button"
        class:active={tab === key}
        aria-current={tab === key ? 'page' : undefined}
        on:click={() => showTab(key)}
        disabled={busy}
      >
        {label}
      </button>{/each}
  </nav>
  {#if error}<div class="alert alert-danger" role="alert">{error}</div>{/if}
  {#if message}<div class="alert alert-success" role="status">
      {message}
    </div>{/if}
  {#if loading}<p role="status">Loading pages…</p>{:else if loadError}<div
      class="alert alert-danger"
      role="alert"
    >
      {loadError}
      <button class="btn btn-sm btn-outline-danger" on:click={load}>
        Retry
      </button>
    </div>
  {:else if tab === 'pages'}
    <div class="cms-columns">
      <aside class="cms-panel pages-panel">
        <div class="panel-heading">
          <h2>Pages <small>{pages.length}</small></h2>
          <button
            class="btn btn-sm btn-primary"
            type="button"
            on:click={() => {
              copyPage = false;
              createOpen = true;
            }}
            disabled={busy}
          >
            + New
          </button>
        </div>
        <input
          class="form-control mb-3"
          type="search"
          aria-label="Search pages"
          placeholder="Find a page…"
          bind:value={search}
        />
        <div class="page-list">
          {#each filteredPages as page}<button
              class:selected={activeSlug === page.slug}
              type="button"
              on:click={() => selectPage(page.slug)}
              disabled={busy}
            >
              <strong>{page.label}</strong><span>/{page.slug}</span><small>
                {JSON.stringify(drafts[page.slug]) !== saved[page.slug]
                  ? 'Unsaved changes'
                  : page.status === 'published'
                    ? 'Published'
                    : page.published_at
                      ? 'Live · draft changes'
                      : 'Draft'}
              </small>
            </button>{/each}
        </div>
        {#if !filteredPages.length}<p class="text-body-secondary small">
            No pages found.
          </p>{/if}
      </aside>
      <main class="cms-editor">
        {#if active && draft}
          <div class="editor-heading">
            <div>
              <h2>{active.label}</h2>
              <span class="text-body-secondary small">
                /{active.slug} · {dirty
                  ? 'Unsaved changes'
                  : 'All changes saved'}
              </span>
            </div>
            <div class="button-row">
              <button
                class="btn btn-outline-secondary"
                type="button"
                on:click={showPreview}
                disabled={busy}
              >
                Preview
              </button><button
                class="btn btn-outline-primary"
                type="button"
                on:click={() => save()}
                disabled={busy || !dirty}
              >
                Save draft
              </button><button
                class="btn btn-primary"
                type="button"
                on:click={() => save(true)}
                disabled={busy}
              >
                {busy ? 'Working…' : 'Publish'}
              </button>
            </div>
          </div>
          <div class="publishing-status">
            {live
              ? active.status === 'published'
                ? 'Published. Draft edits stay private until you publish.'
                : 'The last published version is live. Draft changes stay private.'
              : 'Draft only. Publish when the page is ready.'}
          </div>
          <fieldset disabled={busy}>
            <details class="cms-panel settings">
              <summary>Search engine optimisation (SEO) and publishing</summary>
              <div class="settings-body">
                <p class="small text-body-secondary">
                  These search engine optimisation (SEO) settings describe the
                  page to search engines. The title also appears in the browser
                  tab. Search engines may use the description as the snippet in
                  search results.
                </p>
                <label class="form-label" for="seo-title">
                  SEO page title
                </label><input
                  id="seo-title"
                  aria-describedby="seo-title-help"
                  class="form-control"
                  value={draft.seo.title || ''}
                  on:input={(e) =>
                    commit({
                      ...draft,
                      seo: { ...draft.seo, title: e.currentTarget.value },
                    })}
                />
                <p id="seo-title-help" class="form-text">
                  A short, descriptive title for this page.
                </p>
                <label class="form-label mt-3" for="seo-description">
                  SEO meta description
                </label><textarea
                  id="seo-description"
                  aria-describedby="seo-description-help"
                  class="form-control"
                  rows="3"
                  value={draft.seo.description || ''}
                  on:input={(e) =>
                    commit({
                      ...draft,
                      seo: { ...draft.seo, description: e.currentTarget.value },
                    })}></textarea>
                <p id="seo-description-help" class="form-text">
                  A brief summary of the page for search results.
                </p>
                <div class="button-row mt-3">
                  <button
                    class="btn btn-sm btn-outline-secondary"
                    type="button"
                    on:click={() => {
                      copyPage = true;
                      pageLabel = `${active.label} copy`;
                      pageSlug = '';
                      createOpen = true;
                    }}
                  >
                    Duplicate page
                  </button>{#if live}<button
                      class="btn btn-sm btn-outline-secondary"
                      type="button"
                      on:click={() => {
                        commit({
                          content: clone(active.published_content || {}),
                          seo: clone(active.published_seo || {}),
                          layout: clone(active.published_layout || []),
                        });
                        selectedCard = '';
                      }}
                    >
                      Restore published content
                    </button><button
                      class="btn btn-sm btn-outline-warning"
                      type="button"
                      on:click={unpublish}
                    >
                      Unpublish
                    </button>{/if}<button
                    class="btn btn-sm btn-outline-danger"
                    type="button"
                    on:click={removePage}
                  >
                    Delete page
                  </button>
                </div>
              </div>
            </details>
            <div class="layout-toolbar">
              <h3>Arrange cards</h3>
              <div class="button-row">
                <button
                  class="btn btn-sm btn-outline-secondary"
                  type="button"
                  disabled={!histories[activeSlug]?.length}
                  on:click={() => undo()}
                >
                  Undo
                </button><button
                  class="btn btn-sm btn-outline-secondary"
                  type="button"
                  disabled={!redos[activeSlug]?.length}
                  on:click={() => undo(true)}
                >
                  Redo
                </button>
              </div>
            </div>
            <CmsPageLayout
              rows={layout}
              {selectedCard}
              {selectedGroup}
              on:groupselect={(e) => selectGroup(e.detail)}
              on:change={(e) => changeLayout(e.detail)}
              on:select={(e) => {
                selectedGroup = '';
                selectedCard = e.detail.id;
                if (e.detail.edit) selectCard(e.detail.id);
              }}
            />
            <section
              class="cms-panel card-attributes"
              id="cms-card-attributes"
              aria-labelledby="card-attributes-heading"
            >
              <div class="panel-heading">
                <h3 id="card-attributes-heading">
                  Selected {group ? 'group' : 'card'} attributes
                </h3>
                <button
                  class="btn btn-sm btn-outline-secondary"
                  type="button"
                  on:click={() =>
                    document
                      .getElementById('cms-card-grid')
                      ?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                >
                  Back to page layout
                </button>
              </div>
              {#if group}
                <p class="small text-body-secondary">
                  {group.cardIds.length} card{group.cardIds.length === 1
                    ? ''
                    : 's'} share this group. Their page-grid positions are preserved.
                </p>
                {#key group.id}<CmsGroupEditor
                    {group}
                    rows={layout}
                    on:resize={(e) => resizeGroup(e.detail)}
                    on:change={(e) => updateGroup(e.detail)}
                  />{/key}
                <button
                  class="btn btn-sm btn-outline-secondary mt-3"
                  type="button"
                  on:click={ungroupSelected}
                >
                  Ungroup cards
                </button>
              {:else if card}
                <p class="small text-body-secondary">
                  Row {cardPosition.row + 1}, column {cardPosition.column + 1}.
                  Edit this card’s content, image, and optional elements.
                </p>
                {#key card.id}<CmsCardEditor
                    {pages}
                    {card}
                    on:change={(e) => updateCard(e.detail)}
                    on:image={openPicker}
                  />{/key}
                <div class="button-row mt-3">
                  <button
                    class="btn btn-sm btn-outline-secondary"
                    type="button"
                    on:click={duplicateCard}
                  >
                    Duplicate card
                  </button>
                  <button
                    class="btn btn-sm btn-outline-danger"
                    type="button"
                    on:click={() => {
                      if (
                        window.confirm(
                          'Remove this card? Its slot will stay empty. You can undo this change.',
                        )
                      ) {
                        try {
                          changeLayout(removeLayoutCard(layout, selectedCard));
                          selectedCard = '';
                        } catch (e) {
                          report(e);
                        }
                      }
                    }}
                  >
                    Remove card
                  </button>
                </div>
              {:else}<p class="text-body-secondary mb-0">
                  Select a card title above, or add a card in an empty slot, to
                  edit its attributes.
                </p>{/if}
            </section>
          </fieldset>
        {:else}<div class="cms-panel empty-state">
            <h2>No page selected</h2>
            <p>Create a page to start adding content.</p>
          </div>{/if}
      </main>
    </div>
  {:else if tab === 'navigation'}
    <section class="cms-panel">
      <div class="panel-heading">
        <div>
          <h2>Navigation</h2>
          <p class="text-body-secondary small mb-0">
            Choose where pages appear. Only published pages are visible to
            visitors.
          </p>
        </div>
        <button
          class="btn btn-primary"
          type="button"
          on:click={saveNavigation}
          disabled={busy ||
            !navigationLoaded ||
            JSON.stringify(navigation) === navigationSaved}
        >
          Save navigation
        </button>
      </div>
      {#if !navigationLoaded}<button
          class="btn btn-outline-secondary"
          type="button"
          on:click={() => showTab('navigation')}
        >
          Load navigation
        </button>{/if}
      <fieldset disabled={busy}>
        {#each navigation as item, index}<div class="navigation-row">
            <div class="navigation-fields">
              <div class="navigation-label">
                <label class="form-label" for={`nav-${index}`}>
                  Link label
                </label>
                <input
                  id={`nav-${index}`}
                  class="form-control form-control-sm"
                  value={item.label}
                  on:input={(e) =>
                    navUpdate(index, 'label', e.currentTarget.value)}
                />
                <small class="text-body-secondary">
                  {item.slug ? `/${item.slug}` : 'Custom link'}
                </small>
              </div>
              <ActionEditor
                {pages}
                horizontal
                id={`nav-action-${index}`}
                label="Link action"
                value={item.action}
                on:change={(e) => navUpdate(index, 'action', e.detail)}
              />
            </div>
            <div class="button-row">
              <label>
                <input
                  type="checkbox"
                  checked={item.show_in_nav}
                  on:change={(e) =>
                    navUpdate(index, 'show_in_nav', e.currentTarget.checked)}
                /> Header
              </label><label>
                <input
                  type="checkbox"
                  checked={item.show_in_footer}
                  on:change={(e) =>
                    navUpdate(index, 'show_in_footer', e.currentTarget.checked)}
                /> Footer
              </label><button
                class="btn btn-sm btn-outline-secondary"
                type="button"
                aria-label={`Move ${item.label} up`}
                disabled={index === 0}
                on:click={() => (navigation = move(navigation, index, -1))}
              >
                ↑
              </button><button
                class="btn btn-sm btn-outline-secondary"
                type="button"
                aria-label={`Move ${item.label} down`}
                disabled={index === navigation.length - 1}
                on:click={() => (navigation = move(navigation, index, 1))}
              >
                ↓
              </button>{#if !item.slug}<button
                  class="btn btn-sm btn-outline-danger"
                  type="button"
                  on:click={() =>
                    (navigation = navigation.filter((_, i) => i !== index))}
                >
                  Remove
                </button>{/if}
            </div>
          </div>{/each}<button
          class="btn btn-outline-primary mt-3"
          type="button"
          on:click={() =>
            (navigation = [
              ...navigation,
              {
                id: id(),
                label: 'New link',
                action: { type: 'page', target: '/contact' },
                show_in_nav: true,
                show_in_footer: false,
              },
            ])}
        >
          + Add link
        </button>
      </fieldset>
    </section>
  {/if}

  {#if tab === 'media' || picker}
    <div class:modal-backdrop={!!picker}>
      <div
        use:focusDialog={!!picker}
        class="cms-panel media-panel"
        class:cms-modal={!!picker}
        role={picker ? 'dialog' : undefined}
        aria-modal={picker ? 'true' : undefined}
        aria-label={picker ? 'Choose an image' : 'Media library'}
        tabindex="-1"
      >
        <div class="panel-heading">
          <div>
            <h2>{picker ? 'Choose an image' : 'Media library'}</h2>
            <p class="text-body-secondary small mb-0">
              Upload images once and reuse them across pages.
            </p>
          </div>
          <div class="button-row">
            <label class="btn btn-primary mb-0">
              {mediaBusy ? 'Working…' : 'Upload image'}<input
                type="file"
                accept="image/*"
                class="visually-hidden"
                on:change={upload}
                disabled={mediaBusy}
              />
            </label>{#if picker}<button
                class="btn btn-outline-secondary"
                type="button"
                on:click={() => (picker = null)}
              >
                Close
              </button>{/if}
          </div>
        </div>
        {#if mediaError}<div class="alert alert-danger" role="alert">
            {mediaError}
            <button class="btn btn-sm btn-outline-danger" on:click={loadMedia}>
              Reload
            </button>
          </div>{/if}
        <input
          class="form-control mb-3"
          type="search"
          placeholder="Find an image…"
          aria-label="Search media"
          bind:value={mediaSearch}
        />
        {#if mediaBusy}<p role="status">Loading media…</p>{/if}
        <div class="asset-grid">
          {#each filteredAssets as asset}<article class="asset-card">
              {#if asset.mime_type?.startsWith('image/')}<img
                  src={asset.url}
                  alt={asset.original_file_name}
                  loading="lazy"
                />{:else}<div class="file-placeholder">File</div>{/if}<strong>
                {asset.original_file_name}
              </strong><small>
                {Math.ceil(asset.file_size_bytes / 1024)} KB · {asset.used_by
                  .length
                  ? `Used by ${asset.used_by.join(', ')}`
                  : 'No saved page references'}
              </small>{#if picker}<button
                  class="btn btn-sm btn-outline-primary"
                  type="button"
                  on:click={() => chooseImage(asset.url)}
                  disabled={!asset.mime_type?.startsWith('image/') || mediaBusy}
                >
                  Use image
                </button>{:else}<button
                  class="btn btn-sm btn-outline-danger"
                  type="button"
                  disabled={!!asset.used_by.length || mediaBusy}
                  on:click={() => removeAsset(asset)}
                >
                  Delete
                </button>{/if}
            </article>{/each}
        </div>
        {#if !mediaBusy && !filteredAssets.length}<p
            class="text-body-secondary"
          >
            No matching files. Upload an image to add it to the library.
          </p>{/if}
        {#if picker}<form
            class="existing-image mt-4"
            on:submit|preventDefault={() => chooseImage(imagePath)}
          >
            <label class="form-label" for="existing-image">
              Or use an existing image URL
            </label>
            <div class="button-row">
              <input
                id="existing-image"
                class="form-control"
                type="text"
                placeholder="/static/media/image.jpg or https://…"
                bind:value={imagePath}
              /><button
                class="btn btn-outline-primary"
                disabled={!imagePath.trim()}
                type="submit"
              >
                Use URL
              </button>
            </div>
          </form>{/if}
      </div>
    </div>
  {/if}

  {#if createOpen}<div class="modal-backdrop">
      <div
        use:focusDialog
        class="cms-panel cms-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-heading"
        tabindex="-1"
      >
        <h2 id="create-heading">{copyPage ? 'Duplicate page' : 'New page'}</h2>
        <form on:submit|preventDefault={createPage}>
          <fieldset disabled={busy}>
            <label class="form-label mt-3" for="page-label">
              Page name
            </label><input
              id="page-label"
              class="form-control"
              required
              bind:value={pageLabel}
            /><label class="form-label mt-3" for="page-slug">
              URL slug
            </label><input
              id="page-slug"
              class="form-control"
              pattern="[a-z0-9]+(-[a-z0-9]+)*"
              placeholder="Generated from the page name"
              bind:value={pageSlug}
            />
            <p class="small text-body-secondary mt-2">
              The new page starts as a private draft.
            </p>
            {#if error}<p class="text-danger" role="alert">{error}</p>{/if}
            <div class="button-row mt-4">
              <button class="btn btn-primary" type="submit">
                {busy ? 'Creating…' : 'Create page'}
              </button><button
                class="btn btn-outline-secondary"
                type="button"
                on:click={() => (createOpen = false)}
              >
                Cancel
              </button>
            </div>
          </fieldset>
        </form>
      </div>
    </div>{/if}
  {#if previewOpen}<div class="modal-backdrop">
      <div
        use:focusDialog
        class="cms-panel preview-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Page preview"
        tabindex="-1"
      >
        <div class="panel-heading">
          <div>
            <h2>Page preview</h2>
            <p class="small text-body-secondary mb-0">
              Current draft · public page renderer · buttons are inactive here
            </p>
          </div>
          <div class="button-row">
            {#each [['100%', 'Desktop'], ['820px', 'Tablet'], ['390px', 'Phone']] as [width, label]}<button
                class="btn btn-sm"
                class:btn-primary={previewWidth === width}
                class:btn-outline-secondary={previewWidth !== width}
                type="button"
                on:click={() => (previewWidth = width)}
              >
                {label}
              </button>{/each}<button
              class="btn btn-outline-secondary"
              type="button"
              on:click={() => (previewOpen = false)}
            >
              Close
            </button>
          </div>
        </div>
        {#if previewBusy}<p role="status">Preparing preview…</p>{:else}<div
            class="preview-stage"
          >
            <iframe
              title="Public page content preview"
              srcdoc={previewHtml}
              sandbox="allow-same-origin"
              style={`width:${previewWidth};max-width:100%`}
            ></iframe>
          </div>{/if}
      </div>
    </div>{/if}
</div>

<style>
  .cms-workspace {
    padding: 1.5rem 0 4rem;
  }
  .cms-heading {
    margin-bottom: 1.5rem;
  }
  .cms-heading h1 {
    font-size: 2rem;
    letter-spacing: -0.035em;
  }
  .eyebrow {
    font-size: 0.72rem;
    font-weight: 700;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: #a63337;
    margin-bottom: 0.4rem;
  }
  .cms-tabs {
    display: flex;
    gap: 1.5rem;
    border-bottom: 1px solid var(--app-border);
    margin-bottom: 1.5rem;
  }
  .cms-tabs button {
    background: none;
    border: 0;
    border-bottom: 3px solid transparent;
    color: var(--app-muted);
    padding: 0.75rem 0.1rem;
    font-weight: 600;
  }
  .cms-tabs button.active {
    border-color: #a63337;
    color: var(--app-text);
  }
  .cms-columns {
    display: grid;
    grid-template-columns: 260px minmax(0, 1fr);
    gap: 1.5rem;
    align-items: start;
  }
  .cms-editor {
    min-width: 0;
  }
  .cms-panel {
    background: var(--app-surface);
    border: 1px solid var(--app-border);
    border-radius: 0.65rem;
    padding: 1.25rem;
    min-width: 0;
  }
  .panel-heading,
  .editor-heading,
  .layout-toolbar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 1rem;
    margin-bottom: 1rem;
  }
  h2 {
    font-size: 1.2rem;
    margin: 0;
  }
  h3 {
    font-size: 1rem;
    margin: 0;
  }
  h2 small {
    color: var(--app-muted);
    font-size: 0.8rem;
  }
  .button-row {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.5rem;
  }
  .pages-panel {
    position: sticky;
    top: 5rem;
  }
  .page-list {
    display: grid;
    gap: 0.5rem;
  }
  .page-list button {
    display: grid;
    text-align: left;
    gap: 0.15rem;
    background: transparent;
    color: var(--app-text);
    border: 1px solid transparent;
    border-radius: 0.4rem;
    padding: 0.7rem;
    overflow-wrap: anywhere;
  }
  .page-list button.selected {
    border-color: #a63337;
    background: rgba(166, 51, 55, 0.06);
  }
  .page-list span,
  .page-list small {
    font-size: 0.75rem;
    color: var(--app-muted);
  }
  .publishing-status {
    color: var(--app-muted);
    font-size: 0.85rem;
    margin-bottom: 1rem;
  }
  .settings {
    margin-bottom: 1.5rem;
  }
  .settings-body {
    margin-top: 1rem;
  }
  summary {
    cursor: pointer;
    font-weight: 600;
  }
  fieldset {
    min-width: 0;
    border: 0;
    padding: 0;
    margin: 0;
  }
  .card-attributes {
    scroll-margin-top: 7rem;
  }
  .empty-state {
    text-align: center;
    padding: 3rem 1rem;
  }
  .navigation-row {
    display: flex;
    justify-content: space-between;
    gap: 1.5rem;
    padding: 1rem 0;
    border-bottom: 1px solid var(--app-border);
  }
  .navigation-row > div:first-child {
    min-width: 0;
    flex: 1;
  }
  .navigation-fields {
    display: grid;
    grid-template-columns: minmax(160px, 0.65fr) minmax(350px, 1.5fr);
    align-items: start;
    gap: 0.75rem;
  }
  .navigation-label .form-label {
    font-size: 0.72rem;
    margin: 0;
  }
  .navigation-label {
    display: grid;
    gap: 0.35rem;
  }
  .navigation-row > .button-row {
    align-self: center;
  }
  .navigation-row label {
    white-space: nowrap;
  }
  .modal-backdrop {
    position: fixed;
    inset: 0;
    background: rgba(9, 17, 29, 0.7);
    z-index: 1060;
    padding: 1.5rem;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .cms-modal {
    width: 100%;
    max-width: 42rem;
    max-height: 90vh;
    overflow: auto;
    box-shadow: 0 1rem 3rem #0004;
  }
  .media-panel.cms-modal {
    max-width: 65rem;
  }
  .asset-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
    gap: 1rem;
  }
  .asset-card {
    display: grid;
    align-content: start;
    gap: 0.65rem;
    border: 1px solid var(--app-border);
    padding: 0.8rem;
    border-radius: 0.5rem;
    min-width: 0;
  }
  .asset-card img,
  .file-placeholder {
    width: 100%;
    height: 130px;
    object-fit: contain;
    background: #edf0f2;
  }
  .asset-card strong {
    font-size: 0.85rem;
    overflow-wrap: anywhere;
  }
  .asset-card small {
    color: var(--app-muted);
    font-size: 0.75rem;
  }
  .existing-image input {
    flex: 1;
    min-width: 150px;
  }
  .preview-modal {
    width: 100%;
    max-width: 1440px;
    height: 94vh;
    display: flex;
    flex-direction: column;
  }
  .preview-stage {
    overflow: auto;
    flex: 1;
    text-align: center;
    background: #e4e7eb;
    padding: 1rem;
  }
  .preview-stage iframe {
    background: white;
    height: 100%;
    border: 0;
    text-align: left;
  }
  @media (max-width: 900px) {
    .cms-columns {
      grid-template-columns: 1fr;
    }
    .pages-panel {
      position: static;
    }
    .page-list {
      grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
    }
    .navigation-row {
      flex-direction: column;
    }
    .navigation-fields {
      grid-template-columns: 1fr;
    }
    .navigation-row > .button-row {
      align-self: start;
    }
    .modal-backdrop {
      padding: 0.5rem;
    }
  }
</style>
