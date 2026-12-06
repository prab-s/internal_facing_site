# Customer catalogue PDF previews

The Products listing and generated series spec sheets have Preview buttons next to their existing PDF links. Individual product PDFs are unchanged.

A native dialog contains the shared viewer: cover on its own, then paired pages on desktop; single pages below 768px. Controls support zoom, page jumps, keyboard arrows, document bookmarks or lazily loaded thumbnails, and PDF downloads. Escape or Close restores focus to the original button.

Public media endpoints `/api/public/media/pdf-preview/metadata` and `/api/public/media/pdf-preview/page` resolve only the full catalogue or named PDFs in the series PDF directory. The customer-facing site's existing media proxy forwards these same-origin requests. The browser receives JSON and individual JPEG pages, never the original PDF unless the visitor chooses its download link.

The backend uses the existing pypdf dependency for page counts/bookmarks and Poppler's `pdftoppm` for rendering. The backend Containerfile installs `poppler-utils`; rebuild the backend image as well as the customer-facing image before deployment. No database migration is needed.

Previews are generated on demand as quality-92 progressive JPEGs at 240 (thumbnails), 2000 (normal view), 3200 or 4800 (zoom) pixels on the longest edge, cached under the OS temporary directory (`vent-tech-pdf-previews-v2`), and keyed by source path, modification time and size. Changed documents receive a new version; stale page requests return 409. Rendering is limited to two concurrent jobs per process and a 60-second timeout. Temporary previews can be deleted safely and will regenerate; old versions remain until the OS temporary directory is cleaned.

Validation: `tests/test_pdf_preview.py` covers rendering, concurrent requests, source/version changes, supported dimensions, page bounds, path restrictions, endpoint responses and route ordering. A Playwright browser smoke check covered desktop/mobile navigation, zoom, thumbnails, Escape, focus restoration and failure fallback, and confirmed no original-PDF request during preview.


Catalogue availability fix: product, series and product-type PDF regeneration, changes to series order, and type removal now invalidate the published combined catalogue using a separate token instead of deleting every copy. The last published PDF remains available until the next combined build succeeds. Combined builds write into a hidden staging directory and atomically replace the published PDF only after completion. The public catalogue metadata includes `stale`; invalidations during generation remain unacknowledged so callers can detect that another refresh is needed. A failed build keeps the previous download intact. Tests in `test_catalogue_pdf_lifecycle.py` cover this behavior.


Zoom interaction: zoom controls resize the existing page elements synchronously, without rebuilding the spread or resetting its scroll position. PDF metadata supplies page aspect ratios (including rotation), so spread geometry is reserved before images load. Higher-resolution images decode offscreen and replace the existing image sources only when ready; slower responses cannot overwrite a sharper image or a later spread. Zooming out reuses the already loaded image. Stable scrollbar space prevents page fitting from changing when zoom introduces scrollbars.
