# Product PDF identity fix

Production records 156 (UDC / 500-150) and 275 (AX5 / 500-150) both resolved to `product_printed_500_150_20261116_020512.pdf`. That file contains UDC specifications. Model-only filenames allowed the latest PDF for either product to be offered for both. The same collision exists for model 500-300, and other repeated model names can be affected.

New printed product PDFs use `product_printed_record-{product.id}_{timestamp}.pdf`. Product URLs, sizes, and the product-PDF paths used by combined PDFs resolve the same product-owned file. Identity remains stable when a product is renamed. The hyphen in `record-` separates the new namespace from old sanitized model names, which contain underscores.

For compatibility, model-only printed, online, and legacy PDF files remain available only when exactly one persisted product has that normalized model. Ambiguous old files are not offered or reused in combined PDF generation. No catalogue rows or files were deleted or rewritten by this fix.

Validation: five new regression cases plus the three existing product-type PDF tests pass. Regressions cover duplicate model names, punctuation collisions, content identity during generation, URL/path/size agreement, renamed products, and safe legacy fallback. Separate temporary renders using the production browser, templates, and ORM records successfully produced an AX5 PDF containing AX5 (without UDC), and a UDC PDF containing UDC (without AX5). These temporary renders used the running generator with explicit separate output paths; the identity fix was tested locally, not deployed.

Deployment follow-up: deploy the backend fix, regenerate the affected product PDFs (both records for repeated names), and refresh the public catalogue cache. Until regeneration, products with ambiguous legacy files intentionally have no download rather than a download for another product. Regenerate affected combined series/type/catalogue PDFs as appropriate, because existing assembled documents may already contain the wrong product pages. Historical cached download links and previously downloaded files are not rewritten.
