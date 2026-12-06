<script>
  import { scanImageCleanup, deleteCleanupImages, previewSeriesFallbacks, releaseSeriesFallbacks, getProductTypes, getSeries } from '#lib/api.js';
  import { onMount } from 'svelte';
  let series = [], seriesId = '', images = [], fallbacks = [], selected = [], selectedFallbacks = [], busy = false, error = '', message = '';
  let hasScanned = false, lastScan = null, productTypes = [], productTypeKey = '';
  $: filteredSeries = productTypeKey ? series.filter((item) => item.product_type_key === productTypeKey) : series;
  function resetResults() { images = []; fallbacks = []; selected = []; selectedFallbacks = []; hasScanned = false; message = ''; error = ''; }
  const scanHistoryKey = 'fan-graphs.image-cleanup.last-scan';
  onMount(async () => {
    try { lastScan = JSON.parse(localStorage.getItem(scanHistoryKey) || 'null'); } catch { lastScan = null; }
    try { [series, productTypes] = await Promise.all([getSeries(), getProductTypes()]); } catch (e) { error = e.message; }
  });
  async function scan(systemWide = false) {
    if (systemWide) { productTypeKey = ''; seriesId = ''; }
    busy = true; error = ''; selected = []; selectedFallbacks = []; hasScanned = false;
    try {
      const [nextImages, nextFallbacks] = await Promise.all([scanImageCleanup(seriesId, productTypeKey), seriesId ? previewSeriesFallbacks(seriesId) : Promise.resolve([])]);
      images = nextImages; fallbacks = nextFallbacks; hasScanned = true;
      lastScan = { at: new Date().toISOString(), scope: seriesId ? series.find((item) => String(item.id) === String(seriesId))?.name || 'Selected series' : productTypeKey ? productTypes.find((item) => item.key === productTypeKey)?.label || productTypeKey : 'System-wide', unused: images.length, saved: fallbacks.length };
      try { localStorage.setItem(scanHistoryKey, JSON.stringify(lastScan)); } catch { /* Scan results remain visible if storage is unavailable. */ }
    }
    catch (e) { error = e.message; } finally { busy = false; }
  }
  async function remove() {
    if (!selected.length || !window.confirm(`Permanently delete ${selected.length} unused images? This cannot be undone.`)) return;
    busy = true; error = '';
    try { await deleteCleanupImages(selected, seriesId, productTypeKey); message = 'Selected unused images deleted.'; await scan(); }
    catch (e) { error = e.message; } finally { busy = false; }
  }
  async function release() {
    if (!selectedFallbacks.length || !window.confirm(`Release ${selectedFallbacks.length} saved product primary images? These products will no longer restore those images when sharing is disabled. The files will appear in the unused-image preview before deletion.`)) return;
    busy = true; error = '';
    try { await releaseSeriesFallbacks(seriesId, selectedFallbacks); message = 'Saved images released. Review the unused images before deleting.'; await scan(); }
    catch (e) { error = e.message; } finally { busy = false; }
  }
</script>
<div class="card card-body">
  <h3 class="h5">Image cleanup</h3>
  <p>Saved product images remain protected, even while a series image is inherited. Select a series to review saved primary images you may want to release.</p>
  {#if error}<div class="alert alert-danger">{error}</div>{/if}
  {#if message}<div class="alert alert-success">{message}</div>{/if}
  <div class="d-flex gap-3 align-items-end overflow-auto pb-2">
    <div class="flex-grow-1" style="min-width:180px">
      <label for="cleanup-product-type" class="form-label">Product type</label>
      <select id="cleanup-product-type" class="form-select" bind:value={productTypeKey} on:change={() => { seriesId = ''; resetResults(); }} disabled={busy}>
        <option value="">All product types</option>
        {#each productTypes as item}<option value={item.key}>{item.label}</option>{/each}
      </select>
    </div>
    <div class="flex-grow-1" style="min-width:200px">
      <label for="cleanup-series" class="form-label">Series</label>
      <select id="cleanup-series" class="form-select" bind:value={seriesId} on:change={resetResults} disabled={busy}>
        <option value="">All series</option>
        {#each filteredSeries as item}<option value={item.id}>{item.name}</option>{/each}
      </select>
    </div>
    <button class="btn btn-outline-primary text-nowrap" on:click={() => scan()} disabled={busy}>{busy ? 'Working…' : 'Scan selection'}</button>
    <button class="btn btn-primary text-nowrap" on:click={() => scan(true)} disabled={busy}>Scan entire system</button>
  </div>
  <div class="mt-3" role="status" aria-live="polite">
    {#if busy}<p>Checking images…</p>
    {:else if hasScanned && images.length === 0}<p class="alert alert-info">No unused images found {seriesId ? 'in the selected series' : productTypeKey ? 'for the selected product type' : 'across the system'}. There are no unused files to delete.</p>
    {:else if !hasScanned}<p>No scan run for this selection yet. Choose a product type and series, or use Scan entire system to check all product and series image folders.</p>{/if}
    {#if lastScan}<p class="small text-body-secondary">Last successful scan on this browser: {new Date(lastScan.at).toLocaleString()} · {lastScan.scope} · {lastScan.unused} unused images{lastScan.saved ? ` · ${lastScan.saved} saved product primary images retained` : ''}. Run a new scan to refresh these results.</p>{:else}<p class="small text-body-secondary">No previous scan recorded on this browser.</p>{/if}
  </div>
  {#if fallbacks.length}
    <h4 class="h6 mt-4">Saved product primary images</h4>
    <p class="small">These are retained for restoring product images. Releasing them removes that saved assignment; it does not delete the file or check whether its contents match the shared image.</p>
    <button class="btn btn-sm btn-outline-secondary align-self-start" on:click={() => selectedFallbacks = fallbacks.map((image) => image.id)} disabled={busy}>Select all saved primaries in this series</button>
    {#each fallbacks as image}<label class="d-flex align-items-center gap-2 my-2"><input type="checkbox" bind:group={selectedFallbacks} value={image.id} disabled={busy} /><img src={image.url} alt="Saved product primary" width="90" height="65" style="object-fit:contain" />{image.label}</label>{/each}
    <button class="btn btn-outline-danger align-self-start" on:click={release} disabled={busy || !selectedFallbacks.length}>Release selected saved images</button>
  {/if}
  {#if hasScanned && images.length}
  <h4 class="h6 mt-4">Unused images ({images.length})</h4>
  <div class="d-flex gap-2"><button class="btn btn-sm btn-outline-secondary" on:click={() => selected = images.map((image) => image.key)} disabled={busy}>Select all</button><button class="btn btn-sm btn-outline-secondary" on:click={() => selected = []} disabled={busy}>Clear selection</button></div>
  {#each images as image}<label class="d-flex align-items-center gap-2 my-2"><input type="checkbox" bind:group={selected} value={image.key} disabled={busy} /><img src={image.url} alt="Unused image preview" width="90" height="65" style="object-fit:contain" /><span>{image.label} ({Math.round(image.bytes / 1024)} KB)</span></label>{/each}
  <button class="btn btn-danger mt-3 align-self-start" on:click={remove} disabled={busy || !selected.length}>Delete selected ({selected.length})</button>
  {/if}
</div>
