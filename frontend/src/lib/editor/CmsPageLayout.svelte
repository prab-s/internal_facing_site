<script>
  import { createEventDispatcher } from 'svelte';
  import {
    makeCard,
    moveLayoutCard,
    putCard,
    locateCard,
    cardTitle,
    cardFootprint,
    layoutOccupancy,
    insertLayoutRow,
    layoutGroups,
    groupBounds,
    createLayoutGroup,
    moveLayoutGroup,
    removeLayoutRow,
  } from './cmsPageLayout.js';
  export let rows = [];
  export let selectedCard = '';
  export let selectedGroup = '';
  let selectedIds = [];
  $: groups = layoutGroups(rows);
  $: selectableIds = rows
    .flatMap((row) => row.slots.filter(Boolean))
    .map((card) => card.id)
    .filter((id) => !groups.some((group) => group.cardIds.includes(id)));
  $: selectedIds = selectedIds.filter((id) => selectableIds.includes(id));
  const boxStyle = (box) =>
    `grid-column:${box.column + 2} / span ${box.width};grid-row:${box.row + 1} / span ${box.height}`;
  const rowInGroup = (index) =>
    groups.some((group) => {
      const box = groupBounds(rows, group);
      return index >= box.row && index < box.row + box.height;
    });
  const dispatch = createEventDispatcher();
  let dragging = '',
    over = '',
    announcement = '';
  $: cells = layoutOccupancy(rows);
  const footprintStyle = (card, row, column) => {
    const { width, height } = cardFootprint(card);
    return `grid-column:${column + 2} / span ${width};grid-row:${row + 1} / span ${height}`;
  };
  function add(rowIndex, column) {
    const card = makeCard();
    let next;
    try {
      next = putCard(rows, rowIndex, column, card);
    } catch (error) {
      announcement = error.message;
      return;
    }
    if (next === rows) return;
    dispatch('change', next);
    dispatch('select', { id: card.id, edit: true });
    announcement = `Added a card in row ${rowIndex + 1}, column ${column + 1}.`;
  }
  function move(cardId, rowIndex, column) {
    const groupId = cardId.startsWith('group:') ? cardId.slice(6) : '';
    let next;
    try {
      next = groupId
        ? moveLayoutGroup(rows, groupId, rowIndex, column)
        : moveLayoutCard(rows, cardId, rowIndex, column);
    } catch (error) {
      announcement = error.message;
      dragging = '';
      over = '';
      return;
    }
    if (next === rows) {
      announcement =
        'That move does not have enough clear slots for the card sizes.';
      dragging = '';
      over = '';
      return;
    }
    dispatch('change', next);
    if (groupId) dispatch('groupselect', { id: groupId, edit: false });
    else dispatch('select', { id: cardId, edit: false });
    const placed = groupId
      ? groupBounds(
          next,
          groups.find((group) => group.id === groupId),
        )
      : locateCard(next, cardId);
    announcement = `${groupId ? 'Group' : 'Card'} moved to row ${placed.row + 1}, column ${placed.column + 1}.`;
    dragging = '';
    over = '';
  }
  function drop(event, rowIndex, column) {
    event.preventDefault();
    move(
      event.dataTransfer.getData('text/plain') || dragging,
      rowIndex,
      column,
    );
  }
  function createGroup() {
    try {
      const next = createLayoutGroup(rows, selectedIds);
      const group = layoutGroups(next).at(-1);
      dispatch('change', next);
      dispatch('groupselect', { id: group.id, edit: true });
      selectedIds = [];
      announcement = 'Created a card group without moving its cards.';
    } catch (error) {
      announcement = error.message;
    }
  }
  function insert(index) {
    dispatch('change', insertLayoutRow(rows, index));
    announcement = 'Added a clear row below the occupied card area.';
  }
</script>

<section class="layout-panel" aria-labelledby="page-layout-heading">
  <div class="layout-heading">
    <div>
      <h3 id="page-layout-heading">Page layout</h3>
      <p>
        Drag cards between clear positions. Larger cards cover multiple slots.
        Cards can swap when both footprints fit; empty slots keep their
        positions.
      </p>
    </div>
    <button
      class="btn btn-outline-primary"
      type="button"
      on:click={() => insert(rows.length)}
    >
      + Add row
    </button>
  </div>
  <div class="group-selection">
    <button
      class="btn btn-sm btn-outline-warning"
      type="button"
      disabled={selectedIds.length < 2}
      on:click={createGroup}
    >
      Group selected cards ({selectedIds.length})
    </button>
    {#if selectedIds.length}<button
        class="btn btn-sm btn-outline-secondary"
        type="button"
        on:click={() => (selectedIds = [])}
      >
        Clear selection
      </button>{/if}
    <span>
      Select neighbouring cards. The rectangular group may include empty slots,
      but no unselected cards.
    </span>
  </div>
  <div class="diagram-scroll">
    <div class="layout-diagram" id="cms-card-grid">
      <div class="column-headings">
        <span></span>{#each [1, 2, 3, 4] as column}<span>
            Column {column}
          </span>{/each}<span></span>
      </div>
      <div
        class="diagram-board"
        style={`--diagram-rows:${Math.max(1, rows.length)}`}
      >
        {#each groups as group, index (group.id)}
          <div
            class="group-outline"
            class:group-selected={selectedGroup === group.id}
            data-group-id={group.id}
            style={boxStyle(groupBounds(rows, group))}
          >
            <button
              class="group-handle"
              type="button"
              draggable="true"
              aria-pressed={selectedGroup === group.id}
              aria-controls="cms-card-attributes"
              aria-label={`Edit card group ${index + 1}`}
              on:click={() =>
                dispatch('groupselect', { id: group.id, edit: true })}
              on:dragstart={(event) => {
                dragging = `group:${group.id}`;
                event.dataTransfer.setData('text/plain', dragging);
                event.dataTransfer.effectAllowed = 'move';
              }}
              on:dragend={() => {
                dragging = '';
                over = '';
              }}
            >
              Group {index + 1} · drag to move
            </button>
          </div>
        {/each}
        {#each rows as row, rowIndex (row.id)}
          <span
            class="row-number"
            style={`grid-column:1;grid-row:${rowIndex + 1}`}
          >
            Row {rowIndex + 1}
          </span>
          {#each row.slots as card, column}
            {#if card || !cells[rowIndex][column]}
              <!-- Slots accept drops; empty-slot buttons also support keyboard movement. -->
              <!-- svelte-ignore a11y_no_static_element_interactions -->
              <div
                class="layout-slot"
                class:drop-target={over === `${row.id}-${column}`}
                class:spanning={card &&
                  cardFootprint(card).width * cardFootprint(card).height > 1}
                data-layout-row={rowIndex + 1}
                data-layout-column={column + 1}
                style={footprintStyle(card, rowIndex, column)}
                on:dragover|preventDefault={() => {
                  if (dragging) over = `${row.id}-${column}`;
                }}
                on:drop={(event) => drop(event, rowIndex, column)}
              >
                {#if card}
                  {#if selectableIds.includes(card.id)}
                    <input
                      class="group-card-checkbox"
                      type="checkbox"
                      aria-label={`Select ${cardTitle(card)} for grouping`}
                      checked={selectedIds.includes(card.id)}
                      on:change={(event) => {
                        selectedIds = event.currentTarget.checked
                          ? [...selectedIds, card.id]
                          : selectedIds.filter((id) => id !== card.id);
                      }}
                    />
                  {/if}
                  <button
                    class="layout-card"
                    class:selected={selectedCard === card.id}
                    type="button"
                    draggable="true"
                    aria-pressed={selectedCard === card.id}
                    aria-controls="cms-card-attributes"
                    aria-label={`Edit ${cardTitle(card)}, row ${rowIndex + 1}, column ${column + 1}, ${cardFootprint(card).height} high ${cardFootprint(card).width} wide`}
                    on:click={() =>
                      dispatch('select', { id: card.id, edit: true })}
                    on:dragstart={(event) => {
                      dragging = card.id;
                      event.dataTransfer.setData('text/plain', card.id);
                      event.dataTransfer.effectAllowed = 'move';
                    }}
                    on:dragend={() => {
                      dragging = '';
                      over = '';
                    }}
                  >
                    <strong>
                      {cardTitle(card)}
                    </strong>{#if cardFootprint(card).width * cardFootprint(card).height > 1}<small>
                        {cardFootprint(card).height} high × {cardFootprint(card)
                          .width} wide
                      </small>{/if}
                  </button>
                {:else}<button
                    class="add-slot"
                    type="button"
                    aria-label={`Add card in row ${rowIndex + 1}, column ${column + 1}`}
                    on:click={() => add(rowIndex, column)}
                  >
                    + Add card
                  </button>{#if selectedCard || selectedGroup}<button
                      class="move-slot"
                      type="button"
                      aria-label={`Move selected ${selectedGroup ? 'group' : 'card'} to row ${rowIndex + 1}, column ${column + 1}`}
                      on:click={() =>
                        move(
                          selectedGroup
                            ? `group:${selectedGroup}`
                            : selectedCard,
                          rowIndex,
                          column,
                        )}
                    >
                      Move here
                    </button>{/if}{/if}
              </div>
            {/if}
          {/each}
          <div
            class="row-actions"
            style={`grid-column:6;grid-row:${rowIndex + 1}`}
          >
            <button
              class="btn btn-sm btn-outline-secondary"
              type="button"
              aria-label={`Insert row below row ${rowIndex + 1}`}
              on:click={() => insert(rowIndex + 1)}
            >
              + Row below
            </button><button
              class="btn btn-sm btn-outline-danger"
              type="button"
              disabled={cells[rowIndex].some(Boolean) || rowInGroup(rowIndex)}
              aria-label={`Remove empty row ${rowIndex + 1}`}
              on:click={() =>
                dispatch('change', removeLayoutRow(rows, rowIndex))}
            >
              Remove row
            </button>
          </div>
        {/each}
      </div>
    </div>
  </div>
  {#if !rows.length}<p class="empty-layout">
      Add a row to start placing cards.
    </p>{/if}
  <p class="layout-announcement" role="status" aria-live="polite">
    {announcement}
  </p>
</section>

<style>
  .group-selection {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.75rem;
    margin-bottom: 1.25rem;
  }
  .group-selection span,
  .layout-announcement {
    font-size: 0.8rem;
    color: var(--app-muted);
  }
  .layout-announcement {
    margin: 0.75rem 0 0;
  }
  .group-outline {
    position: relative;
    z-index: 2;
    border: 2px solid #df831c;
    border-radius: 0.5rem;
    margin: -0.45rem;
    pointer-events: none;
  }
  .group-selected {
    box-shadow: 0 0 0 2px rgba(223, 131, 28, 0.2);
  }
  .group-handle {
    position: absolute;
    top: -0.7rem;
    left: 0.6rem;
    max-width: calc(100% - 1.2rem);
    border: 1px solid #df831c;
    border-radius: 0.3rem;
    background: var(--app-surface);
    color: var(--app-text);
    font-size: 0.68rem;
    padding: 0.1rem 0.35rem;
    pointer-events: auto;
    cursor: grab;
  }
  .group-handle:focus-visible {
    outline: 3px solid #df831c;
    outline-offset: 2px;
  }
  .group-card-checkbox {
    position: absolute;
    top: 0.4rem;
    left: 0.4rem;
    z-index: 1;
  }
  .layout-panel {
    min-width: 0;
    max-width: 100%;
    border: 1px solid var(--app-border);
    border-radius: 0.65rem;
    background: var(--app-surface);
    padding: 1.25rem;
    margin-bottom: 1.5rem;
  }
  .layout-heading {
    display: flex;
    justify-content: space-between;
    align-items: start;
    gap: 1rem;
    margin-bottom: 1rem;
  }
  .layout-heading h3 {
    font-size: 1.1rem;
  }
  .layout-heading p {
    font-size: 0.8rem;
    color: var(--app-muted);
    margin: 0.5rem 0 0;
    max-width: 40rem;
  }
  .layout-heading button {
    white-space: nowrap;
  }
  .diagram-scroll {
    min-width: 0;
    width: 100%;
    overflow-x: auto;
    padding: 0.25rem;
  }
  .layout-diagram {
    min-width: 650px;
    scroll-margin-top: 7rem;
    /* Group outlines extend past the final grid row; keep them and their
       selection highlight inside the horizontal scroll container. */
    padding-bottom: 0.75rem;
  }
  .column-headings,
  .diagram-board {
    display: grid;
    grid-template-columns: 3rem repeat(4, minmax(0, 1fr)) 6.5rem;
    gap: 1.25rem;
  }
  .column-headings {
    color: var(--app-muted);
    font-size: 0.75rem;
    text-align: center;
    margin-bottom: 0.6rem;
  }
  .diagram-board {
    grid-template-rows: repeat(var(--diagram-rows), minmax(90px, auto));
  }
  .row-number {
    font-size: 0.75rem;
    color: var(--app-muted);
    align-self: center;
  }
  .layout-slot {
    position: relative;
    min-width: 0;
    min-height: 90px;
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
    border-radius: 0.4rem;
  }
  .layout-slot.drop-target {
    outline: 3px solid #a63337;
    outline-offset: 3px;
  }
  .layout-card,
  .add-slot {
    flex: 1;
    width: 100%;
    min-width: 0;
    border: 1px solid var(--app-border);
    border-radius: 0.4rem;
    background: var(--app-surface);
    color: var(--app-text);
    padding: 0.6rem;
    overflow-wrap: anywhere;
    text-align: center;
    font-size: 0.8rem;
  }
  .layout-card {
    cursor: grab;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.75rem;
  }
  .layout-card small {
    font-size: 0.7rem;
    font-weight: 400;
    color: var(--app-muted);
  }
  .layout-card:active {
    cursor: grabbing;
  }
  .layout-card.selected {
    border-color: #a63337;
    background: rgba(166, 51, 55, 0.06);
    box-shadow: 0 0 0 2px rgba(166, 51, 55, 0.15);
  }
  .spanning .layout-card {
    border-width: 2px;
  }
  .layout-card:focus-visible,
  .add-slot:focus-visible {
    outline: 3px solid #a63337;
    outline-offset: 2px;
  }
  .add-slot {
    border-style: dashed;
    color: var(--app-muted);
  }
  .move-slot {
    border: 0;
    background: transparent;
    color: var(--app-muted);
    font-size: 0.72rem;
    padding: 0.2rem;
  }
  .row-actions {
    display: grid;
    align-content: center;
    gap: 0.4rem;
  }
  .row-actions button {
    font-size: 0.7rem;
  }
  .empty-layout {
    color: var(--app-muted);
    text-align: center;
    padding: 2rem;
  }
  @media (max-width: 600px) {
    .layout-heading {
      flex-direction: column;
    }
  }
</style>
