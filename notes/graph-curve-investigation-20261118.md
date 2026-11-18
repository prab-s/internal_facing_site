# Curve investigation — 18 November 2026

Investigation only; no application code or catalogue records changed. Database observations are from the running `fan-graphs-app` service, using read-only ORM queries.

## Product curve ripples

`frontend/src/lib/fullChart.js:745` (`buildSmoothedCurveSamples`) performs interpolating cubic Hermite sampling, not noise reduction. Every input point is retained. A flat segment forces both adjacent tangents to zero. Alternating flat and falling/rising segments therefore produce repeated easing and flattening, even though the resulting curve stays within each segment's endpoint pressures. ECharts receives those sampled coordinates with `smooth: false`; enabling/disabling ECharts smoothing alone does not remove this behavior.

Product 16, model 5041, series DVC, matches the third screenshot's speeds and ranges. Its 675 RPM curve begins `(0,38), (25,38), (50,37), (75,37), (100,37)`. Its 1350 RPM curve begins `(0,155), (25,155), (50,154), (75,154), (100,153)`. The efficiency overlays likewise contain whole-number plateaus, e.g. the upper overlay begins with pressures `0,0,0,1,1,1,1,2,2` at successive 25 L/s intervals. The renderer preserves these steps and rounds their transitions into visible ripples. The thick overlay outline/glow makes their changes in slope conspicuous but does not change the coordinates.

A direct Node evaluation of the actual sampling function on the first five 675 RPM points confirms a flat 38 Pa segment, an S-shaped descent from 38 to 37 Pa with horizontal endpoint tangents, then another flat segment. There is no overshoot in this example.

Historical code immediately before commit `3821efa` rounded interpolated pressures using `Math.round(interpolatedValue)` in the editor importer. This is a plausible contributor to quantized saved curves, not proof of which import created product 16. Current import code preserves decimal coordinates, and existing records retain their earlier values. A similarly named backend interpolation helper still rounds values, but its only identified caller is an otherwise unreferenced high-resolution profile helper; its presence alone is not evidence that the current import path causes this problem.

## 3141 lower red overlay

Product 287, model 3141, series 2101, matches the first screenshot. Its stored lower efficiency boundary includes `(300,6.2727), (340,9.4091), (360,9.4091), (460,17.25)`. The visible shoulder around 340–360 L/s follows an actual equal-pressure interval. It cannot be classified as a rendering error without the source curve. Monotone interpolation deliberately preserves that interval.

## Series horizontal line

Product 302, model 10083, series 2101, has these saved 720 RPM coordinates: `(0,106), (7200,106), (7300,106), (7400,105), ... (10000,0)`. Its 360 RPM curve starts `(0,27), (3600,27), (3700,26)`. These explain the long solid and dashed horizontal sections in the second screenshot.

`backend/main.py:5567` (`build_series_graph_payload`) selects each product's lowest and highest nonempty RPM lines and copies the stored airflow and pressure without extrapolation. It assigns distinct synthetic IDs, which the renderer uses to group lines. The long horizontal section is therefore present before rendering. A direct sampler check confirms it remains exactly 106 Pa through 7300 L/s.

Whether these zero-airflow points are legitimate measurements or unwanted padding requires the original source. Deleting every flat segment would risk removing valid fan characteristics. Series labels also have an opaque pale background and sit on the curves, explaining local visual gaps. The wide common airflow axis compresses the smaller fans and crowds their labels; these presentation effects are separate from the horizontal data segment.

## Validation and next steps

- Existing `node --test frontend/tests/graph-import.test.js`: 12 passed; the cross-language comparison could not run because the host process has no configured `DATABASE_URL` (13 tests total).
- Direct numerical checks used the actual exported sampler; database queries confirmed the concrete coordinates above.
- Obtain original source data for product 16 and product 302. Compare decimal precision and zero-flow rows before correcting or reimporting records.
- Prefer restoring original decimal measurements to trying to recover precision from rounded points. If visual denoising is wanted, make it an explicit, bounded option shared by lines, filled bands, intersections, and overlay alignment. Merely enabling generic ECharts smoothing could separate the visible line from the geometry used elsewhere.
- For any rendering change, validate flat sections, narrow dips, irregular point spacing, duplicate airflow coordinates, and line/band agreement. Existing consistency tests do not establish physical accuracy against source measurements.

Multiple catalogue records share model names, including 5041 and 3141. Follow-up comparisons must use product ID and series, not model name alone.

## Follow-up: supplied source and environment verification

Read-only connections verified that SIT uses database `internal_facing_sit` and production uses `internal_facing_prod`, both on the same PostgreSQL server (`10.89.0.2`, port 5432) with current schema `public`. SIT reaches the server through `127.0.0.1:5432`; the production container uses hostname `postgres`. These are separate databases, not separate tables in one database. No product named 5041 was present in SIT at inspection time. `run_sit.sh` accepts environment-file overrides, so this describes the checked default configuration rather than every possible launch.

The public site reads its environment's internal API; it has no independent catalogue database. Internal and public screen graphs share `fullChart.js`, but use different wrappers, layout options, and interaction code. The public wrapper is bundled into `product-graph.js`. SHA-256 comparisons confirmed the production app's `fullChart.js` and public service's `product-graph.js` match the workspace files. This establishes the checked assets' parity, not browser-cache freshness or parity of every application file.

The user's attached TSV has RPMs 670/788/993/1155/1340. Production product 99 (5041, no series) has exactly the same 431 airflow/pressure pairs after rounding the supplied pressures to integers. Only seven saved pressures equal the original decimals exactly; every saved pressure equals the rounded source value. Maximum absolute error is about 0.5 Pa. Product 118 is a five-point-per-line variant with the same RPMs. This confirms precision loss relative to the supplied source for product 99. The screenshot's product 16 instead uses 675/794/1000/1164/1350 RPM and different ranges; the supplied TSV cannot be treated as its authoritative replacement. Product 293 (5041 in 2101) also has those different speeds and different curve starts.

### Additional series and interaction findings

- **Confirmed clear-target bug:** `customer_facing/app/static/js/performance-target-state.js` calls `Number(null)`, which returns zero. Executing the actual script in a Node VM showed `read()` returning null/null initially, but `write({airflow:null,pressure:null})` followed by `read()` returning 0/0. The graph controls call this write path when clearing fields and when mounting with blank fields. Its synchronous event can refill the fields with zero, unexpectedly filtering out curves that do not include zero airflow. This is an interaction defect, separate from stored curve distortion.
- **Cursor hide defect:** both wrappers schedule the cursor hide with null coordinates, but their cursor-update builders return early unless coordinates are an array. The invisibility update is therefore never applied on leave. This can leave the plus marker at its last position.
- **Public resize omission:** the public renderer initializes a canvas once and installs no resize listener or observer. The internal `ECharts.svelte` wrapper does resize on window resize. No other public application JavaScript was found calling the public chart's resize method. This can leave a public graph at the old dimensions after its container changes. Browser reproduction remains outstanding.
- **Range-filter limitation:** the series filter independently checks minimum/maximum airflow and pressure. Executing the actual function on a line from `(0,100)` to `(100,0)` retains it for target `(90,90)`, despite the curve's pressure being 10 at that airflow. The source explicitly describes this as range matching; whether it is a product bug depends on whether users expect a range filter or performance feasibility. It does not establish that the requested operating point lies on or within a fan's operating envelope.
- A read-only scan of all RPM lines in series 2101 found no duplicate airflow coordinates or nonfinite coordinates. The conspicuous initial equal-pressure jump above 1000 L/s was confined to product 302, across all five speeds. That does not establish whether those plateaus are physically valid.
- The series builder and renderer preserve distinct synthetic line IDs; this check found no evidence of curves being merged solely because products share a speed.

Validation rerun with the configured SIT connection: all 13 Node graph-import tests and all six Python graph-import/customer-series tests passed. The Node VM reproductions above exposed behavior outside those tests. No production records, application source, deployment, or runtime configuration were changed during this investigation.

Recommended order: correct clear-target handling; repair cursor hiding and public resizing; obtain the source for the screenshot's exact product and for 10083 in 2101 before changing stored curves; restore decimal data where the corresponding source is established. Clarify range versus operating-envelope filtering before changing filter semantics.

## Implemented interaction fixes

Following authorization to fix the identified bugs, blank/null performance targets now remain absent while explicit zero remains valid. Series range extraction likewise ignores missing values instead of converting them to zero. Cursor hiding works without coordinates in both screen wrappers. The public graph observes container size and window resize, and removes its hover/resize listeners, observer, and scheduled frames when disposed. The internal wrapper cancels pending cursor frames during destruction. The public graph bundle was rebuilt.

Validation: 17 Node tests (including four new interaction regressions), six Python graph-import/customer-series tests, and the production frontend build passed. Existing unrelated accessibility and bundle-size build warnings remain. No deployment or catalogue data edits were performed. Interpolation and range-filter semantics are unchanged; these interaction fixes do not recover precision already lost in stored curves.
