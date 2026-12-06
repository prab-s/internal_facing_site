<script>
  import { createEventDispatcher } from 'svelte';
  import RichTextEditor from './RichTextEditor.svelte';
  import { groupBounds, groupResizeControls } from './cmsPageLayout.js';
  export let group;
  export let rows = [];
  $: bounds = groupBounds(rows, group);
  const edges = {
    up: { angle: -90, label: 'top', grow: '↑', shrink: '↓' },
    right: { angle: 0, label: 'right', grow: '→', shrink: '←' },
    down: { angle: 90, label: 'bottom', grow: '↓', shrink: '↑' },
    left: { angle: 180, label: 'left', grow: '←', shrink: '→' },
  };
  // Native buttons retain keyboard interaction; clipping gives each ring sector
  // its own visible and clickable area, including at responsive sizes.
  function sector(direction, grow) {
    const { angle } = edges[direction],
      outer = grow ? 49 : 31,
      inner = grow ? 35 : 13;
    const point = (radius, degrees) => {
      const radians = (degrees * Math.PI) / 180;
      return `${50 + radius * Math.cos(radians)}% ${50 + radius * Math.sin(radians)}%`;
    };
    const angles = Array.from(
      { length: 19 },
      (_, i) => angle - 42 + (i * 84) / 18,
    );
    return `polygon(${[...angles.map((degree) => point(outer, degree)), ...angles.toReversed().map((degree) => point(inner, degree))].join(',')})`;
  }
  const iconPosition = (direction, grow) => {
    const radians = (edges[direction].angle * Math.PI) / 180,
      radius = grow ? 42 : 22;
    return `left:${50 + radius * Math.cos(radians)}%;top:${50 + radius * Math.sin(radians)}%`;
  };
  $: resizeControls = groupResizeControls(rows, group.id);
  const dispatch = createEventDispatcher();
  const update = (key, value) => dispatch('change', { ...group, [key]: value });
</script>

<div class="group-editor">
  <section class="group-options">
    <h4>Group size</h4>
    <p class="dimensions">
      {bounds.width} column{bounds.width === 1 ? '' : 's'} wide × {bounds.height}
      row{bounds.height === 1 ? '' : 's'} high
    </p>
    <p>
      Move an edge by one slot. Growing needs clear space; shrinking keeps every
      card inside.
    </p>
    <div class="dial-legend">
      <span class="grow-key">Outer ring · Grow</span><span class="shrink-key">
        Inner circle · Shrink
      </span>
    </div>
    <div
      class="resize-dial"
      role="group"
      aria-label="Resize group one slot at a time"
    >
      {#each resizeControls as control (`${control.grow}-${control.direction}`)}
        <button
          class="dial-sector"
          class:grow-sector={control.grow}
          class:shrink-sector={!control.grow}
          style={`clip-path:${sector(control.direction, control.grow)}`}
          type="button"
          aria-label={`${control.grow ? 'Grow' : 'Shrink'} group ${control.direction}`}
          title={control.error ||
            `${control.grow ? 'Grow' : 'Shrink'} the ${edges[control.direction].label} edge by one slot`}
          disabled={!!control.error}
          on:click={() =>
            dispatch('resize', {
              direction: control.direction,
              grow: control.grow,
            })}
        >
          <span
            aria-hidden="true"
            style={iconPosition(control.direction, control.grow)}
          >
            {edges[control.direction][control.grow ? 'grow' : 'shrink']}
          </span>
        </button>
      {/each}
      <div class="dial-centre" aria-hidden="true">
        <strong>1</strong><span>slot</span>
      </div>
    </div>
  </section>
  <section class="group-options">
    <h4>Group appearance</h4>
    <label>
      <input
        type="checkbox"
        checked={group.surfaceEnabled !== false}
        on:change={(e) => update('surfaceEnabled', e.currentTarget.checked)}
      /> Group background and border
    </label>
    <p>Each card keeps its own background and border setting.</p>
  </section>
  {#each [{ key: 'header', label: 'Header' }, { key: 'footer', label: 'Footer' }] as part}
    <section>
      <h4>{part.label}</h4>
      <label>
        <input
          type="checkbox"
          checked={group[`${part.key}Enabled`]}
          on:change={(e) =>
            update(`${part.key}Enabled`, e.currentTarget.checked)}
        />
        Enable {part.label.toLowerCase()} content
      </label>
      {#if group[`${part.key}Enabled`]}
        <div class="group-rich-text">
          <RichTextEditor
            basic
            id={`group-${group.id}-${part.key}`}
            value={group[part.key] || ''}
            on:value={(e) => update(part.key, e.detail)}
          />
        </div>
      {/if}
    </section>
  {/each}
</div>

<style>
  .group-editor {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 1rem;
    align-items: stretch;
  }
  section {
    padding: 1.1rem;
    border: 1px solid var(--app-border);
    border-radius: 0.5rem;
    background: var(--app-surface);
    min-width: 0;
  }
  h4 {
    font-size: 0.95rem;
    margin-bottom: 0.75rem;
  }
  label {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    font-size: 0.85rem;
  }
  p {
    color: var(--app-muted);
    font-size: 0.8rem;
    margin: 0.6rem 0 0;
  }
  .dimensions {
    font-weight: 600;
    color: var(--app-text);
  }
  .group-rich-text {
    margin-top: 1rem;
  }
  .dial-legend {
    display: flex;
    justify-content: center;
    flex-wrap: wrap;
    gap: 0.4rem 1rem;
    font-size: 0.72rem;
    margin: 1rem 0 0.4rem;
    color: var(--app-muted);
  }
  .dial-legend span {
    display: flex;
    align-items: center;
    gap: 0.35rem;
  }
  .dial-legend span::before {
    content: '';
    width: 0.5rem;
    height: 0.5rem;
    border-radius: 50%;
    background: #df831c;
  }
  .dial-legend .shrink-key::before {
    background: var(--bs-primary, #3774bd);
  }
  .resize-dial {
    position: relative;
    width: min(100%, 17rem);
    aspect-ratio: 1;
    margin: 0.25rem auto 0;
    isolation: isolate;
  }
  .dial-sector {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    border: 0;
    padding: 0;
    cursor: pointer;
    color: var(--app-text);
    transition:
      background-color 120ms ease,
      opacity 120ms ease;
  }
  .grow-sector {
    background: color-mix(in srgb, #df831c 23%, var(--app-surface));
  }
  .shrink-sector {
    background: color-mix(
      in srgb,
      var(--bs-primary, #3774bd) 22%,
      var(--app-surface)
    );
  }
  .dial-sector span {
    position: absolute;
    transform: translate(-50%, -50%);
    font-size: 1.45rem;
    line-height: 1;
    font-weight: 650;
    pointer-events: none;
  }
  .grow-sector:not(:disabled):hover,
  .grow-sector:focus-visible {
    background: #df831c;
    color: #172636;
  }
  .shrink-sector:not(:disabled):hover,
  .shrink-sector:focus-visible {
    background: var(--bs-primary, #3774bd);
    color: #fff;
  }
  .dial-sector:focus-visible {
    outline: none;
    filter: brightness(1.2);
  }
  .dial-sector:disabled {
    opacity: 0.3;
    cursor: not-allowed;
  }
  .dial-centre {
    position: absolute;
    inset: 38%;
    border: 1px solid var(--app-border);
    border-radius: 50%;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    pointer-events: none;
    color: var(--app-muted);
    font-size: 0.65rem;
    line-height: 1.1;
  }
  .dial-centre strong {
    font-size: 1.05rem;
    font-weight: 600;
    color: var(--app-text);
  }
  @media (prefers-reduced-motion: reduce) {
    .dial-sector {
      transition: none;
    }
  }
  @media (max-width: 767px) {
    .group-editor {
      grid-template-columns: 1fr;
    }
  }
</style>
