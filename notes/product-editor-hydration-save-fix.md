# Product editor series hydration and silent-save fix

The series dropdown called a helper that read `seriesRecords` internally, without passing that asynchronously loaded collection through the template expression. Svelte could not track the collection as a dependency of that options block. All three series selectors now pass the collection explicitly, together with the selected series. The product details selectors preserve the product's assigned series rather than consulting the separate product-chooser filter. The existing-product selector had the same hidden collection dependency and now passes `products` explicitly too.

The editor also assigned load/validation/save failures to `error` without rendering it anywhere. A visible alert now displays those errors. Save validation incorrectly required whole-number airflow/pressure/overlay coordinates, despite the import and scaling paths preserving decimals. Those fields now use finite-number validation; the existing whole-number RPM constraint remains.

Product serialization is included in the save error boundary. Graph-save errors propagate to Save Changes so the details save stops instead of continuing with a false success message. The edit Save button is disabled while the initial product request is loading.

Validation: all 22 Node editor/graph tests pass, including five new regressions; a production frontend build succeeds in an isolated copy. A Chromium check using the actual compiled series selector and helper confirmed that options appear after metadata arrives asynchronously and that the existing selected series ID remains 12. This is a focused browser reproduction, not an authenticated end-to-end save against the user's product. No production data or deployment was changed for this fix.
