# Internal Facing API (Backend)

FastAPI backend for the internal-facing product application.

## Run order (local dev)

1. Start the backend first from the project root.
2. Start the frontend dev server from [frontend](/home/user1/Documents/fan_graphs_website/frontend).
3. Open `http://localhost:8001` for live frontend work.

## Set up (Windows)

From the project root:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r backend/requirements.txt
```

## Run API

From the project root:

```powershell
uvicorn backend.main:app --reload --host 0.0.0.0 --port 8000
```

API base URL: `http://localhost:8000`  
Docs: `http://localhost:8000/docs`

## Database

The app is PostgreSQL-primary.

Set `DATABASE_URL`, for example:

```bash
DATABASE_URL=postgresql+psycopg://USER:PASSWORD@HOST:5432/DBNAME
```

For the deployed Podman stack, `.env.deploy` should point at the compose service name:

```bash
POSTGRES_DB=fan_graphs
POSTGRES_USER=fan_graphs_user
POSTGRES_PASSWORD=change_me
DATABASE_URL=postgresql+psycopg://fan_graphs_user:change_me@postgres:5432/fan_graphs
APP_TIMEZONE=Pacific/Auckland
TZ=Pacific/Auckland
```

SIT should use a different database name on the same Postgres server, for example:

```bash
DATABASE_URL=postgresql+psycopg://fan_graphs_user:change_me@127.0.0.1:5432/internal_facing_sit
APP_TIMEZONE=Pacific/Auckland
TZ=Pacific/Auckland
BOOTSTRAP_ADMIN_USERNAME=admin
BOOTSTRAP_ADMIN_PASSWORD=A_STRONG_ADMIN_PASSWORD
SESSION_SECRET=A_LONG_RANDOM_SECRET
AUTH_COOKIE_SECURE=false
```

Enquiry requests are stored and emailed by this backend. The recipient list can be managed from the internal Setup page and is stored in the app settings table, with the environment variable as a fallback. SMTP settings can also be saved from the admin Setup page; saved SMTP settings override environment values until cleared. The SMTP password is encrypted using `SESSION_SECRET` and is never returned to the browser.

```bash
QUOTE_REQUEST_RECIPIENT_EMAILS=
QUOTE_REQUEST_THROTTLE_WINDOW_SECONDS=900
QUOTE_REQUEST_THROTTLE_MAX_ATTEMPTS=3
SMTP_HOST=
SMTP_PORT=587
SMTP_USERNAME=
SMTP_PASSWORD=
SMTP_USE_TLS=true
SMTP_SECURITY=starttls
SMTP_FROM_ADDRESS=
```

If you want a ready-made checklist, start from [`backend/.env.example`](/home/user1/Documents/fan_graphs_website/backend/.env.example). The recipient list is comma-separated, so one enquiry can be delivered to multiple inboxes at once.

Enquiry email delivery uses the PostgreSQL `quote_email_jobs` outbox. Both jobs are committed in the same transaction as the enquiry. A worker polls every two seconds; team notifications and customer acknowledgements are independent, and each result is saved immediately. PostgreSQL advisory locks prevent concurrent workers from processing the same job. Deleting an enquiry also deletes its jobs.

Pending jobs resume after restart. Jobs interrupted after sending starts are marked failed with an explicit unconfirmed-delivery explanation; they are never automatically replayed, because SMTP acceptance and the database commit cannot be atomic. Connection/greeting/EHLO failures get one immediate retry before message submission; authentication and submission failures are not retried. Partial recipient rejection is reported as a failure identifying the rejected addresses, even if other recipients were accepted. `sent` means SMTP acceptance, not confirmed inbox receipt. Historical enquiries are not automatically re-enqueued by the migration.

Both implicit SSL and STARTTLS verify certificates and hostnames. Diagnostics distinguish establishing the connection, waiting for the SMTP greeting, EHLO, TLS negotiation, authentication, and message submission. A greeting timeout happens before credentials are sent; changing passwords does not resolve it.

Run mail tests against an isolated PostgreSQL database (never production):

```bash
DATABASE_URL="$MAIL_OUTBOX_TEST_DATABASE_URL" PYTHONPATH=.:customer_facing \
  .venv/bin/python -m pytest tests/test_email.py tests/test_smtp_protocol.py tests/test_smtp_delivery.py tests/test_mail_outbox.py tests/test_quote_request_email.py tests/test_enquiry_wording.py
```

`MAIL_OUTBOX_TEST_DATABASE_URL` must also be exported to enable the PostgreSQL outbox integration tests. The local protocol tests use a loopback SMTP server and send no external email.

## Migrations

Alembic is included for schema preparation and future DB migrations.

Current workflow:

- brand-new databases are created and upgraded to `head`
- existing legacy databases with app tables but no `alembic_version` table are stamped at `head`
- runtime `init_db()` still acts as a temporary compatibility backstop for older databases

Useful commands:

```bash
./migrate_db.sh --sit
./migrate_db.sh --deploy
python3 -m backend.db_management prepare-configured-databases
```

## Seed sample data (optional)

From the project root, with the venv active:

```powershell
python -m backend.seed_once
```

This creates two sample fan products with basic RPM and efficiency graph data using the current product model.

## Deploy

Use the project scripts for normal operation:

```bash
./redeploy.sh
./backup_db_data.sh --deploy
./backup_media_data.sh --deploy
./restore_db_data.sh data/backups/your_backup_file.zip --deploy
./restore_media_data.sh data/backups/your_media_backup_file.zip --deploy
```

Legacy wrappers remain available as `./backup_bundle.sh`, `./backup_data.sh`, `./restore_bundle.sh`, and `./restore_data.sh`.

## Product and series images

Uploads (including bulk and archive imports) are decoded with Pillow. Images with
actual transparency are stored as PNG; opaque images are stored as progressive
JPEG at quality 90. Main image dimensions are preserved, EXIF orientation is
applied, and animated/multipage images use their first frame. Unreadable uploads
are rejected. Originals are not retained. Install `backend/requirements.txt` using
a Pillow build with the codecs needed by your uploads, including AVIF support.

Application startup also converts existing product and series images, updates
their database filenames, generates previews capped at 1600 pixels, and removes
superseded files and old WebP previews. Conversion can be rerun: already
progressive JPEGs and transparent PNGs are not recompressed. Missing files are
logged; an undecodable existing file stops startup with its path in the error.

Public media is streamed through the customer site without buffering the whole
file. Image responses also disable buffering in reverse proxies that honor
`X-Accel-Buffering`. Browsers control when progressive scans are painted.

## Modular website CMS

The CMS edits a page-wide layout of rows with exactly four persistent slots.
Each card has one anchor slot and can cover additional slots. Empty positions remain
empty: a row can contain cards in columns 1 and 4 while the next contains only a
card in column 3. Cards support every combination from 1 to 4 columns wide and 1 to 4 rows
high (16 sizes). Existing normal, wide, and square presets retain their saved keys. Covered slots cannot
contain other cards. There are no nested grids or column-count controls. Card groups wrap selected existing cards without changing their page-grid positions. The title-only layout diagram supports drag-and-drop;
dropping onto an occupied slot swaps the cards only if both footprints fit. Empty slots also have keyboard-
accessible “Move here” controls. The selected card's attributes are edited below
the diagram, without directional movement controls.

Cards use rich text as their single text source; the opening text labels each
card in the diagram. Separate heading and introductory-label values are folded
into the rich text on read so existing content is retained. The attributes editor
keeps content full width, with Image and Optional elements side by side, then
Card appearance and Button settings in the next row. The toolbar groups text,
adjacent list controls, paragraph formatting, links/colour, and reset controls. Its rich-text toolbar includes a
foreground text-colour picker, increase/decrease indentation, and left, center,
right, or justified paragraph alignment. A checkbox enables the single optional button;
disabled buttons retain their values but are hidden in the editor and public
renderer. A separate checkbox toggles the fixed gray gradient background and
border together. Badges and second buttons are not supported. The surface style,
corner radius, spacing, and image presentation are defined in `customer_facing/app/static/css/cms-modules.css`.
Desktop/tablet pages preserve the four positions; phones stack occupied cards in
reading order. Desktop rows grow with content; tall cards span their configured number of actual rows
rather than a fixed pixel height. Enlarging a card uses clear slots or inserts
clear rows below, preserving other cards and avoiding cuts through tall cards.
Cards shift left when necessary to keep their full width inside the four columns. Shrinking
leaves the released slots empty. Empty rows remain available for placement.

`backend/cms_modules.py` validates the row/slot contract. Existing layouts are
converted on read without modifying stored data. Old group headings, introductions,
and buttons become independent cards alongside the former items; no card contains
other cards. Saving adopts this model only for the draft. Draft and published JSON
remain separate, with no destructive rebuild or database migration required.

The CMS preview uses the same Jinja macros and stylesheet as public pages.
`POST /api/cms/preview` renders unsaved content without publishing it. Preview
buttons are inert, and the enquiry modal remains application-owned. The internal
container copies these public rendering assets so preview does not depend on a
running public service.

Saving a draft keeps the previous publication live. Publishing replaces that
snapshot. Unpublishing removes the public page while retaining its draft.
Restoring published content in the editor is an undoable local draft change.
The media library checks both draft and published layout references before
allowing deletion; public CMS images stream through the public site's media proxy.

The enquiry modal is application-owned and cannot be edited through the CMS.
Its code-based wording catalog and historical email-label compatibility are
documented in `notes/enquiry-modal-cms-audit.md`.

CMS button destinations are laid out horizontally. Enquiry triggers use automatic
page context; legacy manual airflow/pressure overrides are not emitted by the
CMS action renderer.

The shared internal rich-text editor reads the current selection to highlight active
formatting and populate style, alignment, font, size, spacing, and text-colour
controls. Mixed selections have neutral dropdowns and mixed button states. This
applies to CMS cards, products, and series.

Card buttons render at the right end of the final content line, wrapping right
onto the next line if space runs out. A trailing empty paragraph intentionally
puts the button on a separate line. The shared public/preview renderer inserts
button markup at render time; stored rich text remains separate from its action.


### Card grouping

Select at least two neighbouring cards with the layout checkboxes, then choose
**Group selected cards**. The cards must share edges and the rectangular boundary
must not enclose unselected cards. Empty slots inside that boundary are allowed.
Groups cannot overlap or contain other groups. The layout shows an orange outline
and a labelled drag handle; dragging moves every member by the same row/column
offset. A selected group also has **Move here** controls for keyboard movement.
Moves require a clear rectangle within the four page columns. Individual cards
can swap or move within their own group while retaining adjacency.

Group attributes provide an independent background-and-border toggle, plus
separate Header and Footer checkboxes and rich-text editors. Disabled sections
retain their copy. Ungrouping preserves member cards and their positions, and
asks before removing non-empty group copy; Undo restores the entire group.
Adding a card to an enclosed empty slot joins it to the group. Duplicated cards
are placed outside groups. Removing the last member requires ungrouping first.

Group records are stored in `groups` on the first layout row and reference card
IDs. The server sanitizes group rich text and validates membership, adjacency,
rectangular exclusion, and non-overlap. Normal cards remain flat row-slot entries.
Group wrappers in the public site and preview use CSS subgrid to inherit the
page's columns and row tracks. Optional header/footer tracks are shared by the
whole page; phone layouts stack each group and its members together.


Group size controls grow or shrink each edge by one page slot. Growing reserves
empty slots without moving cards; shrinking cannot cut into any member's full
footprint. Controls disable at page edges or when they would enclose another card
or overlap another group. Growing down appends clear rows when needed. Explicit
`bounds` (zero-based row/column, width/height) persist with each group, including
empty margins, and follow dragging, copying, and row insertion/removal. Older
groups without bounds derive their initial boundary from their member cards.

CMS cards and groups use the public catalogue's `--catalogue-shadow`, with the
same fallback in the isolated preview. Disabling a surface also removes its
shadow, independently for groups and member cards.


The group size panel sits beside group appearance on desktop. A concentric
resize dial uses the outer orange ring to grow and the inner blue circle to
shrink. Arrows point outwards/inwards respectively; each sector is a native
keyboard-accessible button with a descriptive label and a reason when disabled.
Availability is derived directly from current card footprints and reserved group
boundaries, including after moving cards while the group editor remains mounted.


Spanning photo cards fit their images within the shared rows using a flexible
image area (at least 8rem on desktop), preserving the complete image with
`object-fit: contain`. Their natural photo height no longer inflates neighbouring
cards or group headings. Header/footer tracks use `fit-content(0px)` so spanning
content cannot allocate extra blank space to those copy-only tracks. Images in
phone layouts retain their natural responsive sizing. Group copy also resets
first-block top margins in the isolated preview. Stored rich text and deliberate
blank paragraphs remain unchanged.


### Rich-text typography presets

Every internal rich-text instance (CMS cards/group copy, products and series)
uses `RichTextEditor.svelte` and the single catalogue in
`frontend/src/lib/editor/richTextStyles.js`. The always-visible style menu offers
Page title, Section heading, Subheading, Small heading, Lead paragraph, Body text,
and Small print. The heading scale is 36/28/22/18px; reading styles are 18/16/14px
at a 16px root, with coordinated line heights, weights and tracking.

Presets apply at block level, remove conflicting old font-size/family overrides,
and retain text, links, emphasis, colour, alignment and lists. Existing saved
content is not migrated automatically. An inert `data-text-style` marker
hydrates the style selector, and inline font metrics survive the shared sanitizer
into public content and document templates. `line-height` and `letter-spacing`
are allowed text properties. Products, series and CMS content use the same rules.

`customer_facing/app/static/css/rich-text.css` supplies shared paragraph rhythm:
it is imported by the internal editor and loaded by public pages and the isolated
CMS preview. Both frontend-builder and backend runtime images copy this asset.


## Bulk workbook failure recovery

Workbook analysis and imports run as background jobs. Each graph sheet and
structured table row has its own database transaction; nested CRUD saves flush
until that transaction commits. A failed unit rolls back its changes and counters
without undoing earlier units or poisoning later work. Uploads containing duplicate
sheet/table names (including case variants) are rejected before database writes.

After saving data, product and series graph/image updates run independently.
Failures appear in the persisted report with record IDs; the page's **Retry failed
graph/image updates** action starts a job containing only those failed records.
It does not re-import workbook data. File operations are not database transactions;
an interrupted image update may need this retry to reconcile its generated files.

**Select failed sheets for retry** selects only errored graph sheets for review.
The retry manifest restricts processing to the selected names, rejects missing
names, and skips unrelated sheets. After a page reload, re-select the original
files and reload the saved report before selecting failed sheets.

The browser retains the latest job ID per signed-in username and reconnects on
return. Temporary status/report read failures retry automatically; upload and retry
POSTs never repeat automatically. **Check existing job / reload report** reconnects
without creating another import. Browser storage is optional; if disabled, automatic
reconnection after a reload is unavailable. A server restart still interrupts running
jobs: saved units remain committed, and operators should review/re-analyse before
retrying data imports. Reports are stored in `data/bulk_imports/reports/`.
