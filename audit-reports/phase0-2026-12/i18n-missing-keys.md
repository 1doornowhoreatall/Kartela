# i18n key audit - Kartela.al (Phase 0, FE-02)

- Generated: 2026-12-21T00:00:14.866Z by `scripts/check-i18n.mjs`
- Mode: parity-gating only (missing keys reported, not gating)
- Files scanned: 215 (.ts/.tsx under `frontend/src`)

## Summary

| Check | Result |
|---|---|
| en bundle keys | 1508 |
| sq bundle keys | 1508 |
| en/sq parity | HOLDS - key sets identical |
| Static t() calls scanned | 1904 |
| Dynamic t() calls (counted, excluded) | 18 |
| Non-literal t() calls (counted, excluded) | 16 |
| Distinct static keys used | 1404 |
| Used-but-missing in **en** | 179 |
| Used-but-missing in **sq** | 179 |
| Inline-fallback-masked static t() calls | 798 |

## en/sq parity

Parity holds: the en and sq `common.json` bundles expose the same 1508 dot-joined keys.
## Used-but-missing keys (worklist)

Grouped by namespace (top-level key of the bundle). 179 key(s) missing in en, 179 missing in sq.

### `admin` (64 keys)

| Key | Missing in | Referenced at |
|---|---|---|
| `admin.blog.category` | en, sq | `frontend/src/app/admin/blog/new/page.tsx:131`, `frontend/src/app/admin/blog/page.tsx:113`, `frontend/src/app/admin/blog/[id]/edit/page.tsx:157` |
| `admin.blog.content` | en, sq | `frontend/src/app/admin/blog/new/page.tsx:157`, `frontend/src/app/admin/blog/[id]/edit/page.tsx:181` |
| `admin.blog.create` | en, sq | `frontend/src/app/admin/blog/new/page.tsx:225`, `frontend/src/app/admin/blog/page.tsx:98` |
| `admin.blog.create_post` | en, sq | `frontend/src/app/admin/blog/new/page.tsx:85` |
| `admin.blog.created` | en, sq | `frontend/src/app/admin/blog/new/page.tsx:67` |
| `admin.blog.date` | en, sq | `frontend/src/app/admin/blog/page.tsx:115` |
| `admin.blog.delete` | en, sq | `frontend/src/app/admin/blog/page.tsx:85`, `frontend/src/app/admin/blog/page.tsx:176` |
| `admin.blog.delete_confirm` | en, sq | `frontend/src/app/admin/blog/page.tsx:84` |
| `admin.blog.delete_post` | en, sq | `frontend/src/app/admin/blog/page.tsx:83` |
| `admin.blog.deleted` | en, sq | `frontend/src/app/admin/blog/page.tsx:67` |
| `admin.blog.draft` | en, sq | `frontend/src/app/admin/blog/page.tsx:156`, `frontend/src/app/admin/help/page.tsx:158` |
| `admin.blog.edit_post` | en, sq | `frontend/src/app/admin/blog/[id]/edit/page.tsx:113` |
| `admin.blog.excerpt` | en, sq | `frontend/src/app/admin/blog/new/page.tsx:144`, `frontend/src/app/admin/blog/[id]/edit/page.tsx:169` |
| `admin.blog.failed_create` | en, sq | `frontend/src/app/admin/blog/new/page.tsx:70` |
| `admin.blog.failed_delete` | en, sq | `frontend/src/app/admin/blog/page.tsx:71` |
| `admin.blog.failed_load` | en, sq | `frontend/src/app/admin/blog/page.tsx:40`, `frontend/src/app/admin/blog/[id]/edit/page.tsx:51` |
| `admin.blog.failed_toggle` | en, sq | `frontend/src/app/admin/blog/page.tsx:58` |
| `admin.blog.failed_update` | en, sq | `frontend/src/app/admin/blog/[id]/edit/page.tsx:90` |
| `admin.blog.featured` | en, sq | `frontend/src/app/admin/blog/new/page.tsx:193`, `frontend/src/app/admin/blog/[id]/edit/page.tsx:215` |
| `admin.blog.fill_details` | en, sq | `frontend/src/app/admin/blog/new/page.tsx:96` |
| `admin.blog.image_url` | en, sq | `frontend/src/app/admin/blog/new/page.tsx:171`, `frontend/src/app/admin/blog/[id]/edit/page.tsx:194` |
| `admin.blog.no_posts` | en, sq | `frontend/src/app/admin/blog/page.tsx:186` |
| `admin.blog.not_found` | en, sq | `frontend/src/app/admin/blog/[id]/edit/page.tsx:36` |
| `admin.blog.post_details` | en, sq | `frontend/src/app/admin/blog/new/page.tsx:95`, `frontend/src/app/admin/blog/[id]/edit/page.tsx:123` |
| `admin.blog.post_title` | en, sq | `frontend/src/app/admin/blog/new/page.tsx:102`, `frontend/src/app/admin/blog/page.tsx:112`, `frontend/src/app/admin/blog/[id]/edit/page.tsx:130` |
| `admin.blog.published` | en, sq | `frontend/src/app/admin/blog/new/page.tsx:206`, `frontend/src/app/admin/blog/page.tsx:55`, `frontend/src/app/admin/blog/page.tsx:152` +4 more |
| `admin.blog.slug` | en, sq | `frontend/src/app/admin/blog/new/page.tsx:118`, `frontend/src/app/admin/blog/[id]/edit/page.tsx:145` |
| `admin.blog.status` | en, sq | `frontend/src/app/admin/blog/page.tsx:114`, `frontend/src/app/admin/help/page.tsx:114` |
| `admin.blog.title` | en, sq | `frontend/src/app/admin/blog/page.tsx:91`, `frontend/src/app/admin/layout.tsx:23` |
| `admin.blog.total` | en, sq | `frontend/src/app/admin/blog/page.tsx:93` |
| `admin.blog.unpublished` | en, sq | `frontend/src/app/admin/blog/page.tsx:55` |
| `admin.blog.update_details` | en, sq | `frontend/src/app/admin/blog/[id]/edit/page.tsx:124` |
| `admin.blog.updated` | en, sq | `frontend/src/app/admin/blog/[id]/edit/page.tsx:87` |
| `admin.help.article_details` | en, sq | `frontend/src/app/admin/help/new/page.tsx:95`, `frontend/src/app/admin/help/[id]/edit/page.tsx:114` |
| `admin.help.article_title` | en, sq | `frontend/src/app/admin/help/new/page.tsx:102`, `frontend/src/app/admin/help/page.tsx:111`, `frontend/src/app/admin/help/[id]/edit/page.tsx:121` |
| `admin.help.category` | en, sq | `frontend/src/app/admin/help/new/page.tsx:132`, `frontend/src/app/admin/help/page.tsx:112`, `frontend/src/app/admin/help/[id]/edit/page.tsx:149` |
| `admin.help.content` | en, sq | `frontend/src/app/admin/help/new/page.tsx:185`, `frontend/src/app/admin/help/[id]/edit/page.tsx:199` |
| `admin.help.create` | en, sq | `frontend/src/app/admin/help/new/page.tsx:226`, `frontend/src/app/admin/help/page.tsx:97` |
| `admin.help.create_article` | en, sq | `frontend/src/app/admin/help/new/page.tsx:85` |
| `admin.help.created` | en, sq | `frontend/src/app/admin/help/new/page.tsx:67` |
| `admin.help.delete` | en, sq | `frontend/src/app/admin/help/page.tsx:84`, `frontend/src/app/admin/help/page.tsx:175` |
| `admin.help.delete_article` | en, sq | `frontend/src/app/admin/help/page.tsx:82` |
| `admin.help.delete_confirm` | en, sq | `frontend/src/app/admin/help/page.tsx:83` |
| `admin.help.deleted` | en, sq | `frontend/src/app/admin/help/page.tsx:66` |
| `admin.help.edit_article` | en, sq | `frontend/src/app/admin/help/[id]/edit/page.tsx:104` |
| `admin.help.excerpt` | en, sq | `frontend/src/app/admin/help/new/page.tsx:172`, `frontend/src/app/admin/help/[id]/edit/page.tsx:187` |
| `admin.help.failed_create` | en, sq | `frontend/src/app/admin/help/new/page.tsx:70` |
| `admin.help.failed_delete` | en, sq | `frontend/src/app/admin/help/page.tsx:70` |
| `admin.help.failed_load` | en, sq | `frontend/src/app/admin/help/page.tsx:39`, `frontend/src/app/admin/help/[id]/edit/page.tsx:51` |
| `admin.help.failed_toggle` | en, sq | `frontend/src/app/admin/help/page.tsx:57` |
| `admin.help.failed_update` | en, sq | `frontend/src/app/admin/help/[id]/edit/page.tsx:81` |
| `admin.help.fill_details` | en, sq | `frontend/src/app/admin/help/new/page.tsx:96` |
| `admin.help.icon` | en, sq | `frontend/src/app/admin/help/new/page.tsx:148`, `frontend/src/app/admin/help/[id]/edit/page.tsx:164` |
| `admin.help.no_articles` | en, sq | `frontend/src/app/admin/help/page.tsx:185` |
| `admin.help.not_found` | en, sq | `frontend/src/app/admin/help/[id]/edit/page.tsx:36` |
| `admin.help.order` | en, sq | `frontend/src/app/admin/help/page.tsx:113` |
| `admin.help.order_index` | en, sq | `frontend/src/app/admin/help/new/page.tsx:159`, `frontend/src/app/admin/help/[id]/edit/page.tsx:174` |
| `admin.help.published` | en, sq | `frontend/src/app/admin/help/page.tsx:54` |
| `admin.help.slug` | en, sq | `frontend/src/app/admin/help/new/page.tsx:118`, `frontend/src/app/admin/help/[id]/edit/page.tsx:136` |
| `admin.help.title` | en, sq | `frontend/src/app/admin/help/page.tsx:90`, `frontend/src/app/admin/layout.tsx:24` |
| `admin.help.total` | en, sq | `frontend/src/app/admin/help/page.tsx:92` |
| `admin.help.unpublished` | en, sq | `frontend/src/app/admin/help/page.tsx:54` |
| `admin.help.update_details` | en, sq | `frontend/src/app/admin/help/[id]/edit/page.tsx:115` |
| `admin.help.updated` | en, sq | `frontend/src/app/admin/help/[id]/edit/page.tsx:78` |

### `billing_desk` (2 keys)

| Key | Missing in | Referenced at |
|---|---|---|
| `billing_desk.discount_amount` | en, sq | `frontend/src/components/dashboard/billing-page.tsx:496` |
| `billing_desk.discount_percent` | en, sq | `frontend/src/components/dashboard/billing-page.tsx:461` |

### `blog` (1 key)

| Key | Missing in | Referenced at |
|---|---|---|
| `blog.read_more` | en, sq | `frontend/src/app/blog/page.tsx:73` |

### `calendar` (8 keys)

| Key | Missing in | Referenced at |
|---|---|---|
| `calendar.all_doctors` | en, sq | `frontend/src/components/dashboard/calendar-page.tsx:502` |
| `calendar.next_month` | en, sq | `frontend/src/components/dashboard/calendar-page.tsx:617` |
| `calendar.prev_month` | en, sq | `frontend/src/components/dashboard/calendar-page.tsx:604` |
| `calendar.reschedule` | en, sq | `frontend/src/components/dashboard/calendar-page.tsx:936` |
| `calendar.reschedule_btn` | en, sq | `frontend/src/components/dashboard/calendar-page.tsx:1016` |
| `calendar.reschedule_error` | en, sq | `frontend/src/components/dashboard/calendar-page.tsx:303`, `frontend/src/components/dashboard/calendar-page.tsx:418` |
| `calendar.reschedule_success` | en, sq | `frontend/src/components/dashboard/calendar-page.tsx:300`, `frontend/src/components/dashboard/calendar-page.tsx:412` |
| `calendar.reschedule_title` | en, sq | `frontend/src/components/dashboard/calendar-page.tsx:958` |

### `common` (6 keys)

| Key | Missing in | Referenced at |
|---|---|---|
| `common.day` | en, sq | `frontend/src/app/dashboard/availability/page.tsx:329` |
| `common.edit` | en, sq | `frontend/src/components/dashboard/patient-detail-page.tsx:200` |
| `common.prev` | en, sq | `frontend/src/app/dashboard/inventory/page.tsx:582`, `frontend/src/app/dashboard/inventory/page.tsx:738` |
| `common.saved` | en, sq | `frontend/src/app/dashboard/patients/new/page.tsx:152`, `frontend/src/app/dashboard/settings/branding/page.tsx:187`, `frontend/src/app/dashboard/settings/branding/page.tsx:228` +4 more |
| `common.saving` | en, sq | `frontend/src/app/dashboard/settings/branding/page.tsx:251`, `frontend/src/app/dashboard/settings/page.tsx:337` |
| `common.type` | en, sq | `frontend/src/app/dashboard/availability/page.tsx:552` |

### `contact` (5 keys)

| Key | Missing in | Referenced at |
|---|---|---|
| `contact.inquiry_demo` | en, sq | `frontend/src/app/contact/page.tsx:238` |
| `contact.inquiry_general` | en, sq | `frontend/src/app/contact/page.tsx:237` |
| `contact.inquiry_partnership` | en, sq | `frontend/src/app/contact/page.tsx:241` |
| `contact.inquiry_pricing` | en, sq | `frontend/src/app/contact/page.tsx:240` |
| `contact.inquiry_support` | en, sq | `frontend/src/app/contact/page.tsx:239` |

### `dashboard` (5 keys)

| Key | Missing in | Referenced at |
|---|---|---|
| `dashboard.appointments_trend` | en, sq | `frontend/src/components/dashboard/page.tsx:1073` |
| `dashboard.last_30_days` | en, sq | `frontend/src/components/dashboard/page.tsx:1074`, `frontend/src/components/dashboard/page.tsx:1082`, `frontend/src/components/dashboard/page.tsx:1091` |
| `dashboard.new_patients_trend` | en, sq | `frontend/src/components/dashboard/page.tsx:1090` |
| `dashboard.no_trend_data` | en, sq | `frontend/src/components/dashboard/TrendChart.tsx:47` |
| `dashboard.revenue_trend` | en, sq | `frontend/src/components/dashboard/page.tsx:1081` |

### `errors` (1 key)

| Key | Missing in | Referenced at |
|---|---|---|
| `errors.not_found` | en, sq | `frontend/src/app/dashboard/inventory/not-found.tsx:18` |

### `inventory` (2 keys)

| Key | Missing in | Referenced at |
|---|---|---|
| `inventory.edit_item` | en, sq | `frontend/src/app/dashboard/inventory/page.tsx:758` |
| `inventory.showing` | en, sq | `frontend/src/app/dashboard/inventory/page.tsx:574`, `frontend/src/app/dashboard/inventory/page.tsx:730` |

### `labs` (1 key)

| Key | Missing in | Referenced at |
|---|---|---|
| `labs.pdf_failed` | en, sq | `frontend/src/app/dashboard/labs/[id]/page.tsx:181` |

### `landing` (4 keys)

| Key | Missing in | Referenced at |
|---|---|---|
| `landing.demo_appointment_confirmed` | en, sq | `frontend/src/app/page.tsx:499` |
| `landing.demo_lab_results` | en, sq | `frontend/src/app/page.tsx:508` |
| `landing.demo_new_prescription` | en, sq | `frontend/src/app/page.tsx:490` |
| `landing.no_credit_card` | en, sq | `frontend/src/app/page.tsx:426` |

### `login` (2 keys)

| Key | Missing in | Referenced at |
|---|---|---|
| `login.email_or_username` | en, sq | `frontend/src/app/(auth)/login/page.tsx:198` |
| `login.identifier_placeholder` | en, sq | `frontend/src/app/(auth)/login/page.tsx:205` |

### `patient_file` (8 keys)

| Key | Missing in | Referenced at |
|---|---|---|
| `patient_file.edit_patient` | en, sq | `frontend/src/components/dashboard/patient-detail-page.tsx:472` |
| `patient_file.patient_updated` | en, sq | `frontend/src/components/dashboard/patient-detail-page.tsx:462` |
| `patient_file.record_vitals` | en, sq | `frontend/src/components/dashboard/patient-detail-page.tsx:604` |
| `patient_file.soap_pdf_failed` | en, sq | `frontend/src/components/dashboard/patient-detail-page.tsx:152` |
| `patient_file.summary_pdf_failed` | en, sq | `frontend/src/components/dashboard/patient-detail-page.tsx:112`, `frontend/src/components/dashboard/patient-detail-page.tsx:136` |
| `patient_file.update_failed` | en, sq | `frontend/src/components/dashboard/patient-detail-page.tsx:465` |
| `patient_file.vitals_failed` | en, sq | `frontend/src/components/dashboard/patient-detail-page.tsx:587` |
| `patient_file.vitals_recorded` | en, sq | `frontend/src/components/dashboard/patient-detail-page.tsx:583` |

### `patients` (12 keys)

| Key | Missing in | Referenced at |
|---|---|---|
| `patients.add_first_patient` | en, sq | `frontend/src/components/dashboard/patients-page.tsx:239` |
| `patients.add_new_for` | en, sq | `frontend/src/components/dashboard/patients-page.tsx:233` |
| `patients.create_continue` | en, sq | `frontend/src/app/dashboard/patients/new/page.tsx:228` |
| `patients.created_success` | en, sq | `frontend/src/app/dashboard/patients/new/page.tsx:240` |
| `patients.diastolic` | en, sq | `frontend/src/components/dashboard/patient-detail-page.tsx:595` |
| `patients.height` | en, sq | `frontend/src/components/dashboard/patient-detail-page.tsx:600` |
| `patients.no_results_for` | en, sq | `frontend/src/components/dashboard/patients-page.tsx:221` |
| `patients.record_vitals` | en, sq | `frontend/src/components/dashboard/patient-detail-page.tsx:254` |
| `patients.save_section` | en, sq | `frontend/src/app/dashboard/patients/new/page.tsx:250`, `frontend/src/app/dashboard/patients/new/page.tsx:281`, `frontend/src/app/dashboard/patients/new/page.tsx:321` +1 more |
| `patients.systolic` | en, sq | `frontend/src/components/dashboard/patient-detail-page.tsx:594` |
| `patients.view_patient` | en, sq | `frontend/src/app/dashboard/patients/new/page.tsx:374` |
| `patients.weight` | en, sq | `frontend/src/components/dashboard/patient-detail-page.tsx:599` |

### `prescriptions` (15 keys)

| Key | Missing in | Referenced at |
|---|---|---|
| `prescriptions.audit_failed` | en, sq | `frontend/src/components/dashboard/prescription-audit-modal.tsx:93` |
| `prescriptions.changed_by` | en, sq | `frontend/src/components/dashboard/prescription-audit-modal.tsx:184` |
| `prescriptions.date` | en, sq | `frontend/src/components/dashboard/prescription-audit-modal.tsx:177` |
| `prescriptions.edit` | en, sq | `frontend/src/app/dashboard/prescriptions/page.tsx:256` |
| `prescriptions.edit_failed` | en, sq | `frontend/src/components/dashboard/edit-prescription-modal.tsx:128` |
| `prescriptions.edit_prescription` | en, sq | `frontend/src/components/dashboard/edit-prescription-modal.tsx:142` |
| `prescriptions.edit_success` | en, sq | `frontend/src/components/dashboard/edit-prescription-modal.tsx:124` |
| `prescriptions.finalized_readonly` | en, sq | `frontend/src/components/dashboard/edit-prescription-modal.tsx:94` |
| `prescriptions.finalized_readonly_notice` | en, sq | `frontend/src/components/dashboard/edit-prescription-modal.tsx:158` |
| `prescriptions.history` | en, sq | `frontend/src/app/dashboard/prescriptions/page.tsx:267` |
| `prescriptions.load_failed` | en, sq | `frontend/src/components/dashboard/edit-prescription-modal.tsx:66` |
| `prescriptions.new_value` | en, sq | `frontend/src/components/dashboard/prescription-audit-modal.tsx:204` |
| `prescriptions.old_value` | en, sq | `frontend/src/components/dashboard/prescription-audit-modal.tsx:198` |
| `prescriptions.pdf_failed` | en, sq | `frontend/src/app/dashboard/prescriptions/page.tsx:108` |
| `prescriptions.save_changes` | en, sq | `frontend/src/components/dashboard/edit-prescription-modal.tsx:266` |

### `register` (1 key)

| Key | Missing in | Referenced at |
|---|---|---|
| `register.no_plans` | en, sq | `frontend/src/app/(auth)/register/page.tsx:295` |

### `reports` (1 key)

| Key | Missing in | Referenced at |
|---|---|---|
| `reports.executive_overview` | en, sq | `frontend/src/app/dashboard/reports/page.tsx:76` |

### `settings` (27 keys)

| Key | Missing in | Referenced at |
|---|---|---|
| `settings.branding.logo_hint` | en, sq | `frontend/src/app/dashboard/settings/branding/page.tsx:144` |
| `settings.branding.logo_url` | en, sq | `frontend/src/app/dashboard/settings/branding/page.tsx:139` |
| `settings.branding.pdf_desc` | en, sq | `frontend/src/app/dashboard/settings/branding/page.tsx:197` |
| `settings.branding.pdf_footer` | en, sq | `frontend/src/app/dashboard/settings/branding/page.tsx:213` |
| `settings.branding.pdf_footer_placeholder` | en, sq | `frontend/src/app/dashboard/settings/branding/page.tsx:215` |
| `settings.branding.pdf_header` | en, sq | `frontend/src/app/dashboard/settings/branding/page.tsx:206` |
| `settings.branding.pdf_header_placeholder` | en, sq | `frontend/src/app/dashboard/settings/branding/page.tsx:208` |
| `settings.branding.pdf_saved` | en, sq | `frontend/src/app/dashboard/settings/branding/page.tsx:81` |
| `settings.branding.pdf_title` | en, sq | `frontend/src/app/dashboard/settings/branding/page.tsx:196` |
| `settings.branding.primary_color` | en, sq | `frontend/src/app/dashboard/settings/branding/page.tsx:158` |
| `settings.branding.save_failed` | en, sq | `frontend/src/app/dashboard/settings/branding/page.tsx:66`, `frontend/src/app/dashboard/settings/branding/page.tsx:83` |
| `settings.branding.save_pdf` | en, sq | `frontend/src/app/dashboard/settings/branding/page.tsx:223` |
| `settings.branding.save_visuals` | en, sq | `frontend/src/app/dashboard/settings/branding/page.tsx:182` |
| `settings.branding.secondary_color` | en, sq | `frontend/src/app/dashboard/settings/branding/page.tsx:167` |
| `settings.branding.stamp_hint` | en, sq | `frontend/src/app/dashboard/settings/branding/page.tsx:152` |
| `settings.branding.stamp_url` | en, sq | `frontend/src/app/dashboard/settings/branding/page.tsx:149` |
| `settings.branding.subtitle` | en, sq | `frontend/src/app/dashboard/settings/branding/page.tsx:104` |
| `settings.branding.title` | en, sq | `frontend/src/app/dashboard/settings/branding/page.tsx:101` |
| `settings.branding.visuals_desc` | en, sq | `frontend/src/app/dashboard/settings/branding/page.tsx:130` |
| `settings.branding.visuals_saved` | en, sq | `frontend/src/app/dashboard/settings/branding/page.tsx:64` |
| `settings.branding.visuals_title` | en, sq | `frontend/src/app/dashboard/settings/branding/page.tsx:129` |
| `settings.paper_a4_desc` | en, sq | `frontend/src/app/dashboard/settings/page.tsx:169` |
| `settings.paper_a5_desc` | en, sq | `frontend/src/app/dashboard/settings/page.tsx:170` |
| `settings.paper_thermal_desc` | en, sq | `frontend/src/app/dashboard/settings/page.tsx:171` |
| `settings.printer_subtitle` | en, sq | `frontend/src/app/dashboard/settings/page.tsx:165` |
| `settings.printer_title` | en, sq | `frontend/src/app/dashboard/settings/page.tsx:162` |
| `settings.save_failed` | en, sq | `frontend/src/app/dashboard/settings/page.tsx:184` |

### `soap` (1 key)

| Key | Missing in | Referenced at |
|---|---|---|
| `soap.remove_medication` | en, sq | `frontend/src/components/dashboard/soap-page.tsx:818`, `frontend/src/components/dashboard/soap-page.tsx:819`, `frontend/src/components/dashboard/soap-page.tsx:958` +1 more |

### `users` (13 keys)

| Key | Missing in | Referenced at |
|---|---|---|
| `users.activate` | en, sq | `frontend/src/components/dashboard/users-page.tsx:250` |
| `users.activated` | en, sq | `frontend/src/components/dashboard/users-page.tsx:123` |
| `users.active_account` | en, sq | `frontend/src/components/dashboard/users-page.tsx:449` |
| `users.deactivate` | en, sq | `frontend/src/components/dashboard/users-page.tsx:250` |
| `users.deactivated` | en, sq | `frontend/src/components/dashboard/users-page.tsx:123` |
| `users.edit_staff` | en, sq | `frontend/src/components/dashboard/users-page.tsx:382` |
| `users.edit_user` | en, sq | `frontend/src/components/dashboard/users-page.tsx:239` |
| `users.editing` | en, sq | `frontend/src/components/dashboard/users-page.tsx:391` |
| `users.new_password` | en, sq | `frontend/src/components/dashboard/users-page.tsx:455` |
| `users.save_changes` | en, sq | `frontend/src/components/dashboard/users-page.tsx:480` |
| `users.toggle_failed` | en, sq | `frontend/src/components/dashboard/users-page.tsx:126` |
| `users.update_failed` | en, sq | `frontend/src/components/dashboard/users-page.tsx:114` |
| `users.update_success` | en, sq | `frontend/src/components/dashboard/users-page.tsx:110` |

## Inline-fallback-masked t() calls

Static t() calls carrying an inline fallback: **798**.

These mask missing keys at runtime (i18next renders the fallback instead of
failing), which is why FE-02 gaps stay invisible until --strict gating.

| Fallback pattern | Count |
|---|---|
| Second string argument `t(key, fallback)` | 793 |
| Options object with string `defaultValue` | 3 |
| Followed by `|| literal` | 2 |

Additionally, 11 dynamic template-literal t() call(s) also carry a
fallback/expression argument; they are counted but excluded from the worklist.

### Masked calls aggregated by key

| Key | Masked occurrences | Patterns | Example sites |
|---|---|---|---|
| `common.cancel` | 15 | second-string-arg | `frontend/src/app/admin/blog/page.tsx:86`, `frontend/src/app/admin/help/page.tsx:85` +13 more |
| `errors.page_error` | 13 | second-string-arg | `frontend/src/app/dashboard/availability/error.tsx:23`, `frontend/src/app/dashboard/availability/error.tsx:37` +11 more |
| `common.try_again` | 9 | second-string-arg | `frontend/src/app/dashboard/availability/error.tsx:53`, `frontend/src/app/dashboard/billing/error.tsx:48` +7 more |
| `common.loading` | 8 | second-string-arg | `frontend/src/app/dashboard/appointments/new/loading.tsx:10`, `frontend/src/app/dashboard/imaging/loading.tsx:10` +6 more |
| `common.save` | 7 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:828`, `frontend/src/components/dashboard/patient-detail-page.tsx:555` +5 more |
| `common.saved` | 7 | second-string-arg | `frontend/src/app/dashboard/patients/new/page.tsx:152`, `frontend/src/app/dashboard/settings/branding/page.tsx:187` +5 more |
| `errors.something_wrong_loading` | 7 | second-string-arg | `frontend/src/app/dashboard/availability/error.tsx:40`, `frontend/src/app/dashboard/billing/error.tsx:40` +5 more |
| `errors.failed_load` | 6 | second-string-arg | `frontend/src/app/dashboard/availability/error.tsx:24`, `frontend/src/app/dashboard/billing/error.tsx:24` +4 more |
| `errors.error_id` | 5 | second-string-arg | `frontend/src/app/dashboard/availability/error.tsx:44`, `frontend/src/app/dashboard/inventory/error.tsx:44` +3 more |
| `admin.blog.published` | 4 | second-string-arg | `frontend/src/app/admin/blog/new/page.tsx:206`, `frontend/src/app/admin/blog/[id]/edit/page.tsx:228` +2 more |
| `admin.plans.back` | 4 | second-string-arg | `frontend/src/app/admin/blog/new/page.tsx:83`, `frontend/src/app/admin/blog/[id]/edit/page.tsx:111` +2 more |
| `admin.plans.cancel` | 4 | second-string-arg | `frontend/src/app/admin/blog/new/page.tsx:217`, `frontend/src/app/admin/blog/[id]/edit/page.tsx:239` +2 more |
| `dashboard.completed_count` | 4 | second-string-arg | `frontend/src/components/dashboard/page.tsx:266`, `frontend/src/components/dashboard/page.tsx:296` +2 more |
| `dashboard.patient` | 4 | second-string-arg | `frontend/src/components/dashboard/page.tsx:623`, `frontend/src/components/dashboard/page.tsx:699` +2 more |
| `dashboard.status_lbl` | 4 | second-string-arg | `frontend/src/components/dashboard/page.tsx:625`, `frontend/src/components/dashboard/page.tsx:701` +2 more |
| `patients.save_section` | 4 | second-string-arg | `frontend/src/app/dashboard/patients/new/page.tsx:250`, `frontend/src/app/dashboard/patients/new/page.tsx:281` +2 more |
| `soap.remove_medication` | 4 | second-string-arg | `frontend/src/components/dashboard/soap-page.tsx:818`, `frontend/src/components/dashboard/soap-page.tsx:819` +2 more |
| `admin.blog.category` | 3 | second-string-arg | `frontend/src/app/admin/blog/new/page.tsx:131`, `frontend/src/app/admin/blog/page.tsx:113` +1 more |
| `admin.blog.post_title` | 3 | second-string-arg | `frontend/src/app/admin/blog/new/page.tsx:102`, `frontend/src/app/admin/blog/page.tsx:112` +1 more |
| `admin.help.article_title` | 3 | second-string-arg | `frontend/src/app/admin/help/new/page.tsx:102`, `frontend/src/app/admin/help/page.tsx:111` +1 more |
| `admin.help.category` | 3 | second-string-arg | `frontend/src/app/admin/help/new/page.tsx:132`, `frontend/src/app/admin/help/page.tsx:112` +1 more |
| `common.close` | 3 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:980`, `frontend/src/components/dashboard/calendar-page.tsx:944` +1 more |
| `common.dashboard` | 3 | second-string-arg | `frontend/src/app/dashboard/availability/error.tsx:60`, `frontend/src/app/dashboard/inventory/error.tsx:60` +1 more |
| `dashboard.appointments_today` | 3 | second-string-arg | `frontend/src/components/dashboard/page.tsx:263`, `frontend/src/components/dashboard/page.tsx:332` +1 more |
| `dashboard.last_30_days` | 3 | second-string-arg | `frontend/src/components/dashboard/page.tsx:1074`, `frontend/src/components/dashboard/page.tsx:1082` +1 more |
| `inventory.quantity` | 3 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:808`, `frontend/src/app/dashboard/inventory/page.tsx:858` +1 more |
| `inventory.th_item` | 3 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:487`, `frontend/src/app/dashboard/inventory/page.tsx:615` +1 more |
| `inventory.th_qty` | 3 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:490`, `frontend/src/app/dashboard/inventory/page.tsx:617` +1 more |
| `prescriptions.duration_required_error` | 3 | second-string-arg | `frontend/src/app/dashboard/prescriptions/new/page.tsx:64`, `frontend/src/app/dashboard/prescriptions/page.tsx:134` +1 more |
| `admin.blog.content` | 2 | second-string-arg | `frontend/src/app/admin/blog/new/page.tsx:157`, `frontend/src/app/admin/blog/[id]/edit/page.tsx:181` |
| `admin.blog.create` | 2 | second-string-arg | `frontend/src/app/admin/blog/new/page.tsx:225`, `frontend/src/app/admin/blog/page.tsx:98` |
| `admin.blog.delete` | 2 | second-string-arg | `frontend/src/app/admin/blog/page.tsx:85`, `frontend/src/app/admin/blog/page.tsx:176` |
| `admin.blog.excerpt` | 2 | second-string-arg | `frontend/src/app/admin/blog/new/page.tsx:144`, `frontend/src/app/admin/blog/[id]/edit/page.tsx:169` |
| `admin.blog.featured` | 2 | second-string-arg | `frontend/src/app/admin/blog/new/page.tsx:193`, `frontend/src/app/admin/blog/[id]/edit/page.tsx:215` |
| `admin.blog.image_url` | 2 | second-string-arg | `frontend/src/app/admin/blog/new/page.tsx:171`, `frontend/src/app/admin/blog/[id]/edit/page.tsx:194` |
| `admin.blog.post_details` | 2 | second-string-arg | `frontend/src/app/admin/blog/new/page.tsx:95`, `frontend/src/app/admin/blog/[id]/edit/page.tsx:123` |
| `admin.blog.slug` | 2 | second-string-arg | `frontend/src/app/admin/blog/new/page.tsx:118`, `frontend/src/app/admin/blog/[id]/edit/page.tsx:145` |
| `admin.blog.status` | 2 | second-string-arg | `frontend/src/app/admin/blog/page.tsx:114`, `frontend/src/app/admin/help/page.tsx:114` |
| `admin.blog.title` | 2 | second-string-arg | `frontend/src/app/admin/blog/page.tsx:91`, `frontend/src/app/admin/layout.tsx:23` |
| `admin.help.article_details` | 2 | second-string-arg | `frontend/src/app/admin/help/new/page.tsx:95`, `frontend/src/app/admin/help/[id]/edit/page.tsx:114` |
| `admin.help.content` | 2 | second-string-arg | `frontend/src/app/admin/help/new/page.tsx:185`, `frontend/src/app/admin/help/[id]/edit/page.tsx:199` |
| `admin.help.create` | 2 | second-string-arg | `frontend/src/app/admin/help/new/page.tsx:226`, `frontend/src/app/admin/help/page.tsx:97` |
| `admin.help.delete` | 2 | second-string-arg | `frontend/src/app/admin/help/page.tsx:84`, `frontend/src/app/admin/help/page.tsx:175` |
| `admin.help.excerpt` | 2 | second-string-arg | `frontend/src/app/admin/help/new/page.tsx:172`, `frontend/src/app/admin/help/[id]/edit/page.tsx:187` |
| `admin.help.icon` | 2 | second-string-arg | `frontend/src/app/admin/help/new/page.tsx:148`, `frontend/src/app/admin/help/[id]/edit/page.tsx:164` |
| `admin.help.order_index` | 2 | second-string-arg | `frontend/src/app/admin/help/new/page.tsx:159`, `frontend/src/app/admin/help/[id]/edit/page.tsx:174` |
| `admin.help.slug` | 2 | second-string-arg | `frontend/src/app/admin/help/new/page.tsx:118`, `frontend/src/app/admin/help/[id]/edit/page.tsx:136` |
| `admin.help.title` | 2 | second-string-arg | `frontend/src/app/admin/help/page.tsx:90`, `frontend/src/app/admin/layout.tsx:24` |
| `admin.plans.actions` | 2 | second-string-arg | `frontend/src/app/admin/blog/page.tsx:116`, `frontend/src/app/admin/help/page.tsx:115` |
| `admin.plans.deactivate` | 2 | second-string-arg | `frontend/src/app/admin/plans/page.tsx:69`, `frontend/src/app/admin/plans/page.tsx:71` |
| `admin.plans.edit` | 2 | second-string-arg | `frontend/src/app/admin/blog/page.tsx:170`, `frontend/src/app/admin/help/page.tsx:169` |
| `admin.tenants.activate` | 2 | second-string-arg | `frontend/src/app/admin/tenants/page.tsx:71`, `frontend/src/app/admin/tenants/page.tsx:73` |
| `admin.tenants.save_changes` | 2 | second-string-arg | `frontend/src/app/admin/blog/[id]/edit/page.tsx:247`, `frontend/src/app/admin/help/[id]/edit/page.tsx:239` |
| `admin.tenants.suspend` | 2 | second-string-arg | `frontend/src/app/admin/tenants/page.tsx:71`, `frontend/src/app/admin/tenants/page.tsx:73` |
| `admin.users.disable` | 2 | second-string-arg | `frontend/src/app/admin/users/page.tsx:83`, `frontend/src/app/admin/users/page.tsx:85` |
| `admin.users.enable` | 2 | second-string-arg | `frontend/src/app/admin/users/page.tsx:83`, `frontend/src/app/admin/users/page.tsx:85` |
| `calendar.date` | 2 | second-string-arg | `frontend/src/components/dashboard/calendar-page.tsx:796`, `frontend/src/components/dashboard/calendar-page.tsx:981` |
| `calendar.delete_title` | 2 | second-string-arg | `frontend/src/components/dashboard/calendar-page.tsx:426`, `frontend/src/components/dashboard/calendar-page.tsx:927` |
| `calendar.new_appointment` | 2 | second-string-arg | `frontend/src/components/dashboard/command-palette.tsx:134`, `frontend/src/components/dashboard/layout.tsx:272` |
| `calendar.reschedule_error` | 2 | second-string-arg | `frontend/src/components/dashboard/calendar-page.tsx:303`, `frontend/src/components/dashboard/calendar-page.tsx:418` |
| `calendar.reschedule_success` | 2 | second-string-arg | `frontend/src/components/dashboard/calendar-page.tsx:300`, `frontend/src/components/dashboard/calendar-page.tsx:412` |
| `calendar.time` | 2 | second-string-arg | `frontend/src/components/dashboard/calendar-page.tsx:806`, `frontend/src/components/dashboard/calendar-page.tsx:991` |
| `calendar.title` | 2 | second-string-arg | `frontend/src/components/dashboard/calendar-page.tsx:483`, `frontend/src/components/dashboard/calendar-page.tsx:489` |
| `common.add` | 2 | second-string-arg | `frontend/src/components/dashboard/soap-page.tsx:812`, `frontend/src/components/dashboard/soap-page.tsx:910` |
| `common.delete` | 2 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:1039`, `frontend/src/app/dashboard/inventory/page.tsx:1051` |
| `common.lang_en` | 2 | second-string-arg | `frontend/src/components/dashboard/layout.tsx:370`, `frontend/src/components/dashboard/layout.tsx:395` |
| `common.lang_sq` | 2 | second-string-arg | `frontend/src/components/dashboard/layout.tsx:370`, `frontend/src/components/dashboard/layout.tsx:384` |
| `common.logout` | 2 | second-string-arg | `frontend/src/components/dashboard/layout.tsx:295`, `frontend/src/components/dashboard/layout.tsx:296` |
| `common.next` | 2 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:589`, `frontend/src/app/dashboard/inventory/page.tsx:745` |
| `common.notifications` | 2 | second-string-arg | `frontend/src/components/dashboard/notification-panel.tsx:128`, `frontend/src/components/dashboard/notification-panel.tsx:143` |
| `common.prev` | 2 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:582`, `frontend/src/app/dashboard/inventory/page.tsx:738` |
| `common.saving` | 2 | second-string-arg | `frontend/src/app/dashboard/settings/branding/page.tsx:251`, `frontend/src/app/dashboard/settings/page.tsx:337` |
| `dashboard.action` | 2 | second-string-arg | `frontend/src/components/dashboard/page.tsx:702`, `frontend/src/components/dashboard/page.tsx:772` |
| `dashboard.date` | 2 | second-string-arg | `frontend/src/components/dashboard/page.tsx:768`, `frontend/src/components/dashboard/page.tsx:828` |
| `dashboard.quick_new_appointment` | 2 | second-string-arg | `frontend/src/components/dashboard/page.tsx:203`, `frontend/src/components/dashboard/page.tsx:222` |
| `dashboard.quick_new_patient` | 2 | second-string-arg | `frontend/src/components/dashboard/page.tsx:202`, `frontend/src/components/dashboard/page.tsx:209` |
| `dashboard.quick_prescribe` | 2 | second-string-arg | `frontend/src/components/dashboard/page.tsx:204`, `frontend/src/components/dashboard/page.tsx:211` |
| `dashboard.time` | 2 | second-string-arg | `frontend/src/components/dashboard/page.tsx:622`, `frontend/src/components/dashboard/page.tsx:698` |
| `dashboard.view_all` | 2 | second-string-arg | `frontend/src/components/dashboard/page.tsx:613`, `frontend/src/components/dashboard/page.tsx:1010` |
| `imaging.body_part` | 2 | second-string-arg | `frontend/src/components/dashboard/imaging-page.tsx:331`, `frontend/src/components/dashboard/imaging-page.tsx:576` |
| `imaging.load_error` | 2 | second-string-arg | `frontend/src/components/dashboard/imaging-page.tsx:117`, `frontend/src/components/dashboard/imaging-page.tsx:242` |
| `imaging.modality` | 2 | second-string-arg | `frontend/src/components/dashboard/imaging-page.tsx:330`, `frontend/src/components/dashboard/imaging-page.tsx:570` |
| `imaging.new_order` | 2 | second-string-arg | `frontend/src/components/dashboard/imaging-page.tsx:266`, `frontend/src/components/dashboard/imaging-page.tsx:420` |
| `imaging.notes_label` | 2 | second-string-arg | `frontend/src/components/dashboard/imaging-page.tsx:497`, `frontend/src/components/dashboard/imaging-page.tsx:617` |
| `imaging.ordered_by` | 2 | second-string-arg | `frontend/src/components/dashboard/imaging-page.tsx:332`, `frontend/src/components/dashboard/imaging-page.tsx:580` |
| `inventory.add_category` | 2 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:405`, `frontend/src/app/dashboard/inventory/page.tsx:994` |
| `inventory.add_item` | 2 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:411`, `frontend/src/app/dashboard/inventory/page.tsx:758` |
| `inventory.category` | 2 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:768`, `frontend/src/app/dashboard/inventory/page.tsx:899` |
| `inventory.cost_price` | 2 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:798`, `frontend/src/app/dashboard/inventory/page.tsx:927` |
| `inventory.create` | 2 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:828`, `frontend/src/app/dashboard/inventory/page.tsx:1026` |
| `inventory.description` | 2 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:784`, `frontend/src/app/dashboard/inventory/page.tsx:941` |
| `inventory.expiry_date` | 2 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:816`, `frontend/src/app/dashboard/inventory/page.tsx:935` |
| `inventory.min_stock` | 2 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:812`, `frontend/src/app/dashboard/inventory/page.tsx:923` |
| `inventory.no_movements` | 2 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:676`, `frontend/src/app/dashboard/inventory/page.tsx:974` |
| `inventory.of` | 2 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:574`, `frontend/src/app/dashboard/inventory/page.tsx:730` |
| `inventory.record_movement` | 2 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:838`, `frontend/src/app/dashboard/inventory/page.tsx:983` |
| `inventory.sell_price` | 2 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:802`, `frontend/src/app/dashboard/inventory/page.tsx:931` |
| `inventory.showing` | 2 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:574`, `frontend/src/app/dashboard/inventory/page.tsx:730` |
| `inventory.sku` | 2 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:779`, `frontend/src/app/dashboard/inventory/page.tsx:905` |
| `inventory.supplier` | 2 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:821`, `frontend/src/app/dashboard/inventory/page.tsx:913` |
| `inventory.th_category` | 2 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:488`, `frontend/src/app/dashboard/inventory/page.tsx:616` |
| `inventory.unit` | 2 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:794`, `frontend/src/app/dashboard/inventory/page.tsx:909` |
| `nav.inventory` | 2 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:393`, `frontend/src/app/dashboard/inventory/page.tsx:398` |
| `nav.patients` | 2 | second-string-arg | `frontend/src/app/dashboard/patients/error.tsx:59`, `frontend/src/app/dashboard/patients/[id]/error.tsx:52` |
| `patient_file.summary_pdf_failed` | 2 | second-string-arg | `frontend/src/components/dashboard/patient-detail-page.tsx:112`, `frontend/src/components/dashboard/patient-detail-page.tsx:136` |
| `patients.new_patient` | 2 | second-string-arg | `frontend/src/components/dashboard/command-palette.tsx:127`, `frontend/src/components/dashboard/layout.tsx:263` |
| `settings.branding.save_failed` | 2 | second-string-arg | `frontend/src/app/dashboard/settings/branding/page.tsx:66`, `frontend/src/app/dashboard/settings/branding/page.tsx:83` |
| `users.title` | 2 | second-string-arg | `frontend/src/components/dashboard/users-page.tsx:147`, `frontend/src/components/dashboard/users-page.tsx:154` |
| `admin.blog.create_post` | 1 | second-string-arg | `frontend/src/app/admin/blog/new/page.tsx:85` |
| `admin.blog.date` | 1 | second-string-arg | `frontend/src/app/admin/blog/page.tsx:115` |
| `admin.blog.delete_post` | 1 | second-string-arg | `frontend/src/app/admin/blog/page.tsx:83` |
| `admin.blog.edit_post` | 1 | second-string-arg | `frontend/src/app/admin/blog/[id]/edit/page.tsx:113` |
| `admin.blog.fill_details` | 1 | second-string-arg | `frontend/src/app/admin/blog/new/page.tsx:96` |
| `admin.blog.update_details` | 1 | second-string-arg | `frontend/src/app/admin/blog/[id]/edit/page.tsx:124` |
| `admin.help.create_article` | 1 | second-string-arg | `frontend/src/app/admin/help/new/page.tsx:85` |
| `admin.help.delete_article` | 1 | second-string-arg | `frontend/src/app/admin/help/page.tsx:82` |
| `admin.help.edit_article` | 1 | second-string-arg | `frontend/src/app/admin/help/[id]/edit/page.tsx:104` |
| `admin.help.fill_details` | 1 | second-string-arg | `frontend/src/app/admin/help/new/page.tsx:96` |
| `admin.help.order` | 1 | second-string-arg | `frontend/src/app/admin/help/page.tsx:113` |
| `admin.help.update_details` | 1 | second-string-arg | `frontend/src/app/admin/help/[id]/edit/page.tsx:115` |
| `admin.subscriptions.status` | 1 | second-string-arg | `frontend/src/app/admin/subscriptions/page.tsx:68` |
| `appointments.book_failed` | 1 | second-string-arg | `frontend/src/app/dashboard/appointments/new/page.tsx:69` |
| `appointments.book_success` | 1 | second-string-arg | `frontend/src/app/dashboard/appointments/new/page.tsx:66` |
| `appointments.failed_load_people` | 1 | second-string-arg | `frontend/src/app/dashboard/appointments/new/page.tsx:40` |
| `billing_desk.discount_amount` | 1 | second-string-arg | `frontend/src/components/dashboard/billing-page.tsx:496` |
| `billing_desk.discount_percent` | 1 | second-string-arg | `frontend/src/components/dashboard/billing-page.tsx:461` |
| `billing_desk.filter_all` | 1 | second-string-arg | `frontend/src/components/dashboard/billing-page.tsx:578` |
| `billing_desk.filter_draft` | 1 | second-string-arg | `frontend/src/components/dashboard/billing-page.tsx:581` |
| `billing_desk.filter_paid` | 1 | second-string-arg | `frontend/src/components/dashboard/billing-page.tsx:579` |
| `billing_desk.filter_voided` | 1 | second-string-arg | `frontend/src/components/dashboard/billing-page.tsx:580` |
| `billing_desk.void` | 1 | second-string-arg | `frontend/src/components/dashboard/billing-page.tsx:263` |
| `billing_desk.void_confirm` | 1 | second-string-arg | `frontend/src/components/dashboard/billing-page.tsx:262` |
| `billing_desk.void_invoice_title` | 1 | second-string-arg | `frontend/src/components/dashboard/billing-page.tsx:261` |
| `billing_desk.void_success` | 1 | second-string-arg | `frontend/src/components/dashboard/billing-page.tsx:73` |
| `blog.read_more` | 1 | second-string-arg | `frontend/src/app/blog/page.tsx:73` |
| `calendar.all_doctors` | 1 | second-string-arg | `frontend/src/components/dashboard/calendar-page.tsx:502` |
| `calendar.book_appointment` | 1 | second-string-arg | `frontend/src/components/dashboard/calendar-page.tsx:534` |
| `calendar.book_btn` | 1 | second-string-arg | `frontend/src/components/dashboard/calendar-page.tsx:866` |
| `calendar.book_title` | 1 | second-string-arg | `frontend/src/components/dashboard/calendar-page.tsx:744` |
| `calendar.booked` | 1 | second-string-arg | `frontend/src/components/dashboard/calendar-page.tsx:355` |
| `calendar.check_in` | 1 | second-string-arg | `frontend/src/components/dashboard/calendar-page.tsx:356` |
| `calendar.complete` | 1 | second-string-arg | `frontend/src/components/dashboard/calendar-page.tsx:358` |
| `calendar.consultation` | 1 | second-string-arg | `frontend/src/components/dashboard/calendar-page.tsx:357` |
| `calendar.daily_schedule` | 1 | second-string-arg | `frontend/src/components/dashboard/calendar-page.tsx:677` |
| `calendar.day_view` | 1 | second-string-arg | `frontend/src/components/dashboard/calendar-page.tsx:525` |
| `calendar.delete_confirm` | 1 | second-string-arg | `frontend/src/components/dashboard/calendar-page.tsx:427` |
| `calendar.delete_error` | 1 | second-string-arg | `frontend/src/components/dashboard/calendar-page.tsx:435` |
| `calendar.details_title` | 1 | second-string-arg | `frontend/src/components/dashboard/calendar-page.tsx:880` |
| `calendar.doctor_label` | 1 | second-string-arg | `frontend/src/components/dashboard/calendar-page.tsx:777` |
| `calendar.duration` | 1 | second-string-arg | `frontend/src/components/dashboard/calendar-page.tsx:819` |
| `calendar.fri` | 1 | second-string-arg | `frontend/src/components/dashboard/calendar-page.tsx:479` |
| `calendar.mon` | 1 | second-string-arg | `frontend/src/components/dashboard/calendar-page.tsx:479` |
| `calendar.month_view` | 1 | second-string-arg | `frontend/src/components/dashboard/calendar-page.tsx:517` |
| `calendar.next_month` | 1 | second-string-arg | `frontend/src/components/dashboard/calendar-page.tsx:617` |
| `calendar.no_appointments_day` | 1 | second-string-arg | `frontend/src/components/dashboard/calendar-page.tsx:682` |
| `calendar.notes` | 1 | second-string-arg | `frontend/src/components/dashboard/calendar-page.tsx:842` |
| `calendar.patient_label` | 1 | second-string-arg | `frontend/src/components/dashboard/calendar-page.tsx:759` |
| `calendar.prev_month` | 1 | second-string-arg | `frontend/src/components/dashboard/calendar-page.tsx:604` |
| `calendar.reason` | 1 | second-string-arg | `frontend/src/components/dashboard/calendar-page.tsx:830` |
| `calendar.reason_label` | 1 | second-string-arg | `frontend/src/components/dashboard/calendar-page.tsx:913` |
| `calendar.reschedule` | 1 | second-string-arg | `frontend/src/components/dashboard/calendar-page.tsx:936` |
| `calendar.reschedule_btn` | 1 | second-string-arg | `frontend/src/components/dashboard/calendar-page.tsx:1016` |
| `calendar.reschedule_title` | 1 | second-string-arg | `frontend/src/components/dashboard/calendar-page.tsx:958` |
| `calendar.sat` | 1 | second-string-arg | `frontend/src/components/dashboard/calendar-page.tsx:479` |
| `calendar.select_doctor` | 1 | second-string-arg | `frontend/src/components/dashboard/calendar-page.tsx:785` |
| `calendar.select_patient` | 1 | second-string-arg | `frontend/src/components/dashboard/calendar-page.tsx:767` |
| `calendar.status_update_error` | 1 | second-string-arg | `frontend/src/components/dashboard/calendar-page.tsx:348` |
| `calendar.status_updated` | 1 | second-string-arg | `frontend/src/components/dashboard/calendar-page.tsx:344` |
| `calendar.sun` | 1 | second-string-arg | `frontend/src/components/dashboard/calendar-page.tsx:479` |
| `calendar.thu` | 1 | second-string-arg | `frontend/src/components/dashboard/calendar-page.tsx:479` |
| `calendar.tue` | 1 | second-string-arg | `frontend/src/components/dashboard/calendar-page.tsx:479` |
| `calendar.wed` | 1 | second-string-arg | `frontend/src/components/dashboard/calendar-page.tsx:479` |
| `calendar.workflow_desc` | 1 | second-string-arg | `frontend/src/components/dashboard/calendar-page.tsx:553` |
| `calendar.workflow_title` | 1 | second-string-arg | `frontend/src/components/dashboard/calendar-page.tsx:550` |
| `common.add_item` | 1 | second-string-arg | `frontend/src/components/dashboard/patient-detail-page.tsx:414` |
| `common.back` | 1 | second-string-arg | `frontend/src/components/dashboard/layout.tsx:337` |
| `common.back_to_dashboard` | 1 | second-string-arg | `frontend/src/components/dashboard/not-found-page.tsx:26` |
| `common.confirm` | 1 | second-string-arg | `frontend/src/app/admin/subscriptions/page.tsx:70` |
| `common.create` | 1 | second-string-arg | `frontend/src/app/dashboard/users/new/page.tsx:120` |
| `common.day` | 1 | or-literal | `frontend/src/app/dashboard/availability/page.tsx:329` |
| `common.edit` | 1 | second-string-arg | `frontend/src/components/dashboard/patient-detail-page.tsx:200` |
| `common.error_occurred` | 1 | second-string-arg | `frontend/src/components/dashboard/error-boundary.tsx:26` |
| `common.loading_statistics` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:191` |
| `common.mark_all_read` | 1 | second-string-arg | `frontend/src/components/dashboard/notification-panel.tsx:153` |
| `common.navigation` | 1 | second-string-arg | `frontend/src/components/dashboard/command-palette.tsx:106` |
| `common.no_notifications` | 1 | second-string-arg | `frontend/src/components/dashboard/notification-panel.tsx:172` |
| `common.no_results` | 1 | second-string-arg | `frontend/src/components/dashboard/command-palette.tsx:103` |
| `common.not_found_desc` | 1 | second-string-arg | `frontend/src/components/dashboard/not-found-page.tsx:19` |
| `common.page_not_found` | 1 | second-string-arg | `frontend/src/components/dashboard/not-found-page.tsx:17` |
| `common.quick_access` | 1 | second-string-arg | `frontend/src/components/dashboard/layout.tsx:254` |
| `common.quick_actions` | 1 | second-string-arg | `frontend/src/components/dashboard/command-palette.tsx:121` |
| `common.refresh` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:518` |
| `common.refreshing` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:518` |
| `common.retry` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:533` |
| `common.search` | 1 | second-string-arg | `frontend/src/components/dashboard/command-palette.tsx:80` |
| `common.search_placeholder` | 1 | second-string-arg | `frontend/src/components/dashboard/command-palette.tsx:97` |
| `common.success` | 1 | second-string-arg | `frontend/src/app/dashboard/users/new/page.tsx:41` |
| `common.today` | 1 | second-string-arg | `frontend/src/components/dashboard/calendar-page.tsx:612` |
| `common.toggle_language` | 1 | second-string-arg | `frontend/src/components/dashboard/layout.tsx:367` |
| `common.type` | 1 | or-literal | `frontend/src/app/dashboard/availability/page.tsx:552` |
| `common.unexpected_error` | 1 | second-string-arg | `frontend/src/components/dashboard/error-boundary.tsx:28` |
| `contact.inquiry_demo` | 1 | second-string-arg | `frontend/src/app/contact/page.tsx:238` |
| `contact.inquiry_general` | 1 | second-string-arg | `frontend/src/app/contact/page.tsx:237` |
| `contact.inquiry_partnership` | 1 | second-string-arg | `frontend/src/app/contact/page.tsx:241` |
| `contact.inquiry_pricing` | 1 | second-string-arg | `frontend/src/app/contact/page.tsx:240` |
| `contact.inquiry_support` | 1 | second-string-arg | `frontend/src/app/contact/page.tsx:239` |
| `dashboard.accountant_invoices_subtitle` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:818` |
| `dashboard.active_in_clinic` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:257` |
| `dashboard.active_queue` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:350` |
| `dashboard.amount` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:830` |
| `dashboard.analytics_overview` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:1058` |
| `dashboard.analytics_subtitle` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:1059` |
| `dashboard.appointments_list` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:603` |
| `dashboard.appointments_trend` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:1073` |
| `dashboard.awaiting_care` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:374` |
| `dashboard.cashflow_today` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:434` |
| `dashboard.checkins_today` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:371` |
| `dashboard.clinic_queue_subtitle` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:606` |
| `dashboard.completed_labs` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:479` |
| `dashboard.completed_today` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:410` |
| `dashboard.default_reason` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:655` |
| `dashboard.doctor` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:700` |
| `dashboard.future_bookings` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:383` |
| `dashboard.lab_orders_queue` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:755` |
| `dashboard.lab_queue_subtitle` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:758` |
| `dashboard.load_error` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:168` |
| `dashboard.medication_plans` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:473` |
| `dashboard.monthly_revenue` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:440` |
| `dashboard.my_active_prescriptions` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:470` |
| `dashboard.my_appointments_today` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:293` |
| `dashboard.my_lab_results` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:928` |
| `dashboard.my_patients` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:302` |
| `dashboard.my_prescriptions` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:898` |
| `dashboard.my_tests` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:482` |
| `dashboard.my_upcoming_appointments` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:871` |
| `dashboard.needs_collection` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:425` |
| `dashboard.needs_followup` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:275` |
| `dashboard.new_patients_trend` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:1090` |
| `dashboard.no_activity` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:1036` |
| `dashboard.no_appointments` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:671` |
| `dashboard.no_appointments_desc` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:672` |
| `dashboard.no_invoices` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:858` |
| `dashboard.no_labs` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:801` |
| `dashboard.no_labs_desc` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:802` |
| `dashboard.no_labs_results` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:947` |
| `dashboard.no_prescriptions` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:920` |
| `dashboard.no_trend_data` | 1 | second-string-arg | `frontend/src/components/dashboard/TrendChart.tsx:47` |
| `dashboard.no_upcoming_appts` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:890` |
| `dashboard.notes_needed` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:314` |
| `dashboard.nurse_queue_subtitle` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:688` |
| `dashboard.open_invoices` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:272` |
| `dashboard.ordered_and_collected` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:395` |
| `dashboard.ordered_by` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:770` |
| `dashboard.outstanding_balance` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:422` |
| `dashboard.overdue_invoices` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:449` |
| `dashboard.paid_today` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:431` |
| `dashboard.past_due_date` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:452` |
| `dashboard.patient_help_desc` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:1047` |
| `dashboard.patient_help_title` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:1045` |
| `dashboard.patient_queue` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:685` |
| `dashboard.patients_active` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:254` |
| `dashboard.patients_treated` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:305` |
| `dashboard.patients_waiting` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:353` |
| `dashboard.pending` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:284` |
| `dashboard.pending_lab_orders` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:392` |
| `dashboard.pending_labs` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:281` |
| `dashboard.pending_soap` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:311` |
| `dashboard.prescriptions_created` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:320` |
| `dashboard.priority_empty` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:996` |
| `dashboard.priority_empty_desc` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:997` |
| `dashboard.priority_queue` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:961` |
| `dashboard.priority_queue_desc` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:962` |
| `dashboard.processing_labs` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:401` |
| `dashboard.queue_empty` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:741` |
| `dashboard.queue_empty_desc` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:742` |
| `dashboard.quick_actions` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:543` |
| `dashboard.quick_actions_desc` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:544` |
| `dashboard.quick_appointments` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:218` |
| `dashboard.quick_billing` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:224` |
| `dashboard.quick_book_appointment` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:238` |
| `dashboard.quick_checkin_patient` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:217` |
| `dashboard.quick_create_invoice` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:233` |
| `dashboard.quick_generate_report` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:234` |
| `dashboard.quick_my_labs` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:240` |
| `dashboard.quick_my_prescriptions` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:239` |
| `dashboard.quick_new_invoice` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:205` |
| `dashboard.quick_new_soap` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:210` |
| `dashboard.quick_pending_labs` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:228` |
| `dashboard.quick_record_vitals` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:216` |
| `dashboard.quick_register_patient` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:223` |
| `dashboard.quick_telemedicine` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:212` |
| `dashboard.quick_update_results` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:229` |
| `dashboard.reason` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:624` |
| `dashboard.recent_activity` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:1005` |
| `dashboard.recent_invoices` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:815` |
| `dashboard.results_released` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:413` |
| `dashboard.revenue_this_month` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:443` |
| `dashboard.revenue_trend` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:1081` |
| `dashboard.running_tests` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:404` |
| `dashboard.scheduled_visits` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:464` |
| `dashboard.team_member` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:506` |
| `dashboard.total_prescribed` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:323` |
| `dashboard.triage` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:730` |
| `dashboard.upcoming_appointments` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:461` |
| `dashboard.upcoming_schedule` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:380` |
| `dashboard.update_results` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:791` |
| `dashboard.view_prescription` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:914` |
| `dashboard.vitals_needed` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:344` |
| `dashboard.vitals_pending` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:341` |
| `dashboard.welcome` | 1 | second-string-arg | `frontend/src/components/dashboard/page.tsx:506` |
| `errors.critical_error` | 1 | second-string-arg | `frontend/src/app/global-error.tsx:22` |
| `errors.logged_investigate` | 1 | second-string-arg | `frontend/src/app/global-error.tsx:40` |
| `errors.not_found` | 1 | second-string-arg | `frontend/src/app/dashboard/inventory/not-found.tsx:18` |
| `errors.page_not_found` | 1 | second-string-arg | `frontend/src/app/dashboard/inventory/not-found.tsx:21` |
| `errors.something_wrong` | 1 | second-string-arg | `frontend/src/app/global-error.tsx:37` |
| `errors.try_again` | 1 | second-string-arg | `frontend/src/app/global-error.tsx:23` |
| `imaging.all_modalities` | 1 | second-string-arg | `frontend/src/components/dashboard/imaging-page.tsx:295` |
| `imaging.all_statuses` | 1 | second-string-arg | `frontend/src/components/dashboard/imaging-page.tsx:305` |
| `imaging.body_part_label` | 1 | second-string-arg | `frontend/src/components/dashboard/imaging-page.tsx:482` |
| `imaging.body_part_placeholder` | 1 | second-string-arg | `frontend/src/components/dashboard/imaging-page.tsx:489` |
| `imaging.cancel` | 1 | second-string-arg | `frontend/src/components/dashboard/imaging-page.tsx:655` |
| `imaging.cancel_error` | 1 | second-string-arg | `frontend/src/components/dashboard/imaging-page.tsx:204` |
| `imaging.cancel_success` | 1 | second-string-arg | `frontend/src/components/dashboard/imaging-page.tsx:200` |
| `imaging.complete` | 1 | second-string-arg | `frontend/src/components/dashboard/imaging-page.tsx:644` |
| `imaging.complete_description` | 1 | second-string-arg | `frontend/src/components/dashboard/imaging-page.tsx:697` |
| `imaging.complete_error` | 1 | second-string-arg | `frontend/src/components/dashboard/imaging-page.tsx:229` |
| `imaging.complete_order` | 1 | second-string-arg | `frontend/src/components/dashboard/imaging-page.tsx:682` |
| `imaging.complete_success` | 1 | second-string-arg | `frontend/src/components/dashboard/imaging-page.tsx:222` |
| `imaging.create_error` | 1 | second-string-arg | `frontend/src/components/dashboard/imaging-page.tsx:178` |
| `imaging.create_order` | 1 | second-string-arg | `frontend/src/components/dashboard/imaging-page.tsx:522` |
| `imaging.create_success` | 1 | second-string-arg | `frontend/src/components/dashboard/imaging-page.tsx:166` |
| `imaging.date` | 1 | second-string-arg | `frontend/src/components/dashboard/imaging-page.tsx:334` |
| `imaging.delete` | 1 | second-string-arg | `frontend/src/components/dashboard/imaging-page.tsx:666` |
| `imaging.delete_confirm` | 1 | second-string-arg | `frontend/src/components/dashboard/imaging-page.tsx:756` |
| `imaging.delete_error` | 1 | second-string-arg | `frontend/src/components/dashboard/imaging-page.tsx:193` |
| `imaging.delete_success` | 1 | second-string-arg | `frontend/src/components/dashboard/imaging-page.tsx:190` |
| `imaging.delete_title` | 1 | second-string-arg | `frontend/src/components/dashboard/imaging-page.tsx:754` |
| `imaging.fill_required` | 1 | second-string-arg | `frontend/src/components/dashboard/imaging-page.tsx:154` |
| `imaging.mark_completed` | 1 | second-string-arg | `frontend/src/components/dashboard/imaging-page.tsx:742` |
| `imaging.modality_label` | 1 | second-string-arg | `frontend/src/components/dashboard/imaging-page.tsx:464` |
| `imaging.no_orders` | 1 | second-string-arg | `frontend/src/components/dashboard/imaging-page.tsx:321` |
| `imaging.notes_placeholder` | 1 | second-string-arg | `frontend/src/components/dashboard/imaging-page.tsx:503` |
| `imaging.order_date` | 1 | second-string-arg | `frontend/src/components/dashboard/imaging-page.tsx:586` |
| `imaging.order_detail` | 1 | second-string-arg | `frontend/src/components/dashboard/imaging-page.tsx:536` |
| `imaging.pacs_required` | 1 | second-string-arg | `frontend/src/components/dashboard/imaging-page.tsx:212` |
| `imaging.patient` | 1 | second-string-arg | `frontend/src/components/dashboard/imaging-page.tsx:329` |
| `imaging.patient_label` | 1 | second-string-arg | `frontend/src/components/dashboard/imaging-page.tsx:437` |
| `imaging.save_error` | 1 | second-string-arg | `frontend/src/components/dashboard/imaging-page.tsx:831` |
| `imaging.save_success` | 1 | second-string-arg | `frontend/src/components/dashboard/imaging-page.tsx:829` |
| `imaging.search_patient` | 1 | second-string-arg | `frontend/src/components/dashboard/imaging-page.tsx:443` |
| `imaging.search_placeholder` | 1 | second-string-arg | `frontend/src/components/dashboard/imaging-page.tsx:286` |
| `imaging.select_modality` | 1 | second-string-arg | `frontend/src/components/dashboard/imaging-page.tsx:472` |
| `imaging.select_patient` | 1 | second-string-arg | `frontend/src/components/dashboard/imaging-page.tsx:452` |
| `imaging.status` | 1 | second-string-arg | `frontend/src/components/dashboard/imaging-page.tsx:333` |
| `imaging.subtitle` | 1 | second-string-arg | `frontend/src/components/dashboard/imaging-page.tsx:258` |
| `imaging.title` | 1 | second-string-arg | `frontend/src/components/dashboard/imaging-page.tsx:255` |
| `imaging.view` | 1 | second-string-arg | `frontend/src/components/dashboard/imaging-page.tsx:372` |
| `imaging.view_dicom` | 1 | second-string-arg | `frontend/src/components/dashboard/imaging-page.tsx:633` |
| `inventory.all_categories` | 1 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:464` |
| `inventory.category_name` | 1 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:999` |
| `inventory.category_name_placeholder` | 1 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:1003` |
| `inventory.color` | 1 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:1007` |
| `inventory.confirm_delete_category` | 1 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:1050` |
| `inventory.confirm_delete_category_title` | 1 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:1049` |
| `inventory.confirm_delete_item` | 1 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:1038` |
| `inventory.confirm_delete_title` | 1 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:1037` |
| `inventory.description_placeholder` | 1 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:789` |
| `inventory.edit_item` | 1 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:758` |
| `inventory.item_details` | 1 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:891` |
| `inventory.movement_type` | 1 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:843` |
| `inventory.name` | 1 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:763` |
| `inventory.name_placeholder` | 1 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:764` |
| `inventory.no_category` | 1 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:774` |
| `inventory.no_items` | 1 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:480` |
| `inventory.no_low_stock` | 1 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:608` |
| `inventory.notes` | 1 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:870` |
| `inventory.reason` | 1 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:862` |
| `inventory.reason_placeholder` | 1 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:863` |
| `inventory.recent_movements` | 1 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:949` |
| `inventory.record` | 1 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:881` |
| `inventory.reference` | 1 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:866` |
| `inventory.reference_placeholder` | 1 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:867` |
| `inventory.search_placeholder` | 1 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:453` |
| `inventory.subtitle` | 1 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:399` |
| `inventory.supplier_placeholder` | 1 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:822` |
| `inventory.tab_items` | 1 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:429` |
| `inventory.tab_low_stock` | 1 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:432` |
| `inventory.tab_movements` | 1 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:440` |
| `inventory.th_cost` | 1 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:493` |
| `inventory.th_date` | 1 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:683` |
| `inventory.th_deficit` | 1 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:619` |
| `inventory.th_expiry` | 1 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:494` |
| `inventory.th_min_stock` | 1 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:618` |
| `inventory.th_reason` | 1 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:687` |
| `inventory.th_sell` | 1 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:492` |
| `inventory.th_sku` | 1 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:489` |
| `inventory.th_type` | 1 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:685` |
| `inventory.th_unit` | 1 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:491` |
| `inventory.th_user` | 1 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:688` |
| `inventory.type_ADJUSTMENT` | 1 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:851` |
| `inventory.type_EXPIRED` | 1 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:853` |
| `inventory.type_PURCHASE` | 1 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:849` |
| `inventory.type_RETURNED` | 1 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:850` |
| `inventory.type_SALE` | 1 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:854` |
| `inventory.type_USED` | 1 | second-string-arg | `frontend/src/app/dashboard/inventory/page.tsx:852` |
| `labs.failed_load_people` | 1 | second-string-arg | `frontend/src/app/dashboard/labs/new/page.tsx:35` |
| `labs.pdf_failed` | 1 | second-string-arg | `frontend/src/app/dashboard/labs/[id]/page.tsx:181` |
| `labs.result_add_failed` | 1 | second-string-arg | `frontend/src/app/dashboard/labs/[id]/page.tsx:126` |
| `labs.result_add_success` | 1 | second-string-arg | `frontend/src/app/dashboard/labs/[id]/page.tsx:121` |
| `labs.result_name_value_required` | 1 | second-string-arg | `frontend/src/app/dashboard/labs/[id]/page.tsx:108` |
| `labs.result_update_failed` | 1 | second-string-arg | `frontend/src/app/dashboard/labs/[id]/page.tsx:161` |
| `labs.result_update_success` | 1 | second-string-arg | `frontend/src/app/dashboard/labs/[id]/page.tsx:157` |
| `labs.status_update_failed` | 1 | second-string-arg | `frontend/src/app/dashboard/labs/[id]/page.tsx:99` |
| `labs.status_update_success` | 1 | second-string-arg | `frontend/src/app/dashboard/labs/[id]/page.tsx:96` |
| `labs.value_required` | 1 | second-string-arg | `frontend/src/app/dashboard/labs/[id]/page.tsx:144` |
| `landing.demo_appointment_confirmed` | 1 | second-string-arg | `frontend/src/app/page.tsx:499` |
| `landing.demo_lab_results` | 1 | second-string-arg | `frontend/src/app/page.tsx:508` |
| `landing.demo_new_prescription` | 1 | second-string-arg | `frontend/src/app/page.tsx:490` |
| `landing.no_credit_card` | 1 | second-string-arg | `frontend/src/app/page.tsx:426` |
| `login.email_or_username` | 1 | second-string-arg | `frontend/src/app/(auth)/login/page.tsx:198` |
| `login.identifier_placeholder` | 1 | second-string-arg | `frontend/src/app/(auth)/login/page.tsx:205` |
| `nav.billing` | 1 | second-string-arg | `frontend/src/app/dashboard/billing/error.tsx:54` |
| `nav.calendar` | 1 | second-string-arg | `frontend/src/app/dashboard/calendar/error.tsx:54` |
| `nav.laboratories` | 1 | second-string-arg | `frontend/src/app/dashboard/labs/error.tsx:54` |
| `notifications.all_read` | 1 | second-string-arg | `frontend/src/components/dashboard/notification-panel.tsx:228` |
| `patient_file.allergy_placeholder` | 1 | second-string-arg | `frontend/src/components/dashboard/patient-detail-page.tsx:685` |
| `patient_file.condition_placeholder` | 1 | second-string-arg | `frontend/src/components/dashboard/patient-detail-page.tsx:686` |
| `patient_file.edit_patient` | 1 | second-string-arg | `frontend/src/components/dashboard/patient-detail-page.tsx:472` |
| `patient_file.medication_placeholder` | 1 | second-string-arg | `frontend/src/components/dashboard/patient-detail-page.tsx:687` |
| `patient_file.patient_updated` | 1 | second-string-arg | `frontend/src/components/dashboard/patient-detail-page.tsx:462` |
| `patient_file.record_vitals` | 1 | second-string-arg | `frontend/src/components/dashboard/patient-detail-page.tsx:604` |
| `patient_file.soap_pdf_failed` | 1 | second-string-arg | `frontend/src/components/dashboard/patient-detail-page.tsx:152` |
| `patient_file.surgery_placeholder` | 1 | second-string-arg | `frontend/src/components/dashboard/patient-detail-page.tsx:688` |
| `patient_file.update_failed` | 1 | second-string-arg | `frontend/src/components/dashboard/patient-detail-page.tsx:465` |
| `patient_file.vaccination_placeholder` | 1 | second-string-arg | `frontend/src/components/dashboard/patient-detail-page.tsx:689` |
| `patient_file.vitals_failed` | 1 | second-string-arg | `frontend/src/components/dashboard/patient-detail-page.tsx:587` |
| `patient_file.vitals_recorded` | 1 | second-string-arg | `frontend/src/components/dashboard/patient-detail-page.tsx:583` |
| `patients.add_first_patient` | 1 | default-value-option | `frontend/src/components/dashboard/patients-page.tsx:239` |
| `patients.add_new_for` | 1 | default-value-option | `frontend/src/components/dashboard/patients-page.tsx:233` |
| `patients.create_continue` | 1 | second-string-arg | `frontend/src/app/dashboard/patients/new/page.tsx:228` |
| `patients.created_success` | 1 | second-string-arg | `frontend/src/app/dashboard/patients/new/page.tsx:240` |
| `patients.diastolic` | 1 | second-string-arg | `frontend/src/components/dashboard/patient-detail-page.tsx:595` |
| `patients.height` | 1 | second-string-arg | `frontend/src/components/dashboard/patient-detail-page.tsx:600` |
| `patients.no_results_for` | 1 | default-value-option | `frontend/src/components/dashboard/patients-page.tsx:221` |
| `patients.record_vitals` | 1 | second-string-arg | `frontend/src/components/dashboard/patient-detail-page.tsx:254` |
| `patients.register_subtitle` | 1 | second-string-arg | `frontend/src/app/dashboard/patients/new/page.tsx:179` |
| `patients.systolic` | 1 | second-string-arg | `frontend/src/components/dashboard/patient-detail-page.tsx:594` |
| `patients.view_patient` | 1 | second-string-arg | `frontend/src/app/dashboard/patients/new/page.tsx:374` |
| `patients.weight` | 1 | second-string-arg | `frontend/src/components/dashboard/patient-detail-page.tsx:599` |
| `prescriptions.add_medication` | 1 | second-string-arg | `frontend/src/components/dashboard/edit-prescription-modal.tsx:188` |
| `prescriptions.audit_failed` | 1 | second-string-arg | `frontend/src/components/dashboard/prescription-audit-modal.tsx:93` |
| `prescriptions.cancel` | 1 | second-string-arg | `frontend/src/components/dashboard/edit-prescription-modal.tsx:257` |
| `prescriptions.changed_by` | 1 | second-string-arg | `frontend/src/components/dashboard/prescription-audit-modal.tsx:184` |
| `prescriptions.date` | 1 | second-string-arg | `frontend/src/components/dashboard/prescription-audit-modal.tsx:177` |
| `prescriptions.dosage_placeholder` | 1 | second-string-arg | `frontend/src/components/dashboard/edit-prescription-modal.tsx:218` |
| `prescriptions.duration_placeholder` | 1 | second-string-arg | `frontend/src/components/dashboard/edit-prescription-modal.tsx:232` |
| `prescriptions.edit` | 1 | second-string-arg | `frontend/src/app/dashboard/prescriptions/page.tsx:256` |
| `prescriptions.edit_failed` | 1 | second-string-arg | `frontend/src/components/dashboard/edit-prescription-modal.tsx:128` |
| `prescriptions.edit_prescription` | 1 | second-string-arg | `frontend/src/components/dashboard/edit-prescription-modal.tsx:142` |
| `prescriptions.edit_success` | 1 | second-string-arg | `frontend/src/components/dashboard/edit-prescription-modal.tsx:124` |
| `prescriptions.failed_load_patients` | 1 | second-string-arg | `frontend/src/app/dashboard/prescriptions/new/page.tsx:31` |
| `prescriptions.fill_medication_names_error` | 1 | second-string-arg | `frontend/src/components/dashboard/edit-prescription-modal.tsx:100` |
| `prescriptions.finalized_readonly` | 1 | second-string-arg | `frontend/src/components/dashboard/edit-prescription-modal.tsx:94` |
| `prescriptions.finalized_readonly_notice` | 1 | second-string-arg | `frontend/src/components/dashboard/edit-prescription-modal.tsx:158` |
| `prescriptions.frequency_placeholder` | 1 | second-string-arg | `frontend/src/components/dashboard/edit-prescription-modal.tsx:225` |
| `prescriptions.history` | 1 | second-string-arg | `frontend/src/app/dashboard/prescriptions/page.tsx:267` |
| `prescriptions.instructions_placeholder` | 1 | second-string-arg | `frontend/src/components/dashboard/edit-prescription-modal.tsx:241` |
| `prescriptions.load_failed` | 1 | second-string-arg | `frontend/src/components/dashboard/edit-prescription-modal.tsx:66` |
| `prescriptions.medication_name_placeholder` | 1 | second-string-arg | `frontend/src/components/dashboard/edit-prescription-modal.tsx:211` |
| `prescriptions.medications` | 1 | second-string-arg | `frontend/src/components/dashboard/edit-prescription-modal.tsx:180` |
| `prescriptions.new_value` | 1 | second-string-arg | `frontend/src/components/dashboard/prescription-audit-modal.tsx:204` |
| `prescriptions.old_value` | 1 | second-string-arg | `frontend/src/components/dashboard/prescription-audit-modal.tsx:198` |
| `prescriptions.pdf_failed` | 1 | second-string-arg | `frontend/src/app/dashboard/prescriptions/page.tsx:108` |
| `prescriptions.save_changes` | 1 | second-string-arg | `frontend/src/components/dashboard/edit-prescription-modal.tsx:266` |
| `recall.avg_days` | 1 | second-string-arg | `frontend/src/components/dashboard/recall-page.tsx:152` |
| `recall.channel_both` | 1 | second-string-arg | `frontend/src/components/dashboard/recall-page.tsx:181` |
| `recall.channel_in_app` | 1 | second-string-arg | `frontend/src/components/dashboard/recall-page.tsx:179` |
| `recall.channel_sms` | 1 | second-string-arg | `frontend/src/components/dashboard/recall-page.tsx:180` |
| `recall.col_contact` | 1 | second-string-arg | `frontend/src/components/dashboard/recall-page.tsx:293` |
| `recall.col_days` | 1 | second-string-arg | `frontend/src/components/dashboard/recall-page.tsx:292` |
| `recall.col_doctor` | 1 | second-string-arg | `frontend/src/components/dashboard/recall-page.tsx:290` |
| `recall.col_last_visit` | 1 | second-string-arg | `frontend/src/components/dashboard/recall-page.tsx:291` |
| `recall.col_patient` | 1 | second-string-arg | `frontend/src/components/dashboard/recall-page.tsx:289` |
| `recall.days` | 1 | second-string-arg | `frontend/src/components/dashboard/recall-page.tsx:327` |
| `recall.deselect_all` | 1 | second-string-arg | `frontend/src/components/dashboard/recall-page.tsx:261` |
| `recall.due_list` | 1 | second-string-arg | `frontend/src/components/dashboard/recall-page.tsx:253` |
| `recall.eyebrow` | 1 | second-string-arg | `frontend/src/components/dashboard/recall-page.tsx:171` |
| `recall.failed_count` | 1 | second-string-arg | `frontend/src/components/dashboard/recall-page.tsx:241` |
| `recall.fetch_failed` | 1 | second-string-arg | `frontend/src/components/dashboard/recall-page.tsx:66` |
| `recall.footer_info` | 1 | second-string-arg | `frontend/src/components/dashboard/recall-page.tsx:360` |
| `recall.last_result` | 1 | second-string-arg | `frontend/src/components/dashboard/recall-page.tsx:228` |
| `recall.no_patients` | 1 | second-string-arg | `frontend/src/components/dashboard/recall-page.tsx:274` |
| `recall.select_all` | 1 | second-string-arg | `frontend/src/components/dashboard/recall-page.tsx:262` |
| `recall.select_at_least` | 1 | second-string-arg | `frontend/src/components/dashboard/recall-page.tsx:99` |
| `recall.selected` | 1 | second-string-arg | `frontend/src/components/dashboard/recall-page.tsx:159` |
| `recall.send_failed` | 1 | second-string-arg | `frontend/src/components/dashboard/recall-page.tsx:130` |
| `recall.send_partial` | 1 | second-string-arg | `frontend/src/components/dashboard/recall-page.tsx:123` |
| `recall.send_reminders` | 1 | second-string-arg | `frontend/src/components/dashboard/recall-page.tsx:196` |
| `recall.send_success` | 1 | second-string-arg | `frontend/src/components/dashboard/recall-page.tsx:118` |
| `recall.sending` | 1 | second-string-arg | `frontend/src/components/dashboard/recall-page.tsx:191` |
| `recall.sent_count` | 1 | second-string-arg | `frontend/src/components/dashboard/recall-page.tsx:236` |
| `recall.subtitle` | 1 | second-string-arg | `frontend/src/components/dashboard/recall-page.tsx:170` |
| `recall.title` | 1 | second-string-arg | `frontend/src/components/dashboard/recall-page.tsx:169` |
| `recall.total_due` | 1 | second-string-arg | `frontend/src/components/dashboard/recall-page.tsx:145` |
| `recall.total_processed` | 1 | second-string-arg | `frontend/src/components/dashboard/recall-page.tsx:232` |
| `register.no_plans` | 1 | second-string-arg | `frontend/src/app/(auth)/register/page.tsx:295` |
| `reports.executive_overview` | 1 | second-string-arg | `frontend/src/app/dashboard/reports/page.tsx:76` |
| `settings.branding.logo_hint` | 1 | second-string-arg | `frontend/src/app/dashboard/settings/branding/page.tsx:144` |
| `settings.branding.logo_url` | 1 | second-string-arg | `frontend/src/app/dashboard/settings/branding/page.tsx:139` |
| `settings.branding.pdf_desc` | 1 | second-string-arg | `frontend/src/app/dashboard/settings/branding/page.tsx:197` |
| `settings.branding.pdf_footer` | 1 | second-string-arg | `frontend/src/app/dashboard/settings/branding/page.tsx:213` |
| `settings.branding.pdf_footer_placeholder` | 1 | second-string-arg | `frontend/src/app/dashboard/settings/branding/page.tsx:215` |
| `settings.branding.pdf_header` | 1 | second-string-arg | `frontend/src/app/dashboard/settings/branding/page.tsx:206` |
| `settings.branding.pdf_header_placeholder` | 1 | second-string-arg | `frontend/src/app/dashboard/settings/branding/page.tsx:208` |
| `settings.branding.pdf_saved` | 1 | second-string-arg | `frontend/src/app/dashboard/settings/branding/page.tsx:81` |
| `settings.branding.pdf_title` | 1 | second-string-arg | `frontend/src/app/dashboard/settings/branding/page.tsx:196` |
| `settings.branding.primary_color` | 1 | second-string-arg | `frontend/src/app/dashboard/settings/branding/page.tsx:158` |
| `settings.branding.save_pdf` | 1 | second-string-arg | `frontend/src/app/dashboard/settings/branding/page.tsx:223` |
| `settings.branding.save_visuals` | 1 | second-string-arg | `frontend/src/app/dashboard/settings/branding/page.tsx:182` |
| `settings.branding.secondary_color` | 1 | second-string-arg | `frontend/src/app/dashboard/settings/branding/page.tsx:167` |
| `settings.branding.stamp_hint` | 1 | second-string-arg | `frontend/src/app/dashboard/settings/branding/page.tsx:152` |
| `settings.branding.stamp_url` | 1 | second-string-arg | `frontend/src/app/dashboard/settings/branding/page.tsx:149` |
| `settings.branding.subtitle` | 1 | second-string-arg | `frontend/src/app/dashboard/settings/branding/page.tsx:104` |
| `settings.branding.title` | 1 | second-string-arg | `frontend/src/app/dashboard/settings/branding/page.tsx:101` |
| `settings.branding.visuals_desc` | 1 | second-string-arg | `frontend/src/app/dashboard/settings/branding/page.tsx:130` |
| `settings.branding.visuals_saved` | 1 | second-string-arg | `frontend/src/app/dashboard/settings/branding/page.tsx:64` |
| `settings.branding.visuals_title` | 1 | second-string-arg | `frontend/src/app/dashboard/settings/branding/page.tsx:129` |
| `settings.paper_a4_desc` | 1 | second-string-arg | `frontend/src/app/dashboard/settings/page.tsx:169` |
| `settings.paper_a5_desc` | 1 | second-string-arg | `frontend/src/app/dashboard/settings/page.tsx:170` |
| `settings.paper_thermal_desc` | 1 | second-string-arg | `frontend/src/app/dashboard/settings/page.tsx:171` |
| `settings.printer_subtitle` | 1 | second-string-arg | `frontend/src/app/dashboard/settings/page.tsx:165` |
| `settings.printer_title` | 1 | second-string-arg | `frontend/src/app/dashboard/settings/page.tsx:162` |
| `settings.save_failed` | 1 | second-string-arg | `frontend/src/app/dashboard/settings/page.tsx:184` |
| `settings.workspace_controls` | 1 | second-string-arg | `frontend/src/app/dashboard/settings/page.tsx:133` |
| `sms.col_date` | 1 | second-string-arg | `frontend/src/components/dashboard/sms-page.tsx:267` |
| `sms.col_message` | 1 | second-string-arg | `frontend/src/components/dashboard/sms-page.tsx:264` |
| `sms.col_phone` | 1 | second-string-arg | `frontend/src/components/dashboard/sms-page.tsx:263` |
| `sms.col_provider` | 1 | second-string-arg | `frontend/src/components/dashboard/sms-page.tsx:266` |
| `sms.col_status` | 1 | second-string-arg | `frontend/src/components/dashboard/sms-page.tsx:265` |
| `sms.delivered` | 1 | second-string-arg | `frontend/src/components/dashboard/sms-page.tsx:154` |
| `sms.empty_message` | 1 | second-string-arg | `frontend/src/components/dashboard/sms-page.tsx:126` |
| `sms.failed` | 1 | second-string-arg | `frontend/src/components/dashboard/sms-page.tsx:155` |
| `sms.full_message` | 1 | second-string-arg | `frontend/src/components/dashboard/sms-page.tsx:301` |
| `sms.history` | 1 | second-string-arg | `frontend/src/components/dashboard/sms-page.tsx:246` |
| `sms.invalid_phone` | 1 | second-string-arg | `frontend/src/components/dashboard/sms-page.tsx:121` |
| `sms.message` | 1 | second-string-arg | `frontend/src/components/dashboard/sms-page.tsx:207` |
| `sms.message_placeholder` | 1 | second-string-arg | `frontend/src/components/dashboard/sms-page.tsx:212` |
| `sms.messaging_center` | 1 | second-string-arg | `frontend/src/components/dashboard/sms-page.tsx:164` |
| `sms.no_logs` | 1 | second-string-arg | `frontend/src/components/dashboard/sms-page.tsx:256` |
| `sms.page_info` | 1 | second-string-arg | `frontend/src/components/dashboard/sms-page.tsx:317` |
| `sms.pending` | 1 | second-string-arg | `frontend/src/components/dashboard/sms-page.tsx:156` |
| `sms.phone` | 1 | second-string-arg | `frontend/src/components/dashboard/sms-page.tsx:194` |
| `sms.phone_hint` | 1 | second-string-arg | `frontend/src/components/dashboard/sms-page.tsx:203` |
| `sms.send_btn` | 1 | second-string-arg | `frontend/src/components/dashboard/sms-page.tsx:234` |
| `sms.send_failed` | 1 | second-string-arg | `frontend/src/components/dashboard/sms-page.tsx:144` |
| `sms.send_sms` | 1 | second-string-arg | `frontend/src/components/dashboard/sms-page.tsx:190` |
| `sms.send_success` | 1 | second-string-arg | `frontend/src/components/dashboard/sms-page.tsx:138` |
| `sms.sending` | 1 | second-string-arg | `frontend/src/components/dashboard/sms-page.tsx:229` |
| `sms.subtitle` | 1 | second-string-arg | `frontend/src/components/dashboard/sms-page.tsx:163` |
| `sms.title` | 1 | second-string-arg | `frontend/src/components/dashboard/sms-page.tsx:162` |
| `sms.total_sent` | 1 | second-string-arg | `frontend/src/components/dashboard/sms-page.tsx:153` |
| `status.CANCELLED` | 1 | second-string-arg | `frontend/src/components/dashboard/imaging-page.tsx:310` |
| `status.COMPLETED` | 1 | second-string-arg | `frontend/src/components/dashboard/imaging-page.tsx:309` |
| `status.IN_PROGRESS` | 1 | second-string-arg | `frontend/src/components/dashboard/imaging-page.tsx:308` |
| `status.ORDERED` | 1 | second-string-arg | `frontend/src/components/dashboard/imaging-page.tsx:306` |
| `status.SCHEDULED` | 1 | second-string-arg | `frontend/src/components/dashboard/imaging-page.tsx:307` |
| `subscription.subtitle` | 1 | second-string-arg | `frontend/src/components/dashboard/subscription-page.tsx:177` |
| `subscription.title` | 1 | second-string-arg | `frontend/src/components/dashboard/subscription-page.tsx:174` |
| `telemedicine.actions` | 1 | second-string-arg | `frontend/src/components/dashboard/telemedicine-page.tsx:387` |
| `telemedicine.active_sessions` | 1 | second-string-arg | `frontend/src/components/dashboard/telemedicine-page.tsx:363` |
| `telemedicine.appointment_date` | 1 | second-string-arg | `frontend/src/components/dashboard/telemedicine-page.tsx:381` |
| `telemedicine.confirm_end` | 1 | second-string-arg | `frontend/src/components/dashboard/telemedicine-page.tsx:452` |
| `telemedicine.end` | 1 | second-string-arg | `frontend/src/components/dashboard/telemedicine-page.tsx:466` |
| `telemedicine.end_error` | 1 | second-string-arg | `frontend/src/components/dashboard/telemedicine-page.tsx:176` |
| `telemedicine.end_session` | 1 | second-string-arg | `frontend/src/components/dashboard/telemedicine-page.tsx:451` |
| `telemedicine.join` | 1 | second-string-arg | `frontend/src/components/dashboard/telemedicine-page.tsx:445` |
| `telemedicine.messages` | 1 | second-string-arg | `frontend/src/components/dashboard/telemedicine-page.tsx:480` |
| `telemedicine.no_sessions` | 1 | second-string-arg | `frontend/src/components/dashboard/telemedicine-page.tsx:370` |
| `telemedicine.patient` | 1 | second-string-arg | `frontend/src/components/dashboard/telemedicine-page.tsx:378` |
| `telemedicine.status` | 1 | second-string-arg | `frontend/src/components/dashboard/telemedicine-page.tsx:384` |
| `telemedicine.status_active` | 1 | second-string-arg | `frontend/src/components/dashboard/telemedicine-page.tsx:433` |
| `telemedicine.status_ended` | 1 | second-string-arg | `frontend/src/components/dashboard/telemedicine-page.tsx:434` |
| `telemedicine.subtitle` | 1 | second-string-arg | `frontend/src/components/dashboard/telemedicine-page.tsx:343` |
| `telemedicine.title` | 1 | second-string-arg | `frontend/src/components/dashboard/telemedicine-page.tsx:340` |
| `users.activate` | 1 | second-string-arg | `frontend/src/components/dashboard/users-page.tsx:250` |
| `users.activated` | 1 | second-string-arg | `frontend/src/components/dashboard/users-page.tsx:123` |
| `users.active_account` | 1 | second-string-arg | `frontend/src/components/dashboard/users-page.tsx:449` |
| `users.add_user` | 1 | second-string-arg | `frontend/src/app/dashboard/users/new/page.tsx:55` |
| `users.add_user_subtitle` | 1 | second-string-arg | `frontend/src/app/dashboard/users/new/page.tsx:58` |
| `users.create_success` | 1 | second-string-arg | `frontend/src/app/dashboard/users/new/page.tsx:41` |
| `users.deactivate` | 1 | second-string-arg | `frontend/src/components/dashboard/users-page.tsx:250` |
| `users.deactivated` | 1 | second-string-arg | `frontend/src/components/dashboard/users-page.tsx:123` |
| `users.delete_confirm` | 1 | second-string-arg | `frontend/src/components/dashboard/users-page.tsx:132` |
| `users.delete_user` | 1 | second-string-arg | `frontend/src/components/dashboard/users-page.tsx:131` |
| `users.edit_staff` | 1 | second-string-arg | `frontend/src/components/dashboard/users-page.tsx:382` |
| `users.edit_user` | 1 | second-string-arg | `frontend/src/components/dashboard/users-page.tsx:239` |
| `users.editing` | 1 | second-string-arg | `frontend/src/components/dashboard/users-page.tsx:391` |
| `users.new_password` | 1 | second-string-arg | `frontend/src/components/dashboard/users-page.tsx:455` |
| `users.save_changes` | 1 | second-string-arg | `frontend/src/components/dashboard/users-page.tsx:480` |
| `users.subtitle` | 1 | second-string-arg | `frontend/src/components/dashboard/users-page.tsx:157` |
| `users.toggle_failed` | 1 | second-string-arg | `frontend/src/components/dashboard/users-page.tsx:126` |
| `users.update_failed` | 1 | second-string-arg | `frontend/src/components/dashboard/users-page.tsx:114` |
| `users.update_success` | 1 | second-string-arg | `frontend/src/components/dashboard/users-page.tsx:110` |

## Method and limitations

- Bundles are flattened by dot-joining nested object keys; arrays are leaves.
- Only string-literal keys in t() calls are resolved; dynamic template and
  expression keys are counted but cannot be checked statically.
- The scanner is a purpose-built lexer (comments, strings, template literals
  with ${} recursion, regex literals, JSX-text apostrophe disambiguation).
  It does not build a full AST; exotic syntax could be misread.
- Single namespace (`common`, defaultNS) per `frontend/src/lib/i18n.ts`.

