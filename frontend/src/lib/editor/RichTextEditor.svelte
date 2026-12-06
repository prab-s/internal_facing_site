<script>
  import { createEventDispatcher, onMount } from 'svelte';
  import '../../../../customer_facing/app/static/css/rich-text.css';
  import {
    TEXT_STYLES,
    TEXT_STYLE_GROUPS,
    TEXT_SIZES,
    LINE_SPACINGS,
    applyTextStyle,
    applyLineSpacing,
  } from './richTextStyles.js';
  import { readTextSelection } from './richTextSelection.js';

  export let value = '';
  export let id = '';
  export let rows = 4;
  export let basic = false;

  let editor;
  let selectionState = {};

  function hydrateSelection() {
    const next = readTextSelection(editor);
    if (next) {
      selectionState = next;
      if (next.color) color = next.color;
    }
  }
  let color = '#732323';
  let lastHtml = '';
  let savedRange;
  let formattingOpen = false;
  let showHtml = false;
  const dispatch = createEventDispatcher();

  const fontOptions = [
    { value: 'Arial', label: 'Arial' },
    { value: 'Georgia', label: 'Georgia' },
    { value: 'Helvetica', label: 'Helvetica' },
    { value: 'Tahoma', label: 'Tahoma' },
    { value: 'Times New Roman', label: 'Times New Roman' },
    { value: 'Verdana', label: 'Verdana' },
  ];

  function syncEditor() {
    if (!editor) return;
    const nextHtml = value || '';
    if (nextHtml !== lastHtml) {
      editor.innerHTML = nextHtml;
      lastHtml = nextHtml;
    }
  }

  function updateValue() {
    if (!editor) return;
    value = editor.innerHTML;
    lastHtml = value;
    dispatch('value', value);
    hydrateSelection();
  }

  function saveSelection() {
    const selection = window.getSelection();
    if (selection?.rangeCount && editor?.contains(selection.anchorNode)) {
      savedRange = selection.getRangeAt(0).cloneRange();
      hydrateSelection();
    }
  }

  function restoreSelection() {
    if (!savedRange || !editor) return;
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(savedRange);
  }

  function command(name, commandValue = null) {
    editor?.focus();
    document.execCommand(name, false, commandValue);
    if (name === 'indent' || name === 'outdent') {
      // Native indentation uses margin shorthand, which the HTML sanitizer
      // removes. Persist an explicit allowed margin instead.
      editor?.querySelectorAll('blockquote').forEach((block) => {
        const left = block.style.marginLeft || '40px';
        block.style.removeProperty('margin');
        block.style.marginLeft = left;
      });
    }
    updateValue();
    saveSelection();
  }

  function paragraphCommand(name) {
    editor?.focus();
    restoreSelection();
    command(name);
  }

  function applyInlineStyle(property, value) {
    editor?.focus();
    restoreSelection();
    const selection = window.getSelection();
    if (property === 'lineHeight') {
      if (applyLineSpacing(editor, value)) {
        updateValue();
        saveSelection();
      }
      return;
    }
    if (
      !selection?.rangeCount ||
      selection.isCollapsed ||
      !editor?.contains(selection.anchorNode)
    )
      return;
    const span = document.createElement('span');
    span.style[property] = value;
    span.appendChild(selection.getRangeAt(0).extractContents());
    selection.getRangeAt(0).insertNode(span);
    const range = document.createRange();
    range.selectNodeContents(span);
    selection.removeAllRanges();
    selection.addRange(range);
    updateValue();
    saveSelection();
  }

  function chooseTextStyle(event) {
    const id = event.currentTarget.value;
    editor?.focus();
    restoreSelection();
    if (applyTextStyle(editor, id)) {
      updateValue();
      saveSelection();
    }
  }

  function createLink() {
    editor?.focus();
    restoreSelection();
    const url = window.prompt('Link URL');
    if (url) command('createLink', url);
  }

  function insertImage() {
    editor?.focus();
    restoreSelection();
    const url = window.prompt('Image URL');
    if (url) command('insertImage', url);
  }

  function chooseColor(event) {
    color = event.currentTarget.value;
    editor?.focus();
    restoreSelection();
    command('foreColor', color);
  }

  function chooseFont(event) {
    const font = event.currentTarget.value;
    if (!font) return;
    editor?.focus();
    restoreSelection();
    command('fontName', font);
    hydrateSelection();
  }

  function removeHardBreaks() {
    const nextValue = (value || '').replace(/<br\s*\/?>(\r?\n)?/gi, ' ');
    if (nextValue === value) return;
    value = nextValue;
    lastHtml = nextValue;
    if (editor) editor.innerHTML = nextValue;
    dispatch('value', nextValue);
  }

  onMount(() => {
    syncEditor();
    // selectionchange covers mouse, keyboard, touch, and programmatic selections.
    const selectionChanged = () => {
      const selection = window.getSelection();
      if (
        editor?.contains(selection?.anchorNode) &&
        editor.contains(selection?.focusNode)
      )
        saveSelection();
      else if (!editor?.parentElement?.contains(document.activeElement))
        selectionState = {};
    };
    document.addEventListener('selectionchange', selectionChanged);
    return () =>
      document.removeEventListener('selectionchange', selectionChanged);
  });

  $: syncEditor();
  $: paragraphCount = (value.match(/<(p|div|h[1-6]|li|blockquote)\b/gi) || [])
    .length;
  $: hardBreakCount = (value.match(/<br\s*\/?\s*>/gi) || []).length;
</script>

<div class="rich-text-editor">
  <div
    class="rich-text-editor__toolbar"
    role="toolbar"
    aria-label="Text formatting"
  >
    <div class="toolbar-section" role="group" aria-label="Text format">
      <span class="toolbar-section-label">Text</span>
      <div class="toolbar-section-controls">
        <div
          class="btn-group btn-group-sm"
          role="group"
          aria-label="Character formatting"
        >
          <button
            class="btn btn-outline-secondary"
            type="button"
            title="Bold"
            aria-label="Bold"
            class:active={selectionState.bold === true}
            aria-pressed={selectionState.bold ?? false}
            on:mousedown|preventDefault={saveSelection}
            on:click={() => paragraphCommand('bold')}
          >
            <strong>B</strong>
          </button>
          <button
            class="btn btn-outline-secondary"
            type="button"
            title="Italic"
            aria-label="Italic"
            class:active={selectionState.italic === true}
            aria-pressed={selectionState.italic ?? false}
            on:mousedown|preventDefault={saveSelection}
            on:click={() => paragraphCommand('italic')}
          >
            <em>I</em>
          </button>
          <button
            class="btn btn-outline-secondary"
            type="button"
            title="Underline"
            aria-label="Underline"
            class:active={selectionState.underline === true}
            aria-pressed={selectionState.underline ?? false}
            on:mousedown|preventDefault={saveSelection}
            on:click={() => paragraphCommand('underline')}
          >
            <u>U</u>
          </button>
          <button
            class="btn btn-outline-secondary"
            type="button"
            title="Strikethrough"
            aria-label="Strikethrough"
            class:active={selectionState.strikeThrough === true}
            aria-pressed={selectionState.strikeThrough ?? false}
            on:mousedown|preventDefault={saveSelection}
            on:click={() => paragraphCommand('strikeThrough')}
          >
            S̶
          </button>
        </div>
        <select
          class="form-select form-select-sm rich-text-editor__style"
          aria-label="Text style"
          value={selectionState.textStyle || ''}
          on:pointerdown={saveSelection}
          on:focus={saveSelection}
          on:change={chooseTextStyle}
        >
          <option value="" disabled>-- Text style --</option>
          {#each TEXT_STYLE_GROUPS as group}
            <optgroup label={group}>
              {#each TEXT_STYLES.filter((style) => style.group === group) as style}
                <option value={style.id} title={style.description}>
                  {style.label}
                </option>
              {/each}
            </optgroup>
          {/each}
        </select>
      </div>
    </div>
    <div class="toolbar-section" role="group" aria-label="Lists">
      <span class="toolbar-section-label">Lists</span>
      <div class="btn-group btn-group-sm" role="group" aria-label="List type">
        <button
          class="btn btn-outline-secondary"
          type="button"
          title="Bulleted list"
          aria-label="Bulleted list"
          class:active={selectionState.insertUnorderedList === true}
          aria-pressed={selectionState.insertUnorderedList ?? false}
          on:mousedown|preventDefault={saveSelection}
          on:click={() => paragraphCommand('insertUnorderedList')}
        >
          •
        </button>
        <button
          class="btn btn-outline-secondary"
          type="button"
          title="Numbered list"
          aria-label="Numbered list"
          class:active={selectionState.insertOrderedList === true}
          aria-pressed={selectionState.insertOrderedList ?? false}
          on:mousedown|preventDefault={saveSelection}
          on:click={() => paragraphCommand('insertOrderedList')}
        >
          1.
        </button>
      </div>
    </div>
    {#if basic}
      <div
        class="toolbar-section"
        role="group"
        aria-label="Paragraph formatting"
      >
        <span class="toolbar-section-label">Paragraph</span>
        <div class="toolbar-section-controls">
          <div
            class="btn-group btn-group-sm"
            role="group"
            aria-label="Indentation"
          >
            <button
              class="btn btn-outline-secondary"
              type="button"
              title="Decrease indent"
              aria-label="Decrease indent"
              on:mousedown|preventDefault={saveSelection}
              on:click={() => paragraphCommand('outdent')}
            >
              ⇤
            </button>
            <button
              class="btn btn-outline-secondary"
              type="button"
              title="Increase indent"
              aria-label="Increase indent"
              on:mousedown|preventDefault={saveSelection}
              on:click={() => paragraphCommand('indent')}
            >
              ⇥
            </button>
          </div>
          <select
            class="form-select form-select-sm rich-text-editor__format"
            aria-label="Text alignment"
            value={selectionState.alignment || ''}
            on:pointerdown={saveSelection}
            on:focus={saveSelection}
            on:change={(event) => {
              if (event.currentTarget.value)
                paragraphCommand(event.currentTarget.value);
              hydrateSelection();
            }}
          >
            <option value="" disabled>
              -- Alignment --
            </option>{#each [{ label: 'Left', command: 'justifyLeft' }, { label: 'Center', command: 'justifyCenter' }, { label: 'Right', command: 'justifyRight' }, { label: 'Justified', command: 'justifyFull' }] as alignment}<option
                value={alignment.command}
              >
                {alignment.label}
              </option>{/each}
          </select>
        </div>
      </div>
    {/if}
    <div class="toolbar-section" role="group" aria-label="Links and colour">
      <span class="toolbar-section-label">
        {basic ? 'Links & colour' : 'Links'}
      </span>
      <div class="toolbar-section-controls">
        <button
          class="btn btn-sm btn-outline-secondary"
          type="button"
          title="Add link"
          aria-label="Add link"
          class:active={selectionState.link === true}
          aria-pressed={selectionState.link ?? false}
          on:mousedown|preventDefault={createLink}
        >
          Link
        </button>
        {#if basic}<label
            class="btn btn-sm btn-outline-secondary mb-0"
            title="Select text, then choose its foreground colour"
          >
            Text colour <input
              class="rich-text-editor__color"
              type="color"
              aria-label="Text colour"
              bind:value={color}
              on:pointerdown={saveSelection}
              on:focus={saveSelection}
              on:input={chooseColor}
              on:change={chooseColor}
            />
          </label>{/if}
      </div>
    </div>
    <div
      class="toolbar-section"
      role="group"
      aria-label={basic ? 'Clear formatting' : 'Additional formatting'}
    >
      <span class="toolbar-section-label">{basic ? 'Reset' : 'More'}</span>
      {#if basic}<button
          class="btn btn-sm btn-outline-secondary"
          type="button"
          on:mousedown|preventDefault={saveSelection}
          on:click={() => paragraphCommand('removeFormat')}
        >
          Clear formatting
        </button>
      {:else}<button
          class="btn btn-sm btn-outline-secondary"
          type="button"
          aria-expanded={formattingOpen}
          on:click={() => (formattingOpen = !formattingOpen)}
        >
          {formattingOpen ? 'Hide formatting' : 'Format text'}
        </button>{/if}
    </div>
    <slot name="toolbar-end"></slot>
  </div>
  {#if formattingOpen}
    <div
      class="rich-text-editor__format-panel"
      aria-label="More text formatting"
    >
      <div class="toolbar-section" role="group" aria-label="Font and style">
        <span class="toolbar-section-label">Font & style</span>
        <div class="toolbar-section-controls">
          <select
            class="form-select form-select-sm rich-text-editor__font"
            aria-label="Font"
            value={fontOptions.find(
              (font) =>
                font.value.toLowerCase() === selectionState.font?.toLowerCase(),
            )?.value || ''}
            on:mousedown={saveSelection}
            on:change={chooseFont}
          >
            <option value="">Font</option>{#each fontOptions as font}<option
                value={font.value}
                style={`font-family: ${font.value}`}
              >
                {font.label}
              </option>{/each}
          </select>

          <select
            class="form-select form-select-sm rich-text-editor__compact"
            aria-label="Font size"
            value={selectionState.fontSize || ''}
            on:pointerdown={saveSelection}
            on:focus={saveSelection}
            on:change={(event) => {
              if (event.currentTarget.value)
                applyInlineStyle('fontSize', event.currentTarget.value);
              hydrateSelection();
            }}
          >
            <option value="" disabled>-- Size --</option>
            {#if selectionState.fontSize && !TEXT_SIZES.some((size) => size.value === selectionState.fontSize)}
              <option value={selectionState.fontSize}>
                {Math.round(parseFloat(selectionState.fontSize) * 16 * 100) /
                  100} px (custom)
              </option>
            {/if}
            {#each TEXT_SIZES as size}<option value={size.value}>
                {size.label}
              </option>{/each}
          </select>
        </div>
      </div>
      <div class="toolbar-section" role="group" aria-label="Paragraph">
        <span class="toolbar-section-label">Paragraph</span>
        <div class="toolbar-section-controls">
          <select
            class="form-select form-select-sm rich-text-editor__compact"
            aria-label="Line spacing"
            value={selectionState.lineHeight || ''}
            on:pointerdown={saveSelection}
            on:focus={saveSelection}
            on:change={(event) => {
              if (event.currentTarget.value)
                applyInlineStyle('lineHeight', event.currentTarget.value);
              hydrateSelection();
            }}
          >
            <option value="" disabled>-- Spacing --</option>
            {#if selectionState.lineHeight && !LINE_SPACINGS.some((spacing) => spacing.value === selectionState.lineHeight)}
              <option value={selectionState.lineHeight}>
                {selectionState.lineHeight}× (custom)
              </option>
            {/if}
            {#each LINE_SPACINGS as spacing}<option value={spacing.value}>
                {spacing.label}
              </option>{/each}
          </select>
          <div
            class="btn-group btn-group-sm"
            role="group"
            aria-label="More paragraph formatting"
          >
            <button
              class="btn btn-outline-secondary"
              type="button"
              title="Decrease indent"
              on:mousedown|preventDefault={() => command('outdent')}
            >
              ⇤
            </button><button
              class="btn btn-outline-secondary"
              type="button"
              title="Increase indent"
              on:mousedown|preventDefault={() => command('indent')}
            >
              ⇥
            </button>
          </div>
        </div>
      </div>
      <div class="toolbar-section" role="group" aria-label="Image & colour">
        <span class="toolbar-section-label">Image & colour</span>
        <div class="toolbar-section-controls">
          <button
            class="btn btn-sm btn-outline-secondary"
            type="button"
            on:mousedown|preventDefault={insertImage}
          >
            Image
          </button>
          <label
            class="btn btn-sm btn-outline-secondary mb-0"
            title="Text colour"
          >
            <span aria-hidden="true">A</span><input
              class="rich-text-editor__color"
              type="color"
              aria-label="Text colour"
              bind:value={color}
              on:mousedown={saveSelection}
              on:change={chooseColor}
            />
          </label>
        </div>
      </div>
      <div class="toolbar-section" role="group" aria-label="Reset">
        <span class="toolbar-section-label">Reset</span>
        <div class="toolbar-section-controls">
          <button
            class="btn btn-sm btn-outline-secondary"
            type="button"
            on:mousedown|preventDefault={() => command('removeFormat')}
          >
            Clear formatting
          </button>
          {#if hardBreakCount}<button
              class="btn btn-sm btn-outline-secondary"
              type="button"
              on:click={removeHardBreaks}
            >
              Remove hard breaks
            </button>{/if}
        </div>
      </div>
      <div class="rich-text-editor__structure">
        {paragraphCount || 1} paragraph{paragraphCount === 1 ? '' : 's'} · {hardBreakCount}
        hard line break{hardBreakCount === 1 ? '' : 's'}<span>
          Soft wrapping changes with card width and is not saved.
        </span><button
          class="btn btn-link btn-sm p-0"
          type="button"
          on:click={() => (showHtml = !showHtml)}
        >
          {showHtml ? 'Hide HTML' : 'Show HTML'}
        </button>
      </div>
      {#if showHtml}<textarea
          class="form-control form-control-sm rich-text-editor__html"
          rows="4"
          readonly
          {value}></textarea>{/if}
    </div>
  {/if}
  <div
    class="form-control rich-text-editor__surface"
    class:rich-text-editor__surface--short={rows <= 3}
    {id}
    contenteditable="true"
    role="textbox"
    tabindex="0"
    aria-multiline="true"
    aria-label="Rich text"
    bind:this={editor}
    on:input={updateValue}
    on:blur={updateValue}
    on:mouseup={saveSelection}
    on:keyup={saveSelection}
  ></div>
</div>

<style>
  .toolbar-section .btn.active {
    color: var(--bs-body-bg, #fff);
    background: var(--bs-body-color, #172636);
    border-color: var(--bs-body-color, #172636);
  }
  .toolbar-section .btn[aria-pressed='mixed'] {
    background: var(--bs-secondary-bg, #e9ecef);
    box-shadow: inset 0 -3px 0 var(--bs-secondary-color, #6c757d);
  }
  .rich-text-editor__surface {
    min-height: 8rem;
    white-space: normal;
    overflow-wrap: anywhere;
  }

  .rich-text-editor__toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: stretch;
    gap: 0.5rem;
    padding: 0.55rem;
    border: 1px solid var(--app-border, var(--bs-border-color));
    border-radius: 0.5rem;
    background: var(--app-surface-soft, var(--bs-tertiary-bg));
    margin-bottom: 0.65rem;
  }

  .toolbar-section {
    display: flex;
    flex-direction: column;
    align-items: start;
    justify-content: space-between;
    gap: 0.35rem;
    padding: 0.4rem 0.5rem;
    border: 1px solid var(--app-border, var(--bs-border-color));
    border-radius: 0.35rem;
    background: var(--app-surface, var(--bs-body-bg));
  }
  .toolbar-section-label {
    color: var(--app-muted, var(--bs-secondary-color));
    font-size: 0.6rem;
    line-height: 1.2;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.06em;
  }
  .toolbar-section-controls {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.35rem;
  }
  .toolbar-section :global(.btn),
  .toolbar-section :global(.form-select) {
    min-height: 31px;
  }
  @media (max-width: 600px) {
    .rich-text-editor__toolbar {
      padding: 0.4rem;
      gap: 0.4rem;
    }
    .toolbar-section {
      max-width: 100%;
    }
    .toolbar-section-controls {
      max-width: 100%;
    }
  }

  .rich-text-editor__format-panel {
    align-items: center;
    background: var(--bs-tertiary-bg);
    border: 1px solid var(--bs-border-color);
    border-radius: 0.375rem;
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
    margin: -0.1rem 0 0.5rem;
    padding: 0.5rem;
  }

  .rich-text-editor__structure {
    color: var(--bs-secondary-color);
    display: flex;
    flex-basis: 100%;
    flex-wrap: wrap;
    font-size: 0.75rem;
    gap: 0.35rem;
    margin-top: 0.15rem;
  }

  .rich-text-editor__structure span {
    flex-basis: 100%;
  }
  .rich-text-editor__html {
    flex-basis: 100%;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  }

  .rich-text-editor__toolbar :global(.btn-group) {
    display: flex;
    flex-wrap: wrap;
  }

  .rich-text-editor__toolbar :global(.btn),
  .rich-text-editor__toolbar :global(.form-select),
  .rich-text-editor__toolbar :global(label.btn) {
    flex: 0 0 auto;
  }

  .rich-text-editor__style {
    width: 10.25rem;
    max-width: 100%;
  }

  .rich-text-editor__font {
    width: 9.5rem;
  }

  .rich-text-editor__format {
    width: 8rem;
  }
  .rich-text-editor__compact {
    width: 6.3rem;
  }

  .rich-text-editor__surface--short {
    min-height: 6rem;
  }

  .rich-text-editor__surface :global(p:first-child) {
    margin-top: 0;
  }

  .rich-text-editor__surface :global(p:last-child) {
    margin-bottom: 0;
  }

  .rich-text-editor__color {
    width: 1.25rem;
    height: 1.25rem;
    padding: 0;
    border: 0;
    vertical-align: middle;
  }
</style>
