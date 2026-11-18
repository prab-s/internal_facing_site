<script>
  import ECharts from '#lib/ECharts.svelte';
  import { getChartTheme, theme } from '#lib/config.js';
  import { getDescriptionSections } from '#lib/descriptionSections.js';
  import { buildFullChartOption } from '#lib/fullChart.js';
  import { filterSeriesGraphPayload, seriesGraphFilterRanges } from '#lib/seriesGraphFilters.js';

  export let data = {};

  let series = null;
  let seriesGraphPayload = null;
  let chartTheme = getChartTheme($theme);
  let chartOption = {};
  let seriesTitle = 'Series';
  let productTypeLabel = 'Series';
  let pageTitle = 'Series';
  let seriesDescriptionSections = [];
  let lineMode = 'both';
  let selectedAirflow = '';
  let selectedPressure = '';

  $: series = data?.series ?? null;
  $: seriesGraphPayload = series?.series_graph_payload ?? null;
  $: graphFilterRanges = seriesGraphFilterRanges(seriesGraphPayload);
  $: filteredSeriesGraphPayload = filterSeriesGraphPayload(
    seriesGraphPayload,
    lineMode,
    selectedAirflow,
    selectedPressure
  );
  $: chartTheme = getChartTheme($theme);
  $: chartOption = filteredSeriesGraphPayload
    ? buildFullChartOption({
        rpmLines: filteredSeriesGraphPayload.rpmLines || [],
        rpmPoints: filteredSeriesGraphPayload.rpmPoints || [],
        efficiencyPoints: filteredSeriesGraphPayload.efficiencyPoints || [],
        chartTheme,
        title: filteredSeriesGraphPayload.title || `${series?.name || 'Series'} Series Graph`,
        graphConfig: filteredSeriesGraphPayload.graphConfig || null,
        graphMode: 'series',
        showRpmBandShading: Boolean(filteredSeriesGraphPayload.showRpmBandShading),
        graphStyle: filteredSeriesGraphPayload.graphStyle || null,
        adaptGraphBackgroundToTheme: true
      })
    : {};
  $: seriesDescriptionSections = getDescriptionSections(series || {});

  $: seriesTitle = series?.name || 'Series';
  $: productTypeLabel = series?.product_type_label || series?.product_type_key || 'Series';
  $: pageTitle = `${seriesTitle} | ${productTypeLabel}`;
</script>

<svelte:head>
  <title>{pageTitle}</title>
  <meta
    name="description"
    content={`Customer-facing graph for ${seriesTitle}${series?.product_type_label ? ` in ${series.product_type_label}` : ''}.`}
  />
</svelte:head>

<div class="series-public-page">
  <section class="hero-panel card shadow-sm border-0 mb-4">
    <div class="card-body p-4 p-lg-5">
      <div class="d-flex flex-wrap justify-content-between align-items-start gap-3">
        <div class="me-auto">
          <p class="eyebrow mb-2">Customer Facing</p>
          <h1 class="display-title mb-2">{seriesTitle}</h1>
          <p class="lead text-body-secondary mb-0">
            {productTypeLabel}
            {#if series?.product_count != null}
              <span class="dot">•</span> {series.product_count} linked products
            {/if}
          </p>
        </div>

        <div class="d-flex flex-wrap gap-2">
          {#if series?.series_printed_pdf_url || series?.series_pdf_url}
            <a class="btn btn-outline-secondary" href={series.series_printed_pdf_url || series.series_pdf_url} target="_blank" rel="noreferrer">PDF</a>
          {/if}
        </div>
      </div>
    </div>
  </section>

  <section class="card shadow-sm border-0 graph-panel mb-4">
    <div class="card-body p-3 p-lg-4">
      <div class="d-flex flex-wrap align-items-center gap-2 mb-3">
        <div>
          <h2 class="h4 mb-1">Performance Graph</h2>
          <p class="text-body-secondary mb-0">Interactive chart with hover tooltip and the same shared graph logic used internally.</p>
        </div>
        <div class="ms-auto small text-body-secondary">
          {#if series?.series_graph_image_url}
            <a href={series.series_graph_image_url} target="_blank" rel="noreferrer">Static image fallback</a>
          {/if}
        </div>
      </div>

      {#if seriesGraphPayload}
        <div class="graph-filters card border-0 mb-3">
          <div class="card-body p-3">
            <div class="row g-3 align-items-end">
              <div class="col-12 col-md-4">
                <label class="form-label small fw-semibold" for="series-line-mode">Lines to show</label>
                <select id="series-line-mode" class="form-select" bind:value={lineMode}>
                  <option value="both">High and low lines</option>
                  <option value="high">High lines only</option>
                  <option value="low">Low lines only</option>
                </select>
              </div>
              <div class="col-12 col-md-4">
                <label class="form-label small fw-semibold" for="series-airflow-filter">Airflow</label>
                <input id="series-airflow-filter" class="form-control" type="number" step="any" inputmode="decimal" placeholder={`${graphFilterRanges.airflow.min ?? ''}–${graphFilterRanges.airflow.max ?? ''}`} bind:value={selectedAirflow} />
              </div>
              <div class="col-12 col-md-4">
                <label class="form-label small fw-semibold" for="series-pressure-filter">Pressure</label>
                <input id="series-pressure-filter" class="form-control" type="number" step="any" inputmode="decimal" placeholder={`${graphFilterRanges.pressure.min ?? ''}–${graphFilterRanges.pressure.max ?? ''}`} bind:value={selectedPressure} />
              </div>
            </div>
            <div class="d-flex flex-wrap justify-content-between gap-2 mt-3 small text-body-secondary">
              <span>Enter performance targets; lines unable to cover those targets are hidden.</span>
              <span>{filteredSeriesGraphPayload?.rpmLines?.length || 0} matching line{filteredSeriesGraphPayload?.rpmLines?.length === 1 ? '' : 's'}</span>
            </div>
          </div>
        </div>
      {/if}

      {#if chartOption && Object.keys(chartOption).length && filteredSeriesGraphPayload?.rpmLines?.length}
        <div class="chart-wrap">
          <ECharts option={chartOption} height="720px" />
        </div>
      {:else}
        <div class="empty-state">
          <p class="mb-0">{seriesGraphPayload ? 'No graph lines match the selected filters.' : 'No graph data is available for this series yet.'}</p>
        </div>
      {/if}
    </div>
  </section>

  <section class="card shadow-sm border-0 table-panel mb-4">
    <div class="card-body p-3 p-lg-4">
      <div class="d-flex flex-wrap align-items-center gap-2 mb-3">
        <div>
          <h2 class="h4 mb-1">Performance Table</h2>
          <p class="text-body-secondary mb-0">Model variants, key specification columns, and performance ranges for this series.</p>
        </div>
      </div>
      {#if series?.performance_table_html}
        <div class="performance-table-host">{@html series.performance_table_html}</div>
      {:else}
        <div class="performance-table-host performance-table-host--empty">
          <p class="performance-table__empty text-body-secondary mb-0">No performance table is available for this series yet.</p>
        </div>
      {/if}
    </div>
  </section>

  <section class="row g-4">
    {#each seriesDescriptionSections as section}
      <div class="col-12 col-lg-6">
        <div class="card shadow-sm h-100 border-0">
          <div class="card-body p-4">
            <div class="public-html">{@html section.html || '<p class="text-body-secondary mb-0">Not provided.</p>'}</div>
          </div>
        </div>
      </div>
    {/each}

  </section>
</div>

<style>
  .series-public-page {
    max-width: 1320px;
    margin: 0 auto;
    padding: 1.5rem 0 3rem;
  }

  .hero-panel {
    background:
      radial-gradient(circle at top right, rgba(37, 99, 235, 0.12), transparent 35%),
      linear-gradient(180deg, rgba(248, 250, 252, 0.96), rgba(255, 255, 255, 0.98));
  }

  .eyebrow {
    color: #64748b;
    text-transform: uppercase;
    letter-spacing: 0.12em;
    font-size: 0.75rem;
    font-weight: 700;
  }

  .display-title {
    font-size: clamp(2rem, 4vw, 3.5rem);
    line-height: 1.02;
    letter-spacing: -0.04em;
    margin: 0;
  }

  .dot {
    display: inline-block;
    margin: 0 0.35rem;
  }

  .graph-panel {
    overflow: hidden;
  }

  .table-panel {
    overflow: hidden;
  }

  .chart-wrap {
    background: #fff;
    border-radius: 1rem;
    overflow: hidden;
  }

  .graph-filters {
    background: rgba(248, 250, 252, 0.8);
    border: 1px solid rgba(100, 116, 139, 0.18) !important;
  }

  .performance-table-host {
    overflow-x: auto;
    background: #fff;
    border-radius: 1rem;
    border: 1px solid rgba(100, 116, 139, 0.18);
  }

  .performance-table-host--empty {
    padding: 1rem;
  }

  .performance-table-host :global(.performance-table) {
    min-width: 100%;
  }

  .performance-table-host :global(.performance-table__table) {
    width: max-content;
    min-width: 100%;
    border-collapse: collapse;
    table-layout: auto;
    font-size: 0.84rem;
    line-height: 1.1;
  }

  .performance-table-host :global(.performance-table__table th),
  .performance-table-host :global(.performance-table__table td) {
    border: 1px solid #c7d3e6;
    padding: 0.35rem 0.45rem;
    text-align: center;
    vertical-align: middle;
    white-space: normal;
    overflow-wrap: anywhere;
  }

  .performance-table-host :global(.performance-table__table thead th) {
    background: #cc1024;
    color: #fff;
    font-weight: 700;
  }

  .performance-table-host :global(.performance-table__header-icon) {
    display: block;
    min-height: 2.1rem;
    margin-bottom: 0.2rem;
  }

  .performance-table-host :global(.performance-table__header-icon svg) {
    width: 2rem;
    height: 2rem;
    fill: none;
    stroke: currentColor;
    stroke-linecap: round;
    stroke-linejoin: round;
    stroke-width: 1.6;
    vertical-align: middle;
  }

  .performance-table-host :global(.performance-table__header-label) {
    display: block;
  }

  .performance-table-host :global(.performance-table__table tbody tr:nth-child(even) td) {
    background: rgba(208, 225, 253, 0.35);
  }

  .performance-table-host :global(.performance-table__empty) {
    margin: 0;
  }

  @media (max-width: 575.98px) {
    .performance-table-host :global(.performance-table__table) {
      font-size: 0.76rem;
    }

    .performance-table-host :global(.performance-table__table th),
    .performance-table-host :global(.performance-table__table td) {
      padding: 0.25rem 0.35rem;
    }
  }

  .empty-state {
    border: 1px dashed rgba(100, 116, 139, 0.35);
    border-radius: 1rem;
    padding: 2rem;
    color: #64748b;
    background: rgba(248, 250, 252, 0.65);
  }

  .public-html :global(p:last-child) {
    margin-bottom: 0;
  }

  .public-html :global(img) {
    max-width: 100%;
    height: auto;
  }

  @media (max-width: 768px) {
    .series-public-page {
      padding-top: 1rem;
    }
  }
</style>
