<script>
  import { createEventDispatcher } from 'svelte';
  import RichTextEditor from './RichTextEditor.svelte';
  import ActionEditor from './ActionEditor.svelte';
  import { CARD_SIZES, cardFootprint } from './cmsPageLayout.js';
  export let card;
  export let pages = [];
  const dispatch = createEventDispatcher();
  const update = (key, value) => dispatch('change', { ...card, [key]: value });
  $: footprint = cardFootprint(card);
  function resize(dimension, value) {
    const dimensions = { ...cardFootprint(card), [dimension]: Number(value) };
    const size = Object.entries(CARD_SIZES).find(
      ([, candidate]) =>
        candidate.width === dimensions.width &&
        candidate.height === dimensions.height,
    )?.[0];
    if (size) update('size', size);
  }
  const imageUrl = (url) =>
    url?.replace(/^\/(?:static\/)?media\//, '/api/cms/preview-media/');
  const options = [
    { key: 'actionEnabled', field: 'actionLabel', label: 'Button' },
  ];
  const enabled = (item, key, field) => item[key] ?? !!item[field]?.trim();
</script>

<div class="card-editor">
  <section
    class="attribute-group content-group"
    aria-labelledby={`content-heading-${card.id}`}
  >
    <h4 id={`content-heading-${card.id}`}>Card content</h4>
    <p class="group-help">
      The opening text also labels this card in the page layout.
    </p>
    <RichTextEditor
      basic
      value={card.content || ''}
      on:value={(e) => update('content', e.detail)}
    />
  </section>

  <section class="attribute-group" aria-labelledby={`image-heading-${card.id}`}>
    <h4 id={`image-heading-${card.id}`}>Image</h4>
    <div class="image-tools">
      {#if card.image}<img
          src={imageUrl(card.image)}
          alt={card.imageAlt || ''}
        />{/if}
      <div class="image-buttons">
        <button
          class="btn btn-sm btn-outline-primary"
          type="button"
          on:click={() => dispatch('image')}
        >
          {card.image ? 'Replace image' : 'Choose image'}
        </button>
        {#if card.image}<button
            class="btn btn-sm btn-outline-secondary"
            type="button"
            on:click={() => update('image', '')}
          >
            Remove image
          </button>{/if}
      </div>
    </div>
    {#if card.image}<div class="image-fields">
        <div>
          <label class="form-label" for={`alt-${card.id}`}>
            Image description (alt text)
          </label><input
            id={`alt-${card.id}`}
            class="form-control"
            value={card.imageAlt || ''}
            on:input={(e) => update('imageAlt', e.currentTarget.value)}
          />
        </div>
        <div>
          <label class="form-label" for={`caption-${card.id}`}>
            Image caption
          </label><input
            id={`caption-${card.id}`}
            class="form-control"
            value={card.imageCaption || ''}
            on:input={(e) => update('imageCaption', e.currentTarget.value)}
          />
        </div>
      </div>{/if}
  </section>

  <section
    class="attribute-group optional-elements"
    aria-labelledby={`optional-heading-${card.id}`}
  >
    <h4 id={`optional-heading-${card.id}`}>Optional elements</h4>
    <div class="option-checkboxes">
      {#each options as option}<label>
          <input
            type="checkbox"
            checked={enabled(card, option.key, option.field)}
            on:change={(e) => update(option.key, e.currentTarget.checked)}
          />
          {option.label}
        </label>{/each}
    </div>
  </section>

  <section
    class="attribute-group"
    aria-labelledby={`appearance-heading-${card.id}`}
  >
    <h4 id={`appearance-heading-${card.id}`}>Card appearance</h4>
    <div class="card-dimensions">
      {#each [{ key: 'width', label: 'Width', unit: 'column' }, { key: 'height', label: 'Height', unit: 'row' }] as dimension}
        <div>
          <label class="form-label" for={`${dimension.key}-${card.id}`}>
            {dimension.label}
          </label>
          <select
            id={`${dimension.key}-${card.id}`}
            class="form-select"
            value={footprint[dimension.key]}
            on:change={(e) => resize(dimension.key, e.currentTarget.value)}
          >
            {#each [1, 2, 3, 4] as count}
              <option value={count}>
                {count}
                {dimension.unit}{count === 1 ? '' : 's'}
              </option>
            {/each}
          </select>
        </div>
      {/each}
    </div>
    <p class="group-help mt-2">
      Larger cards span page rows and columns. If the space is occupied, clear
      rows are inserted below.
    </p>
    <label class="surface-checkbox">
      <input
        type="checkbox"
        checked={card.surfaceEnabled !== false}
        on:change={(e) => update('surfaceEnabled', e.currentTarget.checked)}
      /> Card background and border
    </label>
  </section>

  {#each [{ key: 'action', flag: 'actionEnabled', title: 'Button', label: 'Button label' }] as button}
    {#if enabled(card, button.flag, `${button.key}Label`)}
      <section
        class="attribute-group"
        aria-labelledby={`${button.key}-heading-${card.id}`}
      >
        <h4 id={`${button.key}-heading-${card.id}`}>{button.title}</h4>
        <label class="form-label" for={`${button.key}-${card.id}`}>
          {button.label}
        </label>
        <input
          id={`${button.key}-${card.id}`}
          class="form-control"
          value={card[`${button.key}Label`] || ''}
          on:input={(e) => update(`${button.key}Label`, e.currentTarget.value)}
        />
        <ActionEditor
          {pages}
          horizontal
          id={`card-${card.id}-${button.key}`}
          value={card[button.key]}
          label={`${button.title} destination`}
          on:change={(e) => update(button.key, e.detail)}
        />
      </section>
    {/if}
  {/each}
</div>

<style>
  .card-editor {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    align-items: stretch;
    gap: 1rem;
  }
  .card-dimensions {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.75rem;
  }
  .content-group {
    grid-column: 1 / -1;
  }
  .attribute-group :global(.action-editor) {
    margin-top: 0.75rem;
  }
  .surface-checkbox {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    font-size: 0.85rem;
  }
  .attribute-group {
    margin: 0;
    padding: 1.1rem;
    border: 1px solid var(--app-border);
    border-radius: 0.5rem;
    background: var(--app-surface);
    min-width: 0;
  }
  .attribute-group h4 {
    font-size: 0.95rem;
    font-weight: 650;
    margin-bottom: 0.75rem;
  }
  .optional-elements {
    background: var(--app-surface-soft);
  }
  .group-help {
    font-size: 0.8rem;
    color: var(--app-muted);
    margin-bottom: 0.75rem;
  }
  .option-checkboxes,
  .image-buttons {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.75rem 1.5rem;
  }
  .option-checkboxes label {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    font-size: 0.85rem;
    cursor: pointer;
  }
  .image-tools {
    display: flex;
    align-items: center;
    gap: 1rem;
    flex-wrap: wrap;
  }
  .image-tools img {
    width: 100px;
    height: 75px;
    object-fit: contain;
    border: 1px solid var(--app-border);
    border-radius: 0.35rem;
  }
  .image-fields {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 1rem;
    margin-top: 1rem;
  }
  @media (max-width: 767px) {
    .card-editor {
      grid-template-columns: 1fr;
    }
    .image-fields {
      grid-template-columns: 1fr;
    }
  }
</style>
