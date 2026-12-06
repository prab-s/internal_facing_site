<script>
  import { createEventDispatcher } from 'svelte';

  export let value = null;
  export let label = 'Action';
  export let compact = false;
  export let horizontal = false;
  export let id = '';
  export let pages = [];

  const dispatch = createEventDispatcher();
  const actionTypes = [
    { value: 'none', label: 'No action' },
    { value: 'page', label: 'Page' },
    { value: 'modal', label: 'Open Inquiries Modal' },
    { value: 'external_url', label: 'Open external URL' },
    { value: 'email', label: 'Email address' },
  ];

  $: action =
    value?.type === 'event'
      ? { type: 'none' }
      : { type: 'none', ...(value || {}) };
  $: pageChoices = pages.filter(
    (page) =>
      page.content_type !== 'component' && page.slug !== 'enquiries-modal',
  );
  $: controlId =
    id || `${label.replace(/[^a-z0-9]/gi, '-').toLowerCase()}-type`;

  function update(field, nextValue) {
    const next = { ...action, [field]: nextValue };
    delete next.contextFields;
    if (field === 'type') {
      if (nextValue === 'modal') next.target = 'quoteRequestModal';
      else if (nextValue === 'page')
        next.target = pageChoices.length ? `/${pageChoices[0].slug}` : '';
      else if (nextValue === 'email') next.target = 'mailto:';
      else if (nextValue === 'none') delete next.target;
      else if (nextValue === 'external_url') next.target = 'https://';
    }
    dispatch('change', { ...next });
  }
</script>

<div
  class:action-editor-compact={compact}
  class:action-editor-horizontal={horizontal}
  class="action-editor"
>
  <label class="form-label" for={controlId}>{label}</label>
  <select
    id={controlId}
    class="form-select form-select-sm"
    value={action.type}
    on:change={(event) => update('type', event.currentTarget.value)}
  >
    {#each actionTypes as type}<option value={type.value}>
        {type.label}
      </option>{/each}
  </select>
  {#if action.type === 'page'}
    <select
      class="form-select form-select-sm mt-2"
      value={action.target || ''}
      aria-label={`${label} page`}
      on:change={(event) => update('target', event.currentTarget.value)}
    >
      <option value="" disabled>Choose a page</option>
      {#if action.target && !pageChoices.some((page) => `/${page.slug}` === action.target)}
        <option value={action.target} disabled>
          Unavailable page ({action.target})
        </option>
      {/if}
      {#each pageChoices as page}
        <option value={`/${page.slug}`}>{page.label || page.slug}</option>
      {/each}
    </select>
  {:else if action.type === 'modal'}
    <select
      class="form-select form-select-sm mt-2"
      value={action.defaultType || ''}
      aria-label={`${label} enquiry type`}
      on:change={(event) => update('defaultType', event.currentTarget.value)}
    >
      <option value="">Default enquiry type</option><option value="standard">
        Quote this item
      </option><option value="tailored">Tailored product</option><option
        value="unsure"
      >
        Help me choose
      </option>
    </select>
  {:else if action.type === 'external_url' || action.type === 'email'}
    <input
      class="form-control form-control-sm mt-2"
      value={action.target || ''}
      placeholder={action.type === 'email'
        ? 'mailto:team@example.com'
        : 'https://example.com'}
      aria-label={`${label} target`}
      on:input={(event) => update('target', event.currentTarget.value)}
    />
  {/if}
</div>

<style>
  .action-editor {
    margin-top: 0.7rem;
  }
  .action-editor-compact {
    margin-top: 0.45rem;
  }
  .action-editor .form-label {
    font-size: 0.72rem;
    margin-bottom: 0.25rem;
  }
  .action-editor-horizontal {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.35rem 0.75rem;
    margin-top: 0;
    align-items: center;
  }
  .action-editor-horizontal > .form-label {
    grid-column: 1 / -1;
    margin: 0;
  }
  .action-editor-horizontal > .mt-2 {
    margin-top: 0 !important;
  }
  .action-editor-horizontal > select,
  .action-editor-horizontal > input {
    min-width: 0;
  }
  @media (max-width: 767px) {
    .action-editor-horizontal {
      grid-template-columns: 1fr;
    }
  }
</style>
