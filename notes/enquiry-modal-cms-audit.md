# Enquiry modal: application-owned workflow

The enquiry modal is not editable through the CMS. This includes wording, fields,
validation, conditional paths, confirmation, and layout. Changes are made in code.
There is no Enquiry wording tab or wording-management API.

The copy catalog is `customer_facing/app/enquiry_wording.json`; it supplies the
public template, JavaScript display labels, and email labels. The public form does
not read CMS wording records. Previously saved CMS drafts are not deleted, but
have no effect on the modal.

The stable request paths remain:

- `standard`: quote the current product/series with applicable performance targets
  and an optional graph screenshot uploaded after submission.
- `tailored`: selecting attributes reveals corresponding required specification
  inputs. Unselected inputs are disabled and omitted from tailored requirements.
- `unsure`: equipment/application, room/space size, three-phase supply, constraints.

Contact details, notes, confirmation, team/customer emails, trigger defaults, and
performance context continue to work. CMS buttons may open the modal, but cannot
edit its contents. Existing enquiry records retain their saved wording snapshots
so historical emails do not change when application copy changes.
