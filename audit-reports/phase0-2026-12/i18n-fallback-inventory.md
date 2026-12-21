# i18n fallback inventory - Kartela.al (Phase 0, 2026-12)

- Generated: 2026-12-21T00:47:51.875Z by `scripts/check-i18n-fallbacks.mjs`
- Bundles: `frontend/public/locales/en/common.json` (1687 keys), `frontend/public/locales/sq/common.json` (1687 keys)
- Files scanned: 215 (.ts/.tsx under `frontend/src`); 65 file(s) contain fallback-carrying t() calls
- Static t() calls: 1904 total, 798 carrying an inline fallback
- Scope: static t() calls with an inline fallback literal (second string
  argument, defaultValue option, or || literal). Dynamic/expression keys
  are out of scope; see scripts/check-i18n.mjs for the full call census.
- This is a REPORT, not a gate: the script always exits 0.

## Summary

| Classification | Count | Meaning |
|---|---|---|
| **DIFFERS** | **97** | fallback differs from the bundle value(s) - latent bug class: UI shows one string, translators edit another |
| KEY_MISSING | 0 | key not in the bundle(s) - the fallback masks a missing key at runtime |
| MATCH_EN | 560 | fallback equals the en value (sq value differs, or key missing in sq) |
| MATCH_SQ | 128 | fallback equals the sq value (en value differs, or key missing in en) |
| MATCH_BOTH | 13 | fallback equals both en and sq values (harmless duplicate) |
| **Total fallback-carrying calls** | **798** | |

Fallback pattern breakdown:

| Pattern | Count |
|---|
| Second string argument t(key, "fallback") | 793 |
| Options object t(key, { defaultValue: "..." }) | 3 |
| Or-literal t(key) || "fallback") | 2 |

## DIFFERS - actionable (97)

The key resolves in at least one bundle, but the inline fallback text
differs from the resolved bundle value(s). Where the key exists in the
bundle the fallback is dead code that can drift; review each row and
either remove the fallback or align it. Where the key exists in only
one bundle the fallback also masks a parity gap.

| # | Site | Key | Pattern | Fallback | en value | sq value |
|---|---|---|---|---|---|---|
| 1 | `frontend/src/app/admin/blog/page.tsx:98` | `admin.blog.create` | second-string-arg | New Post | Create Post | Krijo Postim |
| 2 | `frontend/src/app/admin/layout.tsx:23` | `admin.blog.title` | second-string-arg | Blog | Blog Posts | Postimet e Blogut |
| 3 | `frontend/src/app/admin/help/page.tsx:97` | `admin.help.create` | second-string-arg | New Article | Create Article | Krijo Artikull |
| 4 | `frontend/src/app/admin/layout.tsx:24` | `admin.help.title` | second-string-arg | Help | Help Articles | Artikujt e Ndihmës |
| 5 | `frontend/src/app/admin/plans/page.tsx:69` | `admin.plans.deactivate` | second-string-arg | Deactivate plan | Deactivate | Çaktivizo |
| 6 | `frontend/src/app/admin/tenants/page.tsx:71` | `admin.tenants.activate` | second-string-arg | Activate clinic | Activate | Aktivizo |
| 7 | `frontend/src/app/admin/tenants/page.tsx:71` | `admin.tenants.suspend` | second-string-arg | Suspend clinic | Suspend | Pezullo |
| 8 | `frontend/src/app/admin/users/page.tsx:83` | `admin.users.disable` | second-string-arg | Disable user | Disable | Çaktivizo |
| 9 | `frontend/src/app/admin/users/page.tsx:83` | `admin.users.enable` | second-string-arg | Enable user | Enable | Aktivizo |
| 10 | `frontend/src/components/dashboard/calendar-page.tsx:981` | `calendar.date` | second-string-arg | Data | Date * | Data * |
| 11 | `frontend/src/components/dashboard/calendar-page.tsx:927` | `calendar.delete_title` | second-string-arg | Fshi | Delete Appointment | Fshi Takimin |
| 12 | `frontend/src/components/dashboard/calendar-page.tsx:991` | `calendar.time` | second-string-arg | Koha | Time * | Koha * |
| 13 | `frontend/src/components/dashboard/calendar-page.tsx:483` | `calendar.title` | second-string-arg | Kalendari | Appointment Scheduler | Kalendari i Takimeve |
| 14 | `frontend/src/components/dashboard/calendar-page.tsx:553` | `calendar.workflow_desc` | second-string-arg | Lëvizni pacientët nga rezervimi te check-in, konsultimi dhe përfundimi. | Move patients from booking to check-in, consultation, and completion without leaving the schedule. | Lëvizni pacientët nga rezervimi te check-in, konsultimi dhe përfundimi pa dalë nga kalendari. |
| 15 | `frontend/src/components/dashboard/patient-detail-page.tsx:414` | `common.add_item` | second-string-arg | Add... | Add Item | Shto |
| 16 | `frontend/src/app/dashboard/patients/new/page.tsx:370` | `common.cancel` | second-string-arg | Done | Cancel | Anulo |
| 17 | `frontend/src/components/dashboard/page.tsx:191` | `common.loading_statistics` | second-string-arg | Loading dashboard statistics... | Loading statistics... | Duke ngarkuar statistikat... |
| 18 | `frontend/src/components/dashboard/page.tsx:257` | `dashboard.active_in_clinic` | second-string-arg | Total active records | Active in clinic | Aktive në klinikë |
| 19 | `frontend/src/components/dashboard/page.tsx:1058` | `dashboard.analytics_overview` | second-string-arg | Performance Analytics | Analytics Overview | Përmbledhje Analitike |
| 20 | `frontend/src/components/dashboard/page.tsx:1059` | `dashboard.analytics_subtitle` | second-string-arg | Visual breakdown of metrics and activities | Today's operational metrics | Metrikat operative të ditës |
| 21 | `frontend/src/components/dashboard/page.tsx:603` | `dashboard.appointments_list` | second-string-arg | Today's Appointments | TODAY'S APPOINTMENT LIST | LISTA E TAKIMEVE SOT |
| 22 | `frontend/src/components/dashboard/page.tsx:606` | `dashboard.clinic_queue_subtitle` | second-string-arg | Patients scheduled for today | Clinic queue and statuses | Radha klinike dhe statuset |
| 23 | `frontend/src/components/dashboard/page.tsx:266` | `dashboard.completed_count` | second-string-arg | Completed: {{count}} | {{count}} completed | {{count}} të kryera |
| 24 | `frontend/src/components/dashboard/page.tsx:296` | `dashboard.completed_count` | second-string-arg | Completed: {{count}} | {{count}} completed | {{count}} të kryera |
| 25 | `frontend/src/components/dashboard/page.tsx:335` | `dashboard.completed_count` | second-string-arg | Completed: {{count}} | {{count}} completed | {{count}} të kryera |
| 26 | `frontend/src/components/dashboard/page.tsx:365` | `dashboard.completed_count` | second-string-arg | Completed: {{count}} | {{count}} completed | {{count}} të kryera |
| 27 | `frontend/src/components/dashboard/page.tsx:828` | `dashboard.date` | second-string-arg | Issued Date | Ordered Date | Data e Porosisë |
| 28 | `frontend/src/components/dashboard/page.tsx:655` | `dashboard.default_reason` | second-string-arg | Routine Checkup | Clinical consultation | Konsultim klinik |
| 29 | `frontend/src/components/dashboard/page.tsx:168` | `dashboard.load_error` | second-string-arg | Failed to load dashboard data. | Failed to load dashboard statistics | Ngarkimi i statistikave dështoi |
| 30 | `frontend/src/components/dashboard/page.tsx:275` | `dashboard.needs_followup` | second-string-arg | Pending collections | Needs follow-up | Për ndjekje |
| 31 | `frontend/src/components/dashboard/page.tsx:1036` | `dashboard.no_activity` | second-string-arg | No recent logs. | No recent activity yet. | Ende pa aktivitet. |
| 32 | `frontend/src/components/dashboard/page.tsx:671` | `dashboard.no_appointments` | second-string-arg | No appointments scheduled | No appointments scheduled for today. | Nuk ka takime për sot. |
| 33 | `frontend/src/components/dashboard/page.tsx:672` | `dashboard.no_appointments_desc` | second-string-arg | There are no appointments today. | New appointments will appear here. | Takimet e reja do të shfaqen këtu. |
| 34 | `frontend/src/components/dashboard/page.tsx:284` | `dashboard.pending` | second-string-arg | Awaiting test results | Pending | Në pritje |
| 35 | `frontend/src/components/dashboard/page.tsx:281` | `dashboard.pending_labs` | second-string-arg | Pending Labs | Lab | Laboratori |
| 36 | `frontend/src/components/dashboard/page.tsx:211` | `dashboard.quick_prescribe` | second-string-arg | New Prescription | Prescribe | Recetë |
| 37 | `frontend/src/components/dashboard/page.tsx:613` | `dashboard.view_all` | second-string-arg | View Calendar | View All | Shiko të Gjitha |
| 38 | `frontend/src/app/dashboard/availability/error.tsx:23` | `errors.page_error` | second-string-arg | Page error | Page Error | Gabim në Faqe |
| 39 | `frontend/src/app/dashboard/billing/error.tsx:23` | `errors.page_error` | second-string-arg | Page error | Page Error | Gabim në Faqe |
| 40 | `frontend/src/app/dashboard/calendar/error.tsx:23` | `errors.page_error` | second-string-arg | Page error | Page Error | Gabim në Faqe |
| 41 | `frontend/src/app/dashboard/inventory/error.tsx:23` | `errors.page_error` | second-string-arg | Page error | Page Error | Gabim në Faqe |
| 42 | `frontend/src/app/dashboard/labs/error.tsx:23` | `errors.page_error` | second-string-arg | Page error | Page Error | Gabim në Faqe |
| 43 | `frontend/src/app/dashboard/patients/error.tsx:23` | `errors.page_error` | second-string-arg | Page error | Page Error | Gabim në Faqe |
| 44 | `frontend/src/app/dashboard/inventory/not-found.tsx:21` | `errors.page_not_found` | second-string-arg | The page you are looking for does not exist or has been moved. | Page not found | Faqja nuk u gjet |
| 45 | `frontend/src/app/dashboard/billing/error.tsx:40` | `errors.something_wrong_loading` | second-string-arg | Something went wrong while loading this page. | Something went wrong while loading this page. Please try again or return to the dashboard. | Diçka shkoi keq gjatë ngarkimit të kësaj faqe. Ju lutemi provoni përsëri ose kthehuni te paneli kryesor. |
| 46 | `frontend/src/app/dashboard/calendar/error.tsx:40` | `errors.something_wrong_loading` | second-string-arg | Something went wrong while loading this page. | Something went wrong while loading this page. Please try again or return to the dashboard. | Diçka shkoi keq gjatë ngarkimit të kësaj faqe. Ju lutemi provoni përsëri ose kthehuni te paneli kryesor. |
| 47 | `frontend/src/app/dashboard/labs/error.tsx:40` | `errors.something_wrong_loading` | second-string-arg | Something went wrong while loading this page. | Something went wrong while loading this page. Please try again or return to the dashboard. | Diçka shkoi keq gjatë ngarkimit të kësaj faqe. Ju lutemi provoni përsëri ose kthehuni te paneli kryesor. |
| 48 | `frontend/src/app/dashboard/patients/[id]/error.tsx:32` | `errors.something_wrong_loading` | second-string-arg | Something went wrong while loading this page. | Something went wrong while loading this page. Please try again or return to the dashboard. | Diçka shkoi keq gjatë ngarkimit të kësaj faqe. Ju lutemi provoni përsëri ose kthehuni te paneli kryesor. |
| 49 | `frontend/src/app/dashboard/patients/error.tsx:40` | `errors.something_wrong_loading` | second-string-arg | Something went wrong while loading this page. | Something went wrong while loading this page. Please try again or return to the dashboard. | Diçka shkoi keq gjatë ngarkimit të kësaj faqe. Ju lutemi provoni përsëri ose kthehuni te paneli kryesor. |
| 50 | `frontend/src/components/dashboard/imaging-page.tsx:242` | `imaging.load_error` | second-string-arg | Failed to load order | Failed to load imaging orders | Ngarkimi i kërkesave të imazherisë dështoi |
| 51 | `frontend/src/app/dashboard/inventory/page.tsx:1003` | `inventory.category_name_placeholder` | second-string-arg | e.g., Medications, Supplies | e.g., Medical Supplies | p.sh., Furnizime Mjekësore |
| 52 | `frontend/src/app/dashboard/inventory/page.tsx:1050` | `inventory.confirm_delete_category` | second-string-arg | Are you sure you want to delete this category? Items in this category will become uncategorized. | Are you sure you want to delete this category? Items in this category will be uncategorized. | A jeni i sigurt që doni të fshini këtë kategori? Artikujt në këtë kategori do të mbeten pa kategori. |
| 53 | `frontend/src/app/dashboard/inventory/page.tsx:789` | `inventory.description_placeholder` | second-string-arg | Optional description... | Optional notes about this item... | Shënime opsionale rreth këtij artikulli... |
| 54 | `frontend/src/app/dashboard/inventory/page.tsx:763` | `inventory.name` | second-string-arg | Name | Item Name | Emri i Artikullit |
| 55 | `frontend/src/app/dashboard/inventory/page.tsx:764` | `inventory.name_placeholder` | second-string-arg | Item name | e.g., Disposable Gloves | p.sh., Doreza të Përdorshme |
| 56 | `frontend/src/app/dashboard/inventory/page.tsx:774` | `inventory.no_category` | second-string-arg | No Category | Uncategorized | Pa kategori |
| 57 | `frontend/src/app/dashboard/inventory/page.tsx:608` | `inventory.no_low_stock` | second-string-arg | No low-stock alerts | No items are running low | Nuk ka artikuj me stock të ulët |
| 58 | `frontend/src/app/dashboard/inventory/page.tsx:676` | `inventory.no_movements` | second-string-arg | No movements recorded | No stock movements recorded | Nuk ka lëvizje të regjistruara |
| 59 | `frontend/src/app/dashboard/inventory/page.tsx:974` | `inventory.no_movements` | second-string-arg | No movements recorded | No stock movements recorded | Nuk ka lëvizje të regjistruara |
| 60 | `frontend/src/app/dashboard/inventory/page.tsx:917` | `inventory.quantity` | second-string-arg | Current Quantity | Quantity | Sasia |
| 61 | `frontend/src/app/dashboard/inventory/page.tsx:863` | `inventory.reason_placeholder` | second-string-arg | e.g., Monthly restock, Treatment use | Reason for movement... | Arsyeja e lëvizjes... |
| 62 | `frontend/src/app/dashboard/inventory/page.tsx:838` | `inventory.record_movement` | second-string-arg | Record Stock Movement | Record Movement | Regjistro Lëvizje |
| 63 | `frontend/src/app/dashboard/inventory/page.tsx:867` | `inventory.reference_placeholder` | second-string-arg | Invoice/Order number | Reference / invoice number | Referenca / numri i faturës |
| 64 | `frontend/src/app/dashboard/inventory/page.tsx:618` | `inventory.th_min_stock` | second-string-arg | Min Stock | Min | Min |
| 65 | `frontend/src/app/dashboard/inventory/page.tsx:617` | `inventory.th_qty` | second-string-arg | Current Qty | Qty | Sasia |
| 66 | `frontend/src/app/dashboard/inventory/page.tsx:492` | `inventory.th_sell` | second-string-arg | Sell Price | Sell | Shitja |
| 67 | `frontend/src/app/dashboard/inventory/page.tsx:688` | `inventory.th_user` | second-string-arg | By | User | Përdoruesi |
| 68 | `frontend/src/app/dashboard/inventory/page.tsx:851` | `inventory.type_ADJUSTMENT` | second-string-arg | Adjustment (Stock In) | Adjustment | Rregullim |
| 69 | `frontend/src/app/dashboard/inventory/page.tsx:853` | `inventory.type_EXPIRED` | second-string-arg | Expired (Stock Out) | Expired | Skaduar |
| 70 | `frontend/src/app/dashboard/inventory/page.tsx:849` | `inventory.type_PURCHASE` | second-string-arg | Purchase (Stock In) | Purchase | Blerje |
| 71 | `frontend/src/app/dashboard/inventory/page.tsx:850` | `inventory.type_RETURNED` | second-string-arg | Returned (Stock In) | Returned | Kthyer |
| 72 | `frontend/src/app/dashboard/inventory/page.tsx:854` | `inventory.type_SALE` | second-string-arg | Sale (Stock Out) | Sale | Shitje |
| 73 | `frontend/src/app/dashboard/inventory/page.tsx:852` | `inventory.type_USED` | second-string-arg | Used (Stock Out) | Used | Përdorur |
| 74 | `frontend/src/components/dashboard/patient-detail-page.tsx:685` | `patient_file.allergy_placeholder` | second-string-arg | e.g. Penicillin | One allergy per line | Një alergji për rresht |
| 75 | `frontend/src/components/dashboard/patient-detail-page.tsx:686` | `patient_file.condition_placeholder` | second-string-arg | e.g. Diabetes | One condition per line | Një gjendje për rresht |
| 76 | `frontend/src/components/dashboard/patient-detail-page.tsx:687` | `patient_file.medication_placeholder` | second-string-arg | e.g. Metformin | One medication per line | Një medikament për rresht |
| 77 | `frontend/src/components/dashboard/patient-detail-page.tsx:688` | `patient_file.surgery_placeholder` | second-string-arg | e.g. Appendectomy | One surgery per line | Një operacion për rresht |
| 78 | `frontend/src/components/dashboard/patient-detail-page.tsx:689` | `patient_file.vaccination_placeholder` | second-string-arg | e.g. COVID-19 | One vaccination per line | Një vaksinim për rresht |
| 79 | `frontend/src/components/dashboard/patients-page.tsx:233` | `patients.add_new_for` | default-value-option | Add patient " | Add patient "{{query}}" | Shto pacientin "{{query}}" |
| 80 | `frontend/src/components/dashboard/patients-page.tsx:221` | `patients.no_results_for` | default-value-option | No patients found for " | No patients found for "{{query}}" | Nuk u gjet asnjë pacient për "{{query}}" |
| 81 | `frontend/src/components/dashboard/edit-prescription-modal.tsx:188` | `prescriptions.add_medication` | second-string-arg | Shto Medikament | Add Medication | Shto medikament |
| 82 | `frontend/src/components/dashboard/edit-prescription-modal.tsx:218` | `prescriptions.dosage_placeholder` | second-string-arg | Doza (p.sh. 500mg) | Dosage (e.g., 500mg) | Doza (p.sh., 500mg) |
| 83 | `frontend/src/components/dashboard/edit-prescription-modal.tsx:104` | `prescriptions.duration_required_error` | second-string-arg | Jepni një kohëzgjatje të vlefshme në ditë | Enter a valid duration in days for each medication | Vendosni një kohëzgjatje të vlefshme në ditë për çdo medikament |
| 84 | `frontend/src/app/dashboard/prescriptions/page.tsx:256` | `prescriptions.edit` | second-string-arg | Edito | Edit | Ndrysho |
| 85 | `frontend/src/components/dashboard/edit-prescription-modal.tsx:128` | `prescriptions.edit_failed` | second-string-arg | Dështoi përditësimi i recetës | Failed to update prescription | Përditësimi i recetës dështoi |
| 86 | `frontend/src/components/dashboard/edit-prescription-modal.tsx:142` | `prescriptions.edit_prescription` | second-string-arg | Edito Recetën | Edit Prescription | Ndrysho Recetën |
| 87 | `frontend/src/components/dashboard/edit-prescription-modal.tsx:100` | `prescriptions.fill_medication_names_error` | second-string-arg | Plotësoni emrin, dozën dhe frekuencën e çdo medikamenti | Please fill in all medication names | Ju lutemi plotësoni emrat e të gjitha medikamenteve |
| 88 | `frontend/src/components/dashboard/edit-prescription-modal.tsx:225` | `prescriptions.frequency_placeholder` | second-string-arg | Frekuenca (p.sh. 2x/ditë) | Frequency (e.g., 3x daily) | Frekuenca (p.sh., 3 herë në ditë) |
| 89 | `frontend/src/components/dashboard/edit-prescription-modal.tsx:241` | `prescriptions.instructions_placeholder` | second-string-arg | Udhëzime (opsionale) | Instructions (e.g., Take after meals) | Udhëzime (p.sh., Merr pas vakteve) |
| 90 | `frontend/src/components/dashboard/edit-prescription-modal.tsx:180` | `prescriptions.medications` | second-string-arg | Medikamentet | Medications | Medikamente |
| 91 | `frontend/src/components/dashboard/recall-page.tsx:123` | `recall.send_partial` | second-string-arg | {{count} dështuan. | {{count}} failed. | {{count}} dështuan. |
| 92 | `frontend/src/components/dashboard/sms-page.tsx:121` | `sms.invalid_phone` | second-string-arg | Phone must be in E.164 format (e.g. +355691234567) | Phone must be in E.164 format (e.g. +355****4567) | Numri duhet të jetë në formatin E.164 (p.sh. +355****4567) |
| 93 | `frontend/src/components/dashboard/sms-page.tsx:203` | `sms.phone_hint` | second-string-arg | E.164 format, e.g. +355691234567 | E.164 format, e.g. +355****4567 | Formati E.164, p.sh. +355****4567 |
| 94 | `frontend/src/components/dashboard/subscription-page.tsx:177` | `subscription.subtitle` | second-string-arg | Manage your clinic subscription and billing | Manage your clinic plan | Menaxho planin e klinikës |
| 95 | `frontend/src/components/dashboard/users-page.tsx:131` | `users.delete_user` | second-string-arg | Delete User | Delete user | Fshi përdoruesin |
| 96 | `frontend/src/components/dashboard/users-page.tsx:157` | `users.subtitle` | second-string-arg | Manage clinic staff and their roles | Manage staff members and their roles | Menaxho anëtarët e stafit dhe rolet e tyre |
| 97 | `frontend/src/components/dashboard/users-page.tsx:147` | `users.title` | second-string-arg | Users | Staff Management | Menaxhimi i Stafit |

## KEY_MISSING (0)

None - every fallback-carrying key resolves in at least one bundle.

## MATCH_EN (560)

Fallback equals the en value. In the Albanian-first UI these render
the fallback (English) whenever the sq lookup misses; where the key
exists in sq with a different value the fallback is redundant.

| # | Site | Key | Pattern | Fallback | en value | sq value |
|---|---|---|---|---|---|---|
| 1 | `frontend/src/app/admin/blog/[id]/edit/page.tsx:157` | `admin.blog.category` | second-string-arg | Category | Category | Kategoria |
| 2 | `frontend/src/app/admin/blog/new/page.tsx:131` | `admin.blog.category` | second-string-arg | Category | Category | Kategoria |
| 3 | `frontend/src/app/admin/blog/page.tsx:113` | `admin.blog.category` | second-string-arg | Category | Category | Kategoria |
| 4 | `frontend/src/app/admin/blog/[id]/edit/page.tsx:181` | `admin.blog.content` | second-string-arg | Content | Content | Përmbajtja |
| 5 | `frontend/src/app/admin/blog/new/page.tsx:157` | `admin.blog.content` | second-string-arg | Content | Content | Përmbajtja |
| 6 | `frontend/src/app/admin/blog/new/page.tsx:225` | `admin.blog.create` | second-string-arg | Create Post | Create Post | Krijo Postim |
| 7 | `frontend/src/app/admin/blog/new/page.tsx:85` | `admin.blog.create_post` | second-string-arg | New Blog Post | New Blog Post | Post i Ri në Blog |
| 8 | `frontend/src/app/admin/blog/page.tsx:115` | `admin.blog.date` | second-string-arg | Date | Date | Data |
| 9 | `frontend/src/app/admin/blog/page.tsx:85` | `admin.blog.delete` | second-string-arg | Delete | Delete | Fshi |
| 10 | `frontend/src/app/admin/blog/page.tsx:176` | `admin.blog.delete` | second-string-arg | Delete | Delete | Fshi |
| 11 | `frontend/src/app/admin/blog/page.tsx:83` | `admin.blog.delete_post` | second-string-arg | Delete post | Delete post | Fshi postimin |
| 12 | `frontend/src/app/admin/blog/[id]/edit/page.tsx:113` | `admin.blog.edit_post` | second-string-arg | Edit Blog Post | Edit Blog Post | Redakto Postimin |
| 13 | `frontend/src/app/admin/blog/[id]/edit/page.tsx:169` | `admin.blog.excerpt` | second-string-arg | Excerpt | Excerpt | Përmbledhja |
| 14 | `frontend/src/app/admin/blog/new/page.tsx:144` | `admin.blog.excerpt` | second-string-arg | Excerpt | Excerpt | Përmbledhja |
| 15 | `frontend/src/app/admin/blog/[id]/edit/page.tsx:215` | `admin.blog.featured` | second-string-arg | Featured | Featured | I theksuar |
| 16 | `frontend/src/app/admin/blog/new/page.tsx:193` | `admin.blog.featured` | second-string-arg | Featured | Featured | I theksuar |
| 17 | `frontend/src/app/admin/blog/new/page.tsx:96` | `admin.blog.fill_details` | second-string-arg | Fill in the details for the new post | Fill in the details for the new post | Plotëso detajet e postimit të ri |
| 18 | `frontend/src/app/admin/blog/[id]/edit/page.tsx:194` | `admin.blog.image_url` | second-string-arg | Image URL | Image URL | URL e Imazhit |
| 19 | `frontend/src/app/admin/blog/new/page.tsx:171` | `admin.blog.image_url` | second-string-arg | Image URL | Image URL | URL e Imazhit |
| 20 | `frontend/src/app/admin/blog/[id]/edit/page.tsx:123` | `admin.blog.post_details` | second-string-arg | Post Details | Post Details | Detajet e Postimit |
| 21 | `frontend/src/app/admin/blog/new/page.tsx:95` | `admin.blog.post_details` | second-string-arg | Post Details | Post Details | Detajet e Postimit |
| 22 | `frontend/src/app/admin/blog/[id]/edit/page.tsx:130` | `admin.blog.post_title` | second-string-arg | Title | Title | Titulli |
| 23 | `frontend/src/app/admin/blog/new/page.tsx:102` | `admin.blog.post_title` | second-string-arg | Title | Title | Titulli |
| 24 | `frontend/src/app/admin/blog/page.tsx:112` | `admin.blog.post_title` | second-string-arg | Title | Title | Titulli |
| 25 | `frontend/src/app/admin/blog/[id]/edit/page.tsx:228` | `admin.blog.published` | second-string-arg | Published | Published | Publikuar |
| 26 | `frontend/src/app/admin/blog/new/page.tsx:206` | `admin.blog.published` | second-string-arg | Published | Published | Publikuar |
| 27 | `frontend/src/app/admin/help/[id]/edit/page.tsx:221` | `admin.blog.published` | second-string-arg | Published | Published | Publikuar |
| 28 | `frontend/src/app/admin/help/new/page.tsx:208` | `admin.blog.published` | second-string-arg | Published | Published | Publikuar |
| 29 | `frontend/src/app/admin/blog/page.tsx:114` | `admin.blog.status` | second-string-arg | Status | Status | Statusi |
| 30 | `frontend/src/app/admin/help/page.tsx:114` | `admin.blog.status` | second-string-arg | Status | Status | Statusi |
| 31 | `frontend/src/app/admin/blog/page.tsx:91` | `admin.blog.title` | second-string-arg | Blog Posts | Blog Posts | Postimet e Blogut |
| 32 | `frontend/src/app/admin/blog/[id]/edit/page.tsx:124` | `admin.blog.update_details` | second-string-arg | Update the post details below | Update the post details below | Përditëso detajet e postimit më poshtë |
| 33 | `frontend/src/app/admin/help/[id]/edit/page.tsx:114` | `admin.help.article_details` | second-string-arg | Article Details | Article Details | Detajet e Artikullit |
| 34 | `frontend/src/app/admin/help/new/page.tsx:95` | `admin.help.article_details` | second-string-arg | Article Details | Article Details | Detajet e Artikullit |
| 35 | `frontend/src/app/admin/help/[id]/edit/page.tsx:121` | `admin.help.article_title` | second-string-arg | Title | Title | Titulli |
| 36 | `frontend/src/app/admin/help/new/page.tsx:102` | `admin.help.article_title` | second-string-arg | Title | Title | Titulli |
| 37 | `frontend/src/app/admin/help/page.tsx:111` | `admin.help.article_title` | second-string-arg | Title | Title | Titulli |
| 38 | `frontend/src/app/admin/help/[id]/edit/page.tsx:149` | `admin.help.category` | second-string-arg | Category | Category | Kategoria |
| 39 | `frontend/src/app/admin/help/new/page.tsx:132` | `admin.help.category` | second-string-arg | Category | Category | Kategoria |
| 40 | `frontend/src/app/admin/help/page.tsx:112` | `admin.help.category` | second-string-arg | Category | Category | Kategoria |
| 41 | `frontend/src/app/admin/help/[id]/edit/page.tsx:199` | `admin.help.content` | second-string-arg | Content | Content | Përmbajtja |
| 42 | `frontend/src/app/admin/help/new/page.tsx:185` | `admin.help.content` | second-string-arg | Content | Content | Përmbajtja |
| 43 | `frontend/src/app/admin/help/new/page.tsx:226` | `admin.help.create` | second-string-arg | Create Article | Create Article | Krijo Artikull |
| 44 | `frontend/src/app/admin/help/new/page.tsx:85` | `admin.help.create_article` | second-string-arg | New Help Article | New Help Article | Artikull i Ri i Ndihmës |
| 45 | `frontend/src/app/admin/help/page.tsx:84` | `admin.help.delete` | second-string-arg | Delete | Delete | Fshi |
| 46 | `frontend/src/app/admin/help/page.tsx:175` | `admin.help.delete` | second-string-arg | Delete | Delete | Fshi |
| 47 | `frontend/src/app/admin/help/page.tsx:82` | `admin.help.delete_article` | second-string-arg | Delete article | Delete article | Fshi artikullin |
| 48 | `frontend/src/app/admin/help/[id]/edit/page.tsx:104` | `admin.help.edit_article` | second-string-arg | Edit Help Article | Edit Help Article | Redakto Artikullin |
| 49 | `frontend/src/app/admin/help/[id]/edit/page.tsx:187` | `admin.help.excerpt` | second-string-arg | Excerpt | Excerpt | Përmbledhja |
| 50 | `frontend/src/app/admin/help/new/page.tsx:172` | `admin.help.excerpt` | second-string-arg | Excerpt | Excerpt | Përmbledhja |
| 51 | `frontend/src/app/admin/help/new/page.tsx:96` | `admin.help.fill_details` | second-string-arg | Fill in the details for the new help article | Fill in the details for the new help article | Plotëso detajet e artikullit të ri të ndihmës |
| 52 | `frontend/src/app/admin/help/[id]/edit/page.tsx:164` | `admin.help.icon` | second-string-arg | Icon (Lucide name) | Icon (Lucide name) | Ikona (Emri Lucide) |
| 53 | `frontend/src/app/admin/help/new/page.tsx:148` | `admin.help.icon` | second-string-arg | Icon (Lucide name) | Icon (Lucide name) | Ikona (Emri Lucide) |
| 54 | `frontend/src/app/admin/help/page.tsx:113` | `admin.help.order` | second-string-arg | Order | Order | Rradha |
| 55 | `frontend/src/app/admin/help/[id]/edit/page.tsx:174` | `admin.help.order_index` | second-string-arg | Order Index | Order Index | Indeksi i Rradhjes |
| 56 | `frontend/src/app/admin/help/new/page.tsx:159` | `admin.help.order_index` | second-string-arg | Order Index | Order Index | Indeksi i Rradhjes |
| 57 | `frontend/src/app/admin/help/page.tsx:90` | `admin.help.title` | second-string-arg | Help Articles | Help Articles | Artikujt e Ndihmës |
| 58 | `frontend/src/app/admin/help/[id]/edit/page.tsx:115` | `admin.help.update_details` | second-string-arg | Update the article details below | Update the article details below | Përditëso detajet e artikullit më poshtë |
| 59 | `frontend/src/app/admin/blog/page.tsx:116` | `admin.plans.actions` | second-string-arg | Actions | Actions | Veprimet |
| 60 | `frontend/src/app/admin/help/page.tsx:115` | `admin.plans.actions` | second-string-arg | Actions | Actions | Veprimet |
| 61 | `frontend/src/app/admin/blog/[id]/edit/page.tsx:111` | `admin.plans.back` | second-string-arg | Back | Back | Mbrapa |
| 62 | `frontend/src/app/admin/blog/new/page.tsx:83` | `admin.plans.back` | second-string-arg | Back | Back | Mbrapa |
| 63 | `frontend/src/app/admin/help/[id]/edit/page.tsx:102` | `admin.plans.back` | second-string-arg | Back | Back | Mbrapa |
| 64 | `frontend/src/app/admin/help/new/page.tsx:83` | `admin.plans.back` | second-string-arg | Back | Back | Mbrapa |
| 65 | `frontend/src/app/admin/blog/[id]/edit/page.tsx:239` | `admin.plans.cancel` | second-string-arg | Cancel | Cancel | Anulo |
| 66 | `frontend/src/app/admin/blog/new/page.tsx:217` | `admin.plans.cancel` | second-string-arg | Cancel | Cancel | Anulo |
| 67 | `frontend/src/app/admin/help/[id]/edit/page.tsx:231` | `admin.plans.cancel` | second-string-arg | Cancel | Cancel | Anulo |
| 68 | `frontend/src/app/admin/help/new/page.tsx:218` | `admin.plans.cancel` | second-string-arg | Cancel | Cancel | Anulo |
| 69 | `frontend/src/app/admin/plans/page.tsx:71` | `admin.plans.deactivate` | second-string-arg | Deactivate | Deactivate | Çaktivizo |
| 70 | `frontend/src/app/admin/blog/page.tsx:170` | `admin.plans.edit` | second-string-arg | Edit | Edit | Ndrysho |
| 71 | `frontend/src/app/admin/help/page.tsx:169` | `admin.plans.edit` | second-string-arg | Edit | Edit | Ndrysho |
| 72 | `frontend/src/app/admin/subscriptions/page.tsx:68` | `admin.subscriptions.status` | second-string-arg | Status | Status | Statusi |
| 73 | `frontend/src/app/admin/tenants/page.tsx:73` | `admin.tenants.activate` | second-string-arg | Activate | Activate | Aktivizo |
| 74 | `frontend/src/app/admin/blog/[id]/edit/page.tsx:247` | `admin.tenants.save_changes` | second-string-arg | Save Changes | Save Changes | Ruaj Ndryshimet |
| 75 | `frontend/src/app/admin/help/[id]/edit/page.tsx:239` | `admin.tenants.save_changes` | second-string-arg | Save Changes | Save Changes | Ruaj Ndryshimet |
| 76 | `frontend/src/app/admin/tenants/page.tsx:73` | `admin.tenants.suspend` | second-string-arg | Suspend | Suspend | Pezullo |
| 77 | `frontend/src/app/admin/users/page.tsx:85` | `admin.users.disable` | second-string-arg | Disable | Disable | Çaktivizo |
| 78 | `frontend/src/app/admin/users/page.tsx:85` | `admin.users.enable` | second-string-arg | Enable | Enable | Aktivizo |
| 79 | `frontend/src/app/dashboard/appointments/new/page.tsx:69` | `appointments.book_failed` | second-string-arg | Failed to book appointment | Failed to book appointment | Rezervimi i takimit deshtoi |
| 80 | `frontend/src/app/dashboard/appointments/new/page.tsx:66` | `appointments.book_success` | second-string-arg | Appointment booked successfully | Appointment booked successfully | Takimi u rezervua me sukses |
| 81 | `frontend/src/app/dashboard/appointments/new/page.tsx:40` | `appointments.failed_load_people` | second-string-arg | Failed to load patients or doctors | Failed to load patients or doctors | Nuk u ngarkuan pacientet ose doktoret |
| 82 | `frontend/src/components/dashboard/billing-page.tsx:578` | `billing_desk.filter_all` | second-string-arg | All | All | Të gjitha |
| 83 | `frontend/src/components/dashboard/billing-page.tsx:581` | `billing_desk.filter_draft` | second-string-arg | Draft | Draft | Filtri: Draft |
| 84 | `frontend/src/components/dashboard/billing-page.tsx:579` | `billing_desk.filter_paid` | second-string-arg | Paid | Paid | Paguar |
| 85 | `frontend/src/components/dashboard/billing-page.tsx:580` | `billing_desk.filter_voided` | second-string-arg | Voided | Voided | Anuluar |
| 86 | `frontend/src/components/dashboard/billing-page.tsx:263` | `billing_desk.void` | second-string-arg | Void | Void | Anulo |
| 87 | `frontend/src/components/dashboard/billing-page.tsx:262` | `billing_desk.void_confirm` | second-string-arg | Are you sure you want to void this invoice? A negative correction invoice will be generated and declared to the DPT. | Are you sure you want to void this invoice? A negative correction invoice will be generated and declared to the DPT. | Jeni i sigurt që doni ta anuloni këtë faturë? Do të gjenerohet një faturë korrigjuese negative dhe do të deklarohet n... |
| 88 | `frontend/src/components/dashboard/billing-page.tsx:261` | `billing_desk.void_invoice_title` | second-string-arg | Void invoice | Void invoice | Anulo faturen |
| 89 | `frontend/src/components/dashboard/billing-page.tsx:73` | `billing_desk.void_success` | second-string-arg | Invoice voided successfully | Invoice voided successfully | Fatura u anulua me sukses |
| 90 | `frontend/src/components/dashboard/command-palette.tsx:134` | `calendar.new_appointment` | second-string-arg | New Appointment | New Appointment | Takim i Ri |
| 91 | `frontend/src/components/dashboard/layout.tsx:272` | `calendar.new_appointment` | second-string-arg | New Appointment | New Appointment | Takim i Ri |
| 92 | `frontend/src/components/dashboard/soap-page.tsx:812` | `common.add` | second-string-arg | Add | Add | Shto |
| 93 | `frontend/src/components/dashboard/soap-page.tsx:910` | `common.add` | second-string-arg | Add | Add | Shto |
| 94 | `frontend/src/components/dashboard/layout.tsx:337` | `common.back` | second-string-arg | Back | Back | Mbrapa |
| 95 | `frontend/src/app/admin/blog/page.tsx:86` | `common.cancel` | second-string-arg | Cancel | Cancel | Anulo |
| 96 | `frontend/src/app/admin/help/page.tsx:85` | `common.cancel` | second-string-arg | Cancel | Cancel | Anulo |
| 97 | `frontend/src/app/admin/plans/page.tsx:72` | `common.cancel` | second-string-arg | Cancel | Cancel | Anulo |
| 98 | `frontend/src/app/admin/subscriptions/page.tsx:71` | `common.cancel` | second-string-arg | Cancel | Cancel | Anulo |
| 99 | `frontend/src/app/admin/tenants/page.tsx:74` | `common.cancel` | second-string-arg | Cancel | Cancel | Anulo |
| 100 | `frontend/src/app/admin/users/page.tsx:86` | `common.cancel` | second-string-arg | Cancel | Cancel | Anulo |
| 101 | `frontend/src/app/dashboard/inventory/page.tsx:825` | `common.cancel` | second-string-arg | Cancel | Cancel | Anulo |
| 102 | `frontend/src/app/dashboard/inventory/page.tsx:878` | `common.cancel` | second-string-arg | Cancel | Cancel | Anulo |
| 103 | `frontend/src/app/dashboard/inventory/page.tsx:1023` | `common.cancel` | second-string-arg | Cancel | Cancel | Anulo |
| 104 | `frontend/src/app/dashboard/inventory/page.tsx:1040` | `common.cancel` | second-string-arg | Cancel | Cancel | Anulo |
| 105 | `frontend/src/app/dashboard/inventory/page.tsx:1052` | `common.cancel` | second-string-arg | Cancel | Cancel | Anulo |
| 106 | `frontend/src/components/dashboard/billing-page.tsx:264` | `common.cancel` | second-string-arg | Cancel | Cancel | Anulo |
| 107 | `frontend/src/app/dashboard/inventory/page.tsx:980` | `common.close` | second-string-arg | Close | Close | Mbyll |
| 108 | `frontend/src/components/dashboard/notification-panel.tsx:159` | `common.close` | second-string-arg | Close | Close | Mbyll |
| 109 | `frontend/src/app/admin/subscriptions/page.tsx:70` | `common.confirm` | second-string-arg | Confirm | Confirm | Konfirmo |
| 110 | `frontend/src/app/dashboard/users/new/page.tsx:120` | `common.create` | second-string-arg | Create | Create | Krijo |
| 111 | `frontend/src/app/dashboard/availability/error.tsx:60` | `common.dashboard` | second-string-arg | Dashboard | Dashboard | Paneli Kryesor |
| 112 | `frontend/src/app/dashboard/inventory/error.tsx:60` | `common.dashboard` | second-string-arg | Dashboard | Dashboard | Paneli Kryesor |
| 113 | `frontend/src/app/dashboard/inventory/not-found.tsx:28` | `common.dashboard` | second-string-arg | Dashboard | Dashboard | Paneli Kryesor |
| 114 | `frontend/src/app/dashboard/availability/page.tsx:329` | `common.day` | or-literal | Day | Day | Dita |
| 115 | `frontend/src/app/dashboard/inventory/page.tsx:1039` | `common.delete` | second-string-arg | Delete | Delete | Fshi |
| 116 | `frontend/src/app/dashboard/inventory/page.tsx:1051` | `common.delete` | second-string-arg | Delete | Delete | Fshi |
| 117 | `frontend/src/components/dashboard/patient-detail-page.tsx:200` | `common.edit` | second-string-arg | Edit | Edit | Ndrysho |
| 118 | `frontend/src/app/dashboard/appointments/new/loading.tsx:10` | `common.loading` | second-string-arg | Loading... | Loading... | Duke ngarkuar... |
| 119 | `frontend/src/app/dashboard/imaging/loading.tsx:10` | `common.loading` | second-string-arg | Loading... | Loading... | Duke ngarkuar... |
| 120 | `frontend/src/app/dashboard/labs/new/loading.tsx:10` | `common.loading` | second-string-arg | Loading... | Loading... | Duke ngarkuar... |
| 121 | `frontend/src/app/dashboard/patients/[id]/loading.tsx:10` | `common.loading` | second-string-arg | Loading... | Loading... | Duke ngarkuar... |
| 122 | `frontend/src/app/dashboard/prescriptions/new/loading.tsx:10` | `common.loading` | second-string-arg | Loading... | Loading... | Duke ngarkuar... |
| 123 | `frontend/src/app/dashboard/sms/loading.tsx:10` | `common.loading` | second-string-arg | Loading... | Loading... | Duke ngarkuar... |
| 124 | `frontend/src/app/dashboard/subscription/loading.tsx:10` | `common.loading` | second-string-arg | Loading... | Loading... | Duke ngarkuar... |
| 125 | `frontend/src/app/dashboard/telemedicine/loading.tsx:10` | `common.loading` | second-string-arg | Loading... | Loading... | Duke ngarkuar... |
| 126 | `frontend/src/components/dashboard/layout.tsx:295` | `common.logout` | second-string-arg | Logout | Logout | Dil |
| 127 | `frontend/src/components/dashboard/layout.tsx:296` | `common.logout` | second-string-arg | Logout | Logout | Dil |
| 128 | `frontend/src/components/dashboard/notification-panel.tsx:153` | `common.mark_all_read` | second-string-arg | Mark all read | Mark all read | Shëno të gjitha si të lexuara |
| 129 | `frontend/src/components/dashboard/command-palette.tsx:106` | `common.navigation` | second-string-arg | Navigation | Navigation | Navigimi |
| 130 | `frontend/src/app/dashboard/inventory/page.tsx:589` | `common.next` | second-string-arg | Next | Next | Tjetër |
| 131 | `frontend/src/app/dashboard/inventory/page.tsx:745` | `common.next` | second-string-arg | Next | Next | Tjetër |
| 132 | `frontend/src/components/dashboard/notification-panel.tsx:172` | `common.no_notifications` | second-string-arg | No notifications | No notifications | Nuk ka njoftime |
| 133 | `frontend/src/components/dashboard/command-palette.tsx:103` | `common.no_results` | second-string-arg | No results found. | No results found. | Nuk u gjet asnjë rezultat. |
| 134 | `frontend/src/components/dashboard/notification-panel.tsx:128` | `common.notifications` | second-string-arg | Notifications | Notifications | Njoftimet |
| 135 | `frontend/src/components/dashboard/notification-panel.tsx:143` | `common.notifications` | second-string-arg | Notifications | Notifications | Njoftimet |
| 136 | `frontend/src/app/dashboard/inventory/page.tsx:582` | `common.prev` | second-string-arg | Prev | Prev | Prapa |
| 137 | `frontend/src/app/dashboard/inventory/page.tsx:738` | `common.prev` | second-string-arg | Prev | Prev | Prapa |
| 138 | `frontend/src/components/dashboard/layout.tsx:254` | `common.quick_access` | second-string-arg | Quick Access | Quick Access | Akses i Shpejtë |
| 139 | `frontend/src/components/dashboard/command-palette.tsx:121` | `common.quick_actions` | second-string-arg | Quick Actions | Quick Actions | Veprime të Shpejta |
| 140 | `frontend/src/components/dashboard/page.tsx:518` | `common.refresh` | second-string-arg | Refresh | Refresh | Rifresko |
| 141 | `frontend/src/components/dashboard/page.tsx:518` | `common.refreshing` | second-string-arg | Refreshing... | Refreshing... | Duke rifreskuar... |
| 142 | `frontend/src/components/dashboard/page.tsx:533` | `common.retry` | second-string-arg | Retry | Retry | Provo përsëri |
| 143 | `frontend/src/app/dashboard/inventory/page.tsx:828` | `common.save` | second-string-arg | Save | Save | Ruaj |
| 144 | `frontend/src/components/dashboard/patient-detail-page.tsx:555` | `common.save` | second-string-arg | Save | Save | Ruaj |
| 145 | `frontend/src/components/dashboard/patient-detail-page.tsx:627` | `common.save` | second-string-arg | Save | Save | Ruaj |
| 146 | `frontend/src/components/dashboard/soap-page.tsx:557` | `common.save` | second-string-arg | Save | Save | Ruaj |
| 147 | `frontend/src/components/dashboard/soap-page.tsx:659` | `common.save` | second-string-arg | Save | Save | Ruaj |
| 148 | `frontend/src/components/dashboard/soap-page.tsx:796` | `common.save` | second-string-arg | Save | Save | Ruaj |
| 149 | `frontend/src/components/dashboard/soap-page.tsx:919` | `common.save` | second-string-arg | Save | Save | Ruaj |
| 150 | `frontend/src/app/dashboard/patients/new/page.tsx:152` | `common.saved` | second-string-arg | Saved | Saved | U ruajt |
| 151 | `frontend/src/components/dashboard/command-palette.tsx:80` | `common.search` | second-string-arg | Search... | Search... | Kërko... |
| 152 | `frontend/src/components/dashboard/command-palette.tsx:97` | `common.search_placeholder` | second-string-arg | Type a command or search... | Type a command or search... | Shkruaj një komandë ose kërko... |
| 153 | `frontend/src/app/dashboard/users/new/page.tsx:41` | `common.success` | second-string-arg | Success | Success | Sukses |
| 154 | `frontend/src/components/dashboard/layout.tsx:367` | `common.toggle_language` | second-string-arg | Toggle language | Toggle language | Ndrysho Gjuhën |
| 155 | `frontend/src/app/dashboard/availability/error.tsx:53` | `common.try_again` | second-string-arg | Try again | Try again | Provo përsëri |
| 156 | `frontend/src/app/dashboard/billing/error.tsx:48` | `common.try_again` | second-string-arg | Try again | Try again | Provo përsëri |
| 157 | `frontend/src/app/dashboard/calendar/error.tsx:48` | `common.try_again` | second-string-arg | Try again | Try again | Provo përsëri |
| 158 | `frontend/src/app/dashboard/inventory/error.tsx:53` | `common.try_again` | second-string-arg | Try again | Try again | Provo përsëri |
| 159 | `frontend/src/app/dashboard/labs/error.tsx:48` | `common.try_again` | second-string-arg | Try again | Try again | Provo përsëri |
| 160 | `frontend/src/app/dashboard/patients/[id]/error.tsx:45` | `common.try_again` | second-string-arg | Try again | Try again | Provo përsëri |
| 161 | `frontend/src/app/dashboard/patients/error.tsx:53` | `common.try_again` | second-string-arg | Try again | Try again | Provo përsëri |
| 162 | `frontend/src/app/global-error.tsx:52` | `common.try_again` | second-string-arg | Try again | Try again | Provo përsëri |
| 163 | `frontend/src/app/dashboard/availability/page.tsx:552` | `common.type` | or-literal | Type | Type | Tipi |
| 164 | `frontend/src/components/dashboard/page.tsx:818` | `dashboard.accountant_invoices_subtitle` | second-string-arg | Latest financial statements generated | Latest financial statements generated | Pasqyrat financiare më të fundit të gjeneruara |
| 165 | `frontend/src/components/dashboard/page.tsx:702` | `dashboard.action` | second-string-arg | Action | Action | Veprim |
| 166 | `frontend/src/components/dashboard/page.tsx:772` | `dashboard.action` | second-string-arg | Action | Action | Veprim |
| 167 | `frontend/src/components/dashboard/page.tsx:350` | `dashboard.active_queue` | second-string-arg | Queue Length | Queue Length | Gjatësia e Radhës |
| 168 | `frontend/src/components/dashboard/page.tsx:830` | `dashboard.amount` | second-string-arg | Amount | Amount | Shuma |
| 169 | `frontend/src/components/dashboard/page.tsx:263` | `dashboard.appointments_today` | second-string-arg | Appointments Today | Appointments Today | Takimet Sot |
| 170 | `frontend/src/components/dashboard/page.tsx:332` | `dashboard.appointments_today` | second-string-arg | Appointments Today | Appointments Today | Takimet Sot |
| 171 | `frontend/src/components/dashboard/page.tsx:362` | `dashboard.appointments_today` | second-string-arg | Appointments Today | Appointments Today | Takimet Sot |
| 172 | `frontend/src/components/dashboard/page.tsx:1073` | `dashboard.appointments_trend` | second-string-arg | Appointments Trend | Appointments Trend | Tendenca e takimeve |
| 173 | `frontend/src/components/dashboard/page.tsx:374` | `dashboard.awaiting_care` | second-string-arg | Awaiting doctor | Awaiting doctor | Në pritje të mjekut |
| 174 | `frontend/src/components/dashboard/page.tsx:434` | `dashboard.cashflow_today` | second-string-arg | Total receipts today | Total receipts today | Arkëtime gjithsej sot |
| 175 | `frontend/src/components/dashboard/page.tsx:371` | `dashboard.checkins_today` | second-string-arg | Checked-in Today | Checked-in Today | Check-in Sot |
| 176 | `frontend/src/components/dashboard/page.tsx:479` | `dashboard.completed_labs` | second-string-arg | My Lab Results | My Lab Results | Rezultatet e Mia Laboratorike |
| 177 | `frontend/src/components/dashboard/page.tsx:410` | `dashboard.completed_today` | second-string-arg | Completed Today | Completed Today | Përfunduar Sot |
| 178 | `frontend/src/components/dashboard/page.tsx:768` | `dashboard.date` | second-string-arg | Ordered Date | Ordered Date | Data e Porosisë |
| 179 | `frontend/src/components/dashboard/page.tsx:700` | `dashboard.doctor` | second-string-arg | Assigned Doctor | Assigned Doctor | Mjeku i Caktuar |
| 180 | `frontend/src/components/dashboard/page.tsx:383` | `dashboard.future_bookings` | second-string-arg | Future appointments booked | Future appointments booked | Takime të ardhshme të rezervuara |
| 181 | `frontend/src/components/dashboard/page.tsx:755` | `dashboard.lab_orders_queue` | second-string-arg | Pending Lab Orders | Pending Lab Orders | Porosi Laboratori në Pritje |
| 182 | `frontend/src/components/dashboard/page.tsx:758` | `dashboard.lab_queue_subtitle` | second-string-arg | Samples waiting to be processed | Samples waiting to be processed | Mostrat që presin për t'u përpunuar |
| 183 | `frontend/src/components/dashboard/page.tsx:1074` | `dashboard.last_30_days` | second-string-arg | Last 30 days | Last 30 days | 30 ditët e fundit |
| 184 | `frontend/src/components/dashboard/page.tsx:1082` | `dashboard.last_30_days` | second-string-arg | Last 30 days | Last 30 days | 30 ditët e fundit |
| 185 | `frontend/src/components/dashboard/page.tsx:1091` | `dashboard.last_30_days` | second-string-arg | Last 30 days | Last 30 days | 30 ditët e fundit |
| 186 | `frontend/src/components/dashboard/page.tsx:473` | `dashboard.medication_plans` | second-string-arg | Current medications | Current medications | Medikamente aktuale |
| 187 | `frontend/src/components/dashboard/page.tsx:440` | `dashboard.monthly_revenue` | second-string-arg | Monthly Revenue | Monthly Revenue | Të Ardhura Mujore |
| 188 | `frontend/src/components/dashboard/page.tsx:470` | `dashboard.my_active_prescriptions` | second-string-arg | Active Prescriptions | Active Prescriptions | Receta Aktive |
| 189 | `frontend/src/components/dashboard/page.tsx:293` | `dashboard.my_appointments_today` | second-string-arg | My Appointments Today | My Appointments Today | Takimet e Mia Sot |
| 190 | `frontend/src/components/dashboard/page.tsx:928` | `dashboard.my_lab_results` | second-string-arg | My Lab Results | My Lab Results | Rezultatet e Mia Laboratorike |
| 191 | `frontend/src/components/dashboard/page.tsx:302` | `dashboard.my_patients` | second-string-arg | My Patients | My Patients | Pacientët e Mi |
| 192 | `frontend/src/components/dashboard/page.tsx:898` | `dashboard.my_prescriptions` | second-string-arg | My Prescriptions | My Prescriptions | Recetat e Mia |
| 193 | `frontend/src/components/dashboard/page.tsx:482` | `dashboard.my_tests` | second-string-arg | Completed laboratory reports | Completed laboratory reports | Raporte laboratorike të përfunduara |
| 194 | `frontend/src/components/dashboard/page.tsx:871` | `dashboard.my_upcoming_appointments` | second-string-arg | My Upcoming Appointments | My Upcoming Appointments | Takimet e Mia të Ardhshme |
| 195 | `frontend/src/components/dashboard/page.tsx:425` | `dashboard.needs_collection` | second-string-arg | Invoiced amount pending | Invoiced amount pending | Shumë faturuar në pritje |
| 196 | `frontend/src/components/dashboard/page.tsx:1090` | `dashboard.new_patients_trend` | second-string-arg | New Patients | New Patients | Pacientë të rinj |
| 197 | `frontend/src/components/dashboard/page.tsx:858` | `dashboard.no_invoices` | second-string-arg | No invoices created | No invoices created | Nuk ka fatura të krijuara |
| 198 | `frontend/src/components/dashboard/page.tsx:801` | `dashboard.no_labs` | second-string-arg | No lab orders | No lab orders | Nuk ka porosi laboratori |
| 199 | `frontend/src/components/dashboard/page.tsx:802` | `dashboard.no_labs_desc` | second-string-arg | There are no pending lab tests. | There are no pending lab tests. | Nuk ka teste laboratorike në pritje. |
| 200 | `frontend/src/components/dashboard/page.tsx:947` | `dashboard.no_labs_results` | second-string-arg | No lab test history available | No lab test history available | Nuk ka histori testesh laboratorike |
| 201 | `frontend/src/components/dashboard/page.tsx:920` | `dashboard.no_prescriptions` | second-string-arg | No active prescription records | No active prescription records | Nuk ka regjistra recetash aktive |
| 202 | `frontend/src/components/dashboard/TrendChart.tsx:47` | `dashboard.no_trend_data` | second-string-arg | No trend data available | No trend data available | Nuk ka të dhëna për tendencë |
| 203 | `frontend/src/components/dashboard/page.tsx:890` | `dashboard.no_upcoming_appts` | second-string-arg | No upcoming appointments scheduled | No upcoming appointments scheduled | Nuk ka takime të planifikuara |
| 204 | `frontend/src/components/dashboard/page.tsx:314` | `dashboard.notes_needed` | second-string-arg | Needs documentation | Needs documentation | Kërkon dokumentim |
| 205 | `frontend/src/components/dashboard/page.tsx:688` | `dashboard.nurse_queue_subtitle` | second-string-arg | Checked-in patients waiting for care | Checked-in patients waiting for care | Pacientët e regjistruar që presin për kujdes |
| 206 | `frontend/src/components/dashboard/page.tsx:272` | `dashboard.open_invoices` | second-string-arg | Open Invoices | Open Invoices | Fatura të Hapura |
| 207 | `frontend/src/components/dashboard/page.tsx:395` | `dashboard.ordered_and_collected` | second-string-arg | Ordered or Sample collected | Ordered or Sample collected | Porositur ose mostra e marrë |
| 208 | `frontend/src/components/dashboard/page.tsx:770` | `dashboard.ordered_by` | second-string-arg | Doctor | Doctor | Mjeku |
| 209 | `frontend/src/components/dashboard/page.tsx:422` | `dashboard.outstanding_balance` | second-string-arg | Outstanding Balance | Outstanding Balance | Balancë e Papaguar |
| 210 | `frontend/src/components/dashboard/page.tsx:449` | `dashboard.overdue_invoices` | second-string-arg | Overdue Invoices | Overdue Invoices | Fatura të Vonuara |
| 211 | `frontend/src/components/dashboard/page.tsx:431` | `dashboard.paid_today` | second-string-arg | Payments Received Today | Payments Received Today | Pagesa të Marra Sot |
| 212 | `frontend/src/components/dashboard/page.tsx:452` | `dashboard.past_due_date` | second-string-arg | Invoices past due date | Invoices past due date | Fatura pas afatit |
| 213 | `frontend/src/components/dashboard/page.tsx:623` | `dashboard.patient` | second-string-arg | Patient | Patient | Pacienti |
| 214 | `frontend/src/components/dashboard/page.tsx:699` | `dashboard.patient` | second-string-arg | Patient | Patient | Pacienti |
| 215 | `frontend/src/components/dashboard/page.tsx:769` | `dashboard.patient` | second-string-arg | Patient | Patient | Pacienti |
| 216 | `frontend/src/components/dashboard/page.tsx:829` | `dashboard.patient` | second-string-arg | Patient | Patient | Pacienti |
| 217 | `frontend/src/components/dashboard/page.tsx:1047` | `dashboard.patient_help_desc` | second-string-arg | Use this portal to review your appointments, prescriptions, and lab tests. For emergencies, please call emergency ser... | Use this portal to review your appointments, prescriptions, and lab tests. For emergencies, please call emergency ser... | Përdorni këtë portal për të shqyrtuar takimet, recetat dhe testet e laboratorit. Për emergjenca, ju lutemi telefononi... |
| 218 | `frontend/src/components/dashboard/page.tsx:1045` | `dashboard.patient_help_title` | second-string-arg | Your Health Record | Your Health Record | Regjistri Juaj Shëndetësor |
| 219 | `frontend/src/components/dashboard/page.tsx:685` | `dashboard.patient_queue` | second-string-arg | Triage & Patient Queue | Triage & Patient Queue | Triage & Radha e Pacientëve |
| 220 | `frontend/src/components/dashboard/page.tsx:254` | `dashboard.patients_active` | second-string-arg | Active Patients | Active Patients | Pacientë Aktivë |
| 221 | `frontend/src/components/dashboard/page.tsx:305` | `dashboard.patients_treated` | second-string-arg | Unique patients treated | Unique patients treated | Pacientë unikë të trajtuar |
| 222 | `frontend/src/components/dashboard/page.tsx:353` | `dashboard.patients_waiting` | second-string-arg | Waiting for triage/consult | Waiting for triage/consult | Në pritje për triage/konsultë |
| 223 | `frontend/src/components/dashboard/page.tsx:392` | `dashboard.pending_lab_orders` | second-string-arg | Pending Lab Orders | Pending Lab Orders | Porosi Laboratori në Pritje |
| 224 | `frontend/src/components/dashboard/page.tsx:311` | `dashboard.pending_soap` | second-string-arg | Pending SOAP Notes | Pending SOAP Notes | Shënime SOAP në Pritje |
| 225 | `frontend/src/components/dashboard/page.tsx:320` | `dashboard.prescriptions_created` | second-string-arg | Prescriptions Created | Prescriptions Created | Receta të Krijuara |
| 226 | `frontend/src/components/dashboard/page.tsx:996` | `dashboard.priority_empty` | second-string-arg | No urgent items | No urgent items | Nuk ka artikuj urgjentë |
| 227 | `frontend/src/components/dashboard/page.tsx:997` | `dashboard.priority_empty_desc` | second-string-arg | Your current queue is clear. | Your current queue is clear. | Radha juaj aktuale është e zbrazët. |
| 228 | `frontend/src/components/dashboard/page.tsx:961` | `dashboard.priority_queue` | second-string-arg | Priority Queue | Priority Queue | Radha e Përparësisë |
| 229 | `frontend/src/components/dashboard/page.tsx:962` | `dashboard.priority_queue_desc` | second-string-arg | Important items that need attention. | Important items that need attention. | Artikuj të rëndësishëm që kërkojnë vëmendje. |
| 230 | `frontend/src/components/dashboard/page.tsx:401` | `dashboard.processing_labs` | second-string-arg | Processing Labs | Processing Labs | Laboratorë në Proces |
| 231 | `frontend/src/components/dashboard/page.tsx:741` | `dashboard.queue_empty` | second-string-arg | Queue is empty | Queue is empty | Radha është e zbrazët |
| 232 | `frontend/src/components/dashboard/page.tsx:742` | `dashboard.queue_empty_desc` | second-string-arg | All checked-in patients have been seen. | All checked-in patients have been seen. | Të gjithë pacientët e regjistruar janë vizituar. |
| 233 | `frontend/src/components/dashboard/page.tsx:543` | `dashboard.quick_actions` | second-string-arg | Quick Actions | Quick Actions | Veprime të Shpejta |
| 234 | `frontend/src/components/dashboard/page.tsx:544` | `dashboard.quick_actions_desc` | second-string-arg | High-frequency tasks for your current role. | High-frequency tasks for your current role. | Detyra me frekuencë të lartë për rolin tuaj aktual. |
| 235 | `frontend/src/components/dashboard/page.tsx:218` | `dashboard.quick_appointments` | second-string-arg | View Schedule | View Schedule | Shiko Orarin |
| 236 | `frontend/src/components/dashboard/page.tsx:224` | `dashboard.quick_billing` | second-string-arg | Billing & Payments | Billing & Payments | Faturimi & Pagesat |
| 237 | `frontend/src/components/dashboard/page.tsx:238` | `dashboard.quick_book_appointment` | second-string-arg | Book Appointment | Book Appointment | Rezervo Takim |
| 238 | `frontend/src/components/dashboard/page.tsx:217` | `dashboard.quick_checkin_patient` | second-string-arg | Check-in Patient | Check-in Patient | Check-in Pacienti |
| 239 | `frontend/src/components/dashboard/page.tsx:233` | `dashboard.quick_create_invoice` | second-string-arg | Create Invoice | Create Invoice | Krijo Faturë |
| 240 | `frontend/src/components/dashboard/page.tsx:234` | `dashboard.quick_generate_report` | second-string-arg | Generate Report | Generate Report | Gjenero Raport |
| 241 | `frontend/src/components/dashboard/page.tsx:240` | `dashboard.quick_my_labs` | second-string-arg | My Lab Results | My Lab Results | Rezultatet e Mia Laboratorike |
| 242 | `frontend/src/components/dashboard/page.tsx:239` | `dashboard.quick_my_prescriptions` | second-string-arg | My Prescriptions | My Prescriptions | Recetat e Mia |
| 243 | `frontend/src/components/dashboard/page.tsx:203` | `dashboard.quick_new_appointment` | second-string-arg | New Appointment | New Appointment | Takim i Ri |
| 244 | `frontend/src/components/dashboard/page.tsx:222` | `dashboard.quick_new_appointment` | second-string-arg | New Appointment | New Appointment | Takim i Ri |
| 245 | `frontend/src/components/dashboard/page.tsx:205` | `dashboard.quick_new_invoice` | second-string-arg | New Invoice | New Invoice | Faturë e Re |
| 246 | `frontend/src/components/dashboard/page.tsx:202` | `dashboard.quick_new_patient` | second-string-arg | New Patient | New Patient | Pacient i Ri |
| 247 | `frontend/src/components/dashboard/page.tsx:209` | `dashboard.quick_new_patient` | second-string-arg | New Patient | New Patient | Pacient i Ri |
| 248 | `frontend/src/components/dashboard/page.tsx:210` | `dashboard.quick_new_soap` | second-string-arg | New SOAP Note | New SOAP Note | Shënim i Ri SOAP |
| 249 | `frontend/src/components/dashboard/page.tsx:228` | `dashboard.quick_pending_labs` | second-string-arg | Pending Labs | Pending Labs | Laboratorë në Pritje |
| 250 | `frontend/src/components/dashboard/page.tsx:204` | `dashboard.quick_prescribe` | second-string-arg | Prescribe | Prescribe | Recetë |
| 251 | `frontend/src/components/dashboard/page.tsx:216` | `dashboard.quick_record_vitals` | second-string-arg | Record Vitals | Record Vitals | Regjistro Shenjat Vitale |
| 252 | `frontend/src/components/dashboard/page.tsx:223` | `dashboard.quick_register_patient` | second-string-arg | Register Patient | Register Patient | Regjistro Pacient |
| 253 | `frontend/src/components/dashboard/page.tsx:212` | `dashboard.quick_telemedicine` | second-string-arg | Telemedicine | Telemedicine | Telemjekësia |
| 254 | `frontend/src/components/dashboard/page.tsx:229` | `dashboard.quick_update_results` | second-string-arg | Update Lab Results | Update Lab Results | Përditëso Rezultatet Laboratorike |
| 255 | `frontend/src/components/dashboard/page.tsx:624` | `dashboard.reason` | second-string-arg | Reason | Reason | Arsyeja |
| 256 | `frontend/src/components/dashboard/page.tsx:1005` | `dashboard.recent_activity` | second-string-arg | Recent Activity | Recent Activity | Aktiviteti i Fundit |
| 257 | `frontend/src/components/dashboard/page.tsx:815` | `dashboard.recent_invoices` | second-string-arg | Recent Invoices | Recent Invoices | Faturat e Fundit |
| 258 | `frontend/src/components/dashboard/page.tsx:413` | `dashboard.results_released` | second-string-arg | Released to clinic/patient | Released to clinic/patient | Lëshuar për klinikën/pacientin |
| 259 | `frontend/src/components/dashboard/page.tsx:443` | `dashboard.revenue_this_month` | second-string-arg | Month-to-date total | Month-to-date total | Totali i muajit deri tani |
| 260 | `frontend/src/components/dashboard/page.tsx:1081` | `dashboard.revenue_trend` | second-string-arg | Revenue Trend | Revenue Trend | Tendenca e të ardhurave |
| 261 | `frontend/src/components/dashboard/page.tsx:404` | `dashboard.running_tests` | second-string-arg | Currently analyzing | Currently analyzing | Aktualisht në analizë |
| 262 | `frontend/src/components/dashboard/page.tsx:464` | `dashboard.scheduled_visits` | second-string-arg | My upcoming clinic visits | My upcoming clinic visits | Vizitat e mia të ardhshme në klinikë |
| 263 | `frontend/src/components/dashboard/page.tsx:625` | `dashboard.status_lbl` | second-string-arg | Status | Status | Statusi |
| 264 | `frontend/src/components/dashboard/page.tsx:701` | `dashboard.status_lbl` | second-string-arg | Status | Status | Statusi |
| 265 | `frontend/src/components/dashboard/page.tsx:771` | `dashboard.status_lbl` | second-string-arg | Status | Status | Statusi |
| 266 | `frontend/src/components/dashboard/page.tsx:831` | `dashboard.status_lbl` | second-string-arg | Status | Status | Statusi |
| 267 | `frontend/src/components/dashboard/page.tsx:506` | `dashboard.team_member` | second-string-arg | Team member | Team member | Anëtar i ekipit |
| 268 | `frontend/src/components/dashboard/page.tsx:622` | `dashboard.time` | second-string-arg | Time | Time | Koha |
| 269 | `frontend/src/components/dashboard/page.tsx:698` | `dashboard.time` | second-string-arg | Time | Time | Koha |
| 270 | `frontend/src/components/dashboard/page.tsx:323` | `dashboard.total_prescribed` | second-string-arg | Total prescriptions issued | Total prescriptions issued | Receta të lëshuara gjithsej |
| 271 | `frontend/src/components/dashboard/page.tsx:730` | `dashboard.triage` | second-string-arg | Record Vitals | Record Vitals | Regjistro Shenjat Vitale |
| 272 | `frontend/src/components/dashboard/page.tsx:461` | `dashboard.upcoming_appointments` | second-string-arg | Upcoming Appointments | Upcoming Appointments | Takime të Ardhshme |
| 273 | `frontend/src/components/dashboard/page.tsx:380` | `dashboard.upcoming_schedule` | second-string-arg | Upcoming Schedule | Upcoming Schedule | Orari i Ardhshëm |
| 274 | `frontend/src/components/dashboard/page.tsx:791` | `dashboard.update_results` | second-string-arg | Upload Results | Upload Results | Ngarko Rezultatet |
| 275 | `frontend/src/components/dashboard/page.tsx:1010` | `dashboard.view_all` | second-string-arg | View All | View All | Shiko të Gjitha |
| 276 | `frontend/src/components/dashboard/page.tsx:914` | `dashboard.view_prescription` | second-string-arg | View Prescription | View Prescription | Shiko Recetën |
| 277 | `frontend/src/components/dashboard/page.tsx:344` | `dashboard.vitals_needed` | second-string-arg | Checked-in without vitals | Checked-in without vitals | Check-in pa shenja vitale |
| 278 | `frontend/src/components/dashboard/page.tsx:341` | `dashboard.vitals_pending` | second-string-arg | Vitals Pending | Vitals Pending | Shenja Vitale në Pritje |
| 279 | `frontend/src/components/dashboard/page.tsx:506` | `dashboard.welcome` | second-string-arg | Welcome | Welcome | Mirësevini |
| 280 | `frontend/src/app/global-error.tsx:22` | `errors.critical_error` | second-string-arg | A critical error occurred | A critical error occurred | Ndodhi një gabim kritik |
| 281 | `frontend/src/app/dashboard/availability/error.tsx:44` | `errors.error_id` | second-string-arg | Error ID | Error ID | ID e Gabimit |
| 282 | `frontend/src/app/dashboard/inventory/error.tsx:44` | `errors.error_id` | second-string-arg | Error ID | Error ID | ID e Gabimit |
| 283 | `frontend/src/app/dashboard/patients/[id]/error.tsx:36` | `errors.error_id` | second-string-arg | Error ID | Error ID | ID e Gabimit |
| 284 | `frontend/src/app/dashboard/patients/error.tsx:44` | `errors.error_id` | second-string-arg | Error ID | Error ID | ID e Gabimit |
| 285 | `frontend/src/app/global-error.tsx:44` | `errors.error_id` | second-string-arg | Error ID | Error ID | ID e Gabimit |
| 286 | `frontend/src/app/dashboard/availability/error.tsx:24` | `errors.failed_load` | second-string-arg | Failed to load this page. | Failed to load this page. | Dështoi ngarkimi i kësaj faqe. |
| 287 | `frontend/src/app/dashboard/billing/error.tsx:24` | `errors.failed_load` | second-string-arg | Failed to load this page. | Failed to load this page. | Dështoi ngarkimi i kësaj faqe. |
| 288 | `frontend/src/app/dashboard/calendar/error.tsx:24` | `errors.failed_load` | second-string-arg | Failed to load this page. | Failed to load this page. | Dështoi ngarkimi i kësaj faqe. |
| 289 | `frontend/src/app/dashboard/inventory/error.tsx:24` | `errors.failed_load` | second-string-arg | Failed to load this page. | Failed to load this page. | Dështoi ngarkimi i kësaj faqe. |
| 290 | `frontend/src/app/dashboard/labs/error.tsx:24` | `errors.failed_load` | second-string-arg | Failed to load this page. | Failed to load this page. | Dështoi ngarkimi i kësaj faqe. |
| 291 | `frontend/src/app/dashboard/patients/error.tsx:24` | `errors.failed_load` | second-string-arg | Failed to load this page. | Failed to load this page. | Dështoi ngarkimi i kësaj faqe. |
| 292 | `frontend/src/app/global-error.tsx:40` | `errors.logged_investigate` | second-string-arg | A critical error occurred. We have logged this issue and our team will investigate. | A critical error occurred. We have logged this issue and our team will investigate. | Ndodhi një gabim kritik. Ne e kemi regjistruar këtë çështje dhe ekipi ynë do të hetojë. |
| 293 | `frontend/src/app/dashboard/inventory/not-found.tsx:18` | `errors.not_found` | second-string-arg | Not Found | Not Found | Nuk u gjet |
| 294 | `frontend/src/app/dashboard/availability/error.tsx:37` | `errors.page_error` | second-string-arg | Page Error | Page Error | Gabim në Faqe |
| 295 | `frontend/src/app/dashboard/billing/error.tsx:37` | `errors.page_error` | second-string-arg | Page Error | Page Error | Gabim në Faqe |
| 296 | `frontend/src/app/dashboard/calendar/error.tsx:37` | `errors.page_error` | second-string-arg | Page Error | Page Error | Gabim në Faqe |
| 297 | `frontend/src/app/dashboard/inventory/error.tsx:37` | `errors.page_error` | second-string-arg | Page Error | Page Error | Gabim në Faqe |
| 298 | `frontend/src/app/dashboard/labs/error.tsx:37` | `errors.page_error` | second-string-arg | Page Error | Page Error | Gabim në Faqe |
| 299 | `frontend/src/app/dashboard/patients/[id]/error.tsx:29` | `errors.page_error` | second-string-arg | Page Error | Page Error | Gabim në Faqe |
| 300 | `frontend/src/app/dashboard/patients/error.tsx:37` | `errors.page_error` | second-string-arg | Page Error | Page Error | Gabim në Faqe |
| 301 | `frontend/src/app/global-error.tsx:37` | `errors.something_wrong` | second-string-arg | Something went wrong | Something went wrong | Diçka shkoi keq |
| 302 | `frontend/src/app/dashboard/availability/error.tsx:40` | `errors.something_wrong_loading` | second-string-arg | Something went wrong while loading this page. Please try again or return to the dashboard. | Something went wrong while loading this page. Please try again or return to the dashboard. | Diçka shkoi keq gjatë ngarkimit të kësaj faqe. Ju lutemi provoni përsëri ose kthehuni te paneli kryesor. |
| 303 | `frontend/src/app/dashboard/inventory/error.tsx:40` | `errors.something_wrong_loading` | second-string-arg | Something went wrong while loading this page. Please try again or return to the dashboard. | Something went wrong while loading this page. Please try again or return to the dashboard. | Diçka shkoi keq gjatë ngarkimit të kësaj faqe. Ju lutemi provoni përsëri ose kthehuni te paneli kryesor. |
| 304 | `frontend/src/app/global-error.tsx:23` | `errors.try_again` | second-string-arg | Something went wrong. Please try again. | Something went wrong. Please try again. | Diçka shkoi keq. Ju lutemi provoni përsëri. |
| 305 | `frontend/src/components/dashboard/imaging-page.tsx:295` | `imaging.all_modalities` | second-string-arg | All Modalities | All Modalities | Të gjitha modalitetet |
| 306 | `frontend/src/components/dashboard/imaging-page.tsx:305` | `imaging.all_statuses` | second-string-arg | All Statuses | All Statuses | Të gjitha statuset |
| 307 | `frontend/src/components/dashboard/imaging-page.tsx:331` | `imaging.body_part` | second-string-arg | Body Part | Body Part | Pjesa e trupit |
| 308 | `frontend/src/components/dashboard/imaging-page.tsx:576` | `imaging.body_part` | second-string-arg | Body Part | Body Part | Pjesa e trupit |
| 309 | `frontend/src/components/dashboard/imaging-page.tsx:482` | `imaging.body_part_label` | second-string-arg | Body Part | Body Part | Pjesa e trupit |
| 310 | `frontend/src/components/dashboard/imaging-page.tsx:489` | `imaging.body_part_placeholder` | second-string-arg | e.g. Chest, Knee, Abdomen | e.g. Chest, Knee, Abdomen | p.sh. Kraharor, Gju, Abdomen |
| 311 | `frontend/src/components/dashboard/imaging-page.tsx:655` | `imaging.cancel` | second-string-arg | Cancel | Cancel | Anulo |
| 312 | `frontend/src/components/dashboard/imaging-page.tsx:204` | `imaging.cancel_error` | second-string-arg | Failed to cancel order | Failed to cancel order | Anulimi i kërkesës dështoi |
| 313 | `frontend/src/components/dashboard/imaging-page.tsx:200` | `imaging.cancel_success` | second-string-arg | Imaging order cancelled | Imaging order cancelled | Kërkesa e imazherisë u anulua |
| 314 | `frontend/src/components/dashboard/imaging-page.tsx:644` | `imaging.complete` | second-string-arg | Complete | Complete | Përfundo |
| 315 | `frontend/src/components/dashboard/imaging-page.tsx:697` | `imaging.complete_description` | second-string-arg | Provide the PACS integration details to mark this order as completed. | Provide the PACS integration details to mark this order as completed. | Vendosni detajet e integrimit PACS për ta shënuar këtë kërkesë si të përfunduar. |
| 316 | `frontend/src/components/dashboard/imaging-page.tsx:229` | `imaging.complete_error` | second-string-arg | Failed to complete order | Failed to complete order | Përfundimi i kërkesës dështoi |
| 317 | `frontend/src/components/dashboard/imaging-page.tsx:682` | `imaging.complete_order` | second-string-arg | Complete Imaging Order | Complete Imaging Order | Përfundo Kërkesën e Imazherisë |
| 318 | `frontend/src/components/dashboard/imaging-page.tsx:222` | `imaging.complete_success` | second-string-arg | Imaging order completed | Imaging order completed | Kërkesa e imazherisë u përfundua |
| 319 | `frontend/src/components/dashboard/imaging-page.tsx:178` | `imaging.create_error` | second-string-arg | Failed to create imaging order | Failed to create imaging order | Krijimi i kërkesës së imazherisë dështoi |
| 320 | `frontend/src/components/dashboard/imaging-page.tsx:522` | `imaging.create_order` | second-string-arg | Create Order | Create Order | Krijo Kërkesën |
| 321 | `frontend/src/components/dashboard/imaging-page.tsx:166` | `imaging.create_success` | second-string-arg | Imaging order created successfully | Imaging order created successfully | Kërkesa e imazherisë u krijua me sukses |
| 322 | `frontend/src/components/dashboard/imaging-page.tsx:334` | `imaging.date` | second-string-arg | Date | Date | Data |
| 323 | `frontend/src/components/dashboard/imaging-page.tsx:666` | `imaging.delete` | second-string-arg | Delete | Delete | Fshi |
| 324 | `frontend/src/components/dashboard/imaging-page.tsx:756` | `imaging.delete_confirm` | second-string-arg | Are you sure you want to delete this imaging order? This action cannot be undone. | Are you sure you want to delete this imaging order? This action cannot be undone. | Jeni i sigurt që doni ta fshini këtë kërkesë imazherie? Ky veprim nuk mund të zhbëhet. |
| 325 | `frontend/src/components/dashboard/imaging-page.tsx:193` | `imaging.delete_error` | second-string-arg | Failed to delete order | Failed to delete order | Fshirja e kërkesës dështoi |
| 326 | `frontend/src/components/dashboard/imaging-page.tsx:190` | `imaging.delete_success` | second-string-arg | Imaging order deleted | Imaging order deleted | Kërkesa e imazherisë u fshi |
| 327 | `frontend/src/components/dashboard/imaging-page.tsx:754` | `imaging.delete_title` | second-string-arg | Delete Imaging Order | Delete Imaging Order | Fshi Kërkesën e Imazherisë |
| 328 | `frontend/src/components/dashboard/imaging-page.tsx:154` | `imaging.fill_required` | second-string-arg | Please fill all required fields | Please fill all required fields | Ju lutemi plotësoni të gjitha fushat e detyrueshme |
| 329 | `frontend/src/components/dashboard/imaging-page.tsx:117` | `imaging.load_error` | second-string-arg | Failed to load imaging orders | Failed to load imaging orders | Ngarkimi i kërkesave të imazherisë dështoi |
| 330 | `frontend/src/components/dashboard/imaging-page.tsx:742` | `imaging.mark_completed` | second-string-arg | Mark as Completed | Mark as Completed | Shëno si të përfunduar |
| 331 | `frontend/src/components/dashboard/imaging-page.tsx:330` | `imaging.modality` | second-string-arg | Modality | Modality | Modaliteti |
| 332 | `frontend/src/components/dashboard/imaging-page.tsx:570` | `imaging.modality` | second-string-arg | Modality | Modality | Modaliteti |
| 333 | `frontend/src/components/dashboard/imaging-page.tsx:464` | `imaging.modality_label` | second-string-arg | Modality | Modality | Modaliteti |
| 334 | `frontend/src/components/dashboard/imaging-page.tsx:266` | `imaging.new_order` | second-string-arg | New Imaging Order | New Imaging Order | Kërkesë e Re Imazherie |
| 335 | `frontend/src/components/dashboard/imaging-page.tsx:420` | `imaging.new_order` | second-string-arg | New Imaging Order | New Imaging Order | Kërkesë e Re Imazherie |
| 336 | `frontend/src/components/dashboard/imaging-page.tsx:321` | `imaging.no_orders` | second-string-arg | No imaging orders found | No imaging orders found | Nuk u gjet asnjë kërkesë imazherie |
| 337 | `frontend/src/components/dashboard/imaging-page.tsx:497` | `imaging.notes_label` | second-string-arg | Notes | Notes | Shënime |
| 338 | `frontend/src/components/dashboard/imaging-page.tsx:617` | `imaging.notes_label` | second-string-arg | Notes | Notes | Shënime |
| 339 | `frontend/src/components/dashboard/imaging-page.tsx:503` | `imaging.notes_placeholder` | second-string-arg | Optional clinical notes... | Optional clinical notes... | Shënime klinike opsionale... |
| 340 | `frontend/src/components/dashboard/imaging-page.tsx:586` | `imaging.order_date` | second-string-arg | Order Date | Order Date | Data e kërkesës |
| 341 | `frontend/src/components/dashboard/imaging-page.tsx:536` | `imaging.order_detail` | second-string-arg | Imaging Order Detail | Imaging Order Detail | Detajet e Kërkesës së Imazherisë |
| 342 | `frontend/src/components/dashboard/imaging-page.tsx:332` | `imaging.ordered_by` | second-string-arg | Ordered By | Ordered By | Kërkuar nga |
| 343 | `frontend/src/components/dashboard/imaging-page.tsx:580` | `imaging.ordered_by` | second-string-arg | Ordered By | Ordered By | Kërkuar nga |
| 344 | `frontend/src/components/dashboard/imaging-page.tsx:212` | `imaging.pacs_required` | second-string-arg | PACS Study UID and URL are required | PACS Study UID and URL are required | Study UID dhe URL e PACS janë të detyrueshme |
| 345 | `frontend/src/components/dashboard/imaging-page.tsx:329` | `imaging.patient` | second-string-arg | Patient | Patient | Pacienti |
| 346 | `frontend/src/components/dashboard/imaging-page.tsx:437` | `imaging.patient_label` | second-string-arg | Patient | Patient | Pacienti |
| 347 | `frontend/src/components/dashboard/imaging-page.tsx:831` | `imaging.save_error` | second-string-arg | Failed to save annotations | Failed to save annotations | Ruajtja e shënimeve dështoi |
| 348 | `frontend/src/components/dashboard/imaging-page.tsx:829` | `imaging.save_success` | second-string-arg | Workstation annotations saved successfully | Workstation annotations saved successfully | Shënimet e stacionit të punës u ruajtën me sukses |
| 349 | `frontend/src/components/dashboard/imaging-page.tsx:443` | `imaging.search_patient` | second-string-arg | Search patient by name or ID... | Search patient by name or ID... | Kërko pacientin sipas emrit ose ID-së... |
| 350 | `frontend/src/components/dashboard/imaging-page.tsx:286` | `imaging.search_placeholder` | second-string-arg | Search by patient name... | Search by patient name... | Kërko sipas emrit të pacientit... |
| 351 | `frontend/src/components/dashboard/imaging-page.tsx:472` | `imaging.select_modality` | second-string-arg | Select modality | Select modality | Zgjidh modalitetin |
| 352 | `frontend/src/components/dashboard/imaging-page.tsx:452` | `imaging.select_patient` | second-string-arg | Select a patient | Select a patient | Zgjidh pacientin |
| 353 | `frontend/src/components/dashboard/imaging-page.tsx:333` | `imaging.status` | second-string-arg | Status | Status | Statusi |
| 354 | `frontend/src/components/dashboard/imaging-page.tsx:258` | `imaging.subtitle` | second-string-arg | Manage imaging orders and PACS studies | Manage imaging orders and PACS studies | Menaxhoni kërkesat e imazherisë dhe studimet PACS |
| 355 | `frontend/src/components/dashboard/imaging-page.tsx:255` | `imaging.title` | second-string-arg | Imaging / PACS | Imaging / PACS | Imazheria / PACS |
| 356 | `frontend/src/components/dashboard/imaging-page.tsx:372` | `imaging.view` | second-string-arg | View | View | Shiko |
| 357 | `frontend/src/components/dashboard/imaging-page.tsx:633` | `imaging.view_dicom` | second-string-arg | View DICOM | View DICOM | Shiko DICOM |
| 358 | `frontend/src/app/dashboard/inventory/page.tsx:405` | `inventory.add_category` | second-string-arg | Add Category | Add Category | Shto Kategori |
| 359 | `frontend/src/app/dashboard/inventory/page.tsx:994` | `inventory.add_category` | second-string-arg | Add Category | Add Category | Shto Kategori |
| 360 | `frontend/src/app/dashboard/inventory/page.tsx:411` | `inventory.add_item` | second-string-arg | Add Item | Add Item | Shto Artikull |
| 361 | `frontend/src/app/dashboard/inventory/page.tsx:758` | `inventory.add_item` | second-string-arg | Add Item | Add Item | Shto Artikull |
| 362 | `frontend/src/app/dashboard/inventory/page.tsx:464` | `inventory.all_categories` | second-string-arg | All Categories | All Categories | Të Gjitha Kategoritë |
| 363 | `frontend/src/app/dashboard/inventory/page.tsx:768` | `inventory.category` | second-string-arg | Category | Category | Kategoria |
| 364 | `frontend/src/app/dashboard/inventory/page.tsx:899` | `inventory.category` | second-string-arg | Category | Category | Kategoria |
| 365 | `frontend/src/app/dashboard/inventory/page.tsx:999` | `inventory.category_name` | second-string-arg | Category Name | Category Name | Emri i Kategorisë |
| 366 | `frontend/src/app/dashboard/inventory/page.tsx:1007` | `inventory.color` | second-string-arg | Color | Color | Ngjyra |
| 367 | `frontend/src/app/dashboard/inventory/page.tsx:1049` | `inventory.confirm_delete_category_title` | second-string-arg | Delete Category | Delete Category | Fshi Kategorinë |
| 368 | `frontend/src/app/dashboard/inventory/page.tsx:1038` | `inventory.confirm_delete_item` | second-string-arg | Are you sure you want to delete this item? This action cannot be undone. | Are you sure you want to delete this item? This action cannot be undone. | A jeni i sigurt që doni të fshini këtë artikull? Ky veprim nuk mund të kthehet. |
| 369 | `frontend/src/app/dashboard/inventory/page.tsx:1037` | `inventory.confirm_delete_title` | second-string-arg | Delete Item | Delete Item | Fshi Artikullin |
| 370 | `frontend/src/app/dashboard/inventory/page.tsx:798` | `inventory.cost_price` | second-string-arg | Cost Price | Cost Price | Çmimi i Kostos |
| 371 | `frontend/src/app/dashboard/inventory/page.tsx:927` | `inventory.cost_price` | second-string-arg | Cost Price | Cost Price | Çmimi i Kostos |
| 372 | `frontend/src/app/dashboard/inventory/page.tsx:828` | `inventory.create` | second-string-arg | Create | Create | Krijo |
| 373 | `frontend/src/app/dashboard/inventory/page.tsx:1026` | `inventory.create` | second-string-arg | Create | Create | Krijo |
| 374 | `frontend/src/app/dashboard/inventory/page.tsx:784` | `inventory.description` | second-string-arg | Description | Description | Përshkrimi |
| 375 | `frontend/src/app/dashboard/inventory/page.tsx:941` | `inventory.description` | second-string-arg | Description | Description | Përshkrimi |
| 376 | `frontend/src/app/dashboard/inventory/page.tsx:758` | `inventory.edit_item` | second-string-arg | Edit Item | Edit Item | Redakto Artikullin |
| 377 | `frontend/src/app/dashboard/inventory/page.tsx:816` | `inventory.expiry_date` | second-string-arg | Expiry Date | Expiry Date | Data e Skadencës |
| 378 | `frontend/src/app/dashboard/inventory/page.tsx:935` | `inventory.expiry_date` | second-string-arg | Expiry Date | Expiry Date | Data e Skadencës |
| 379 | `frontend/src/app/dashboard/inventory/page.tsx:891` | `inventory.item_details` | second-string-arg | Item Details | Item Details | Detajet e Artikullit |
| 380 | `frontend/src/app/dashboard/inventory/page.tsx:812` | `inventory.min_stock` | second-string-arg | Min Stock | Min Stock | Stocku Minimal |
| 381 | `frontend/src/app/dashboard/inventory/page.tsx:923` | `inventory.min_stock` | second-string-arg | Min Stock | Min Stock | Stocku Minimal |
| 382 | `frontend/src/app/dashboard/inventory/page.tsx:843` | `inventory.movement_type` | second-string-arg | Movement Type | Movement Type | Tipi i Lëvizjes |
| 383 | `frontend/src/app/dashboard/inventory/page.tsx:480` | `inventory.no_items` | second-string-arg | No inventory items found | No inventory items found | Nuk u gjetën artikuj në inventar |
| 384 | `frontend/src/app/dashboard/inventory/page.tsx:870` | `inventory.notes` | second-string-arg | Notes | Notes | Shënime |
| 385 | `frontend/src/app/dashboard/inventory/page.tsx:574` | `inventory.of` | second-string-arg | of | of | nga |
| 386 | `frontend/src/app/dashboard/inventory/page.tsx:730` | `inventory.of` | second-string-arg | of | of | nga |
| 387 | `frontend/src/app/dashboard/inventory/page.tsx:808` | `inventory.quantity` | second-string-arg | Quantity | Quantity | Sasia |
| 388 | `frontend/src/app/dashboard/inventory/page.tsx:858` | `inventory.quantity` | second-string-arg | Quantity | Quantity | Sasia |
| 389 | `frontend/src/app/dashboard/inventory/page.tsx:862` | `inventory.reason` | second-string-arg | Reason | Reason | Arsyeja |
| 390 | `frontend/src/app/dashboard/inventory/page.tsx:949` | `inventory.recent_movements` | second-string-arg | Recent Movements | Recent Movements | Lëvizjet e Fundit |
| 391 | `frontend/src/app/dashboard/inventory/page.tsx:881` | `inventory.record` | second-string-arg | Record | Record | Regjistro |
| 392 | `frontend/src/app/dashboard/inventory/page.tsx:983` | `inventory.record_movement` | second-string-arg | Record Movement | Record Movement | Regjistro Lëvizje |
| 393 | `frontend/src/app/dashboard/inventory/page.tsx:866` | `inventory.reference` | second-string-arg | Reference | Reference | Referenca |
| 394 | `frontend/src/app/dashboard/inventory/page.tsx:453` | `inventory.search_placeholder` | second-string-arg | Search items... | Search items... | Kërko artikuj... |
| 395 | `frontend/src/app/dashboard/inventory/page.tsx:802` | `inventory.sell_price` | second-string-arg | Sell Price | Sell Price | Çmimi i Shitjes |
| 396 | `frontend/src/app/dashboard/inventory/page.tsx:931` | `inventory.sell_price` | second-string-arg | Sell Price | Sell Price | Çmimi i Shitjes |
| 397 | `frontend/src/app/dashboard/inventory/page.tsx:574` | `inventory.showing` | second-string-arg | Showing | Showing | Duke shfaqur |
| 398 | `frontend/src/app/dashboard/inventory/page.tsx:730` | `inventory.showing` | second-string-arg | Showing | Showing | Duke shfaqur |
| 399 | `frontend/src/app/dashboard/inventory/page.tsx:399` | `inventory.subtitle` | second-string-arg | Manage clinic stock and supplies | Manage clinic stock and supplies | Menaxho stockun dhe furnizimet e klinikës |
| 400 | `frontend/src/app/dashboard/inventory/page.tsx:821` | `inventory.supplier` | second-string-arg | Supplier | Supplier | Furnizuesi |
| 401 | `frontend/src/app/dashboard/inventory/page.tsx:913` | `inventory.supplier` | second-string-arg | Supplier | Supplier | Furnizuesi |
| 402 | `frontend/src/app/dashboard/inventory/page.tsx:822` | `inventory.supplier_placeholder` | second-string-arg | Supplier name | Supplier name | Emri i furnizuesit |
| 403 | `frontend/src/app/dashboard/inventory/page.tsx:429` | `inventory.tab_items` | second-string-arg | Items | Items | Artikuj |
| 404 | `frontend/src/app/dashboard/inventory/page.tsx:432` | `inventory.tab_low_stock` | second-string-arg | Low Stock | Low Stock | Stock i Ulët |
| 405 | `frontend/src/app/dashboard/inventory/page.tsx:440` | `inventory.tab_movements` | second-string-arg | Movements | Movements | Lëvizjet |
| 406 | `frontend/src/app/dashboard/inventory/page.tsx:488` | `inventory.th_category` | second-string-arg | Category | Category | Kategoria |
| 407 | `frontend/src/app/dashboard/inventory/page.tsx:616` | `inventory.th_category` | second-string-arg | Category | Category | Kategoria |
| 408 | `frontend/src/app/dashboard/inventory/page.tsx:493` | `inventory.th_cost` | second-string-arg | Cost | Cost | Kostoja |
| 409 | `frontend/src/app/dashboard/inventory/page.tsx:683` | `inventory.th_date` | second-string-arg | Date | Date | Data |
| 410 | `frontend/src/app/dashboard/inventory/page.tsx:619` | `inventory.th_deficit` | second-string-arg | Deficit | Deficit | Deficiti |
| 411 | `frontend/src/app/dashboard/inventory/page.tsx:494` | `inventory.th_expiry` | second-string-arg | Expiry | Expiry | Skadenca |
| 412 | `frontend/src/app/dashboard/inventory/page.tsx:487` | `inventory.th_item` | second-string-arg | Item | Item | Artikulli |
| 413 | `frontend/src/app/dashboard/inventory/page.tsx:615` | `inventory.th_item` | second-string-arg | Item | Item | Artikulli |
| 414 | `frontend/src/app/dashboard/inventory/page.tsx:684` | `inventory.th_item` | second-string-arg | Item | Item | Artikulli |
| 415 | `frontend/src/app/dashboard/inventory/page.tsx:490` | `inventory.th_qty` | second-string-arg | Qty | Qty | Sasia |
| 416 | `frontend/src/app/dashboard/inventory/page.tsx:686` | `inventory.th_qty` | second-string-arg | Qty | Qty | Sasia |
| 417 | `frontend/src/app/dashboard/inventory/page.tsx:687` | `inventory.th_reason` | second-string-arg | Reason | Reason | Arsyeja |
| 418 | `frontend/src/app/dashboard/inventory/page.tsx:685` | `inventory.th_type` | second-string-arg | Type | Type | Tipi |
| 419 | `frontend/src/app/dashboard/inventory/page.tsx:491` | `inventory.th_unit` | second-string-arg | Unit | Unit | Njësia |
| 420 | `frontend/src/app/dashboard/inventory/page.tsx:794` | `inventory.unit` | second-string-arg | Unit | Unit | Njësia |
| 421 | `frontend/src/app/dashboard/inventory/page.tsx:909` | `inventory.unit` | second-string-arg | Unit | Unit | Njësia |
| 422 | `frontend/src/app/dashboard/labs/new/page.tsx:35` | `labs.failed_load_people` | second-string-arg | Failed to load patients or doctors | Failed to load patients or doctors | Nuk u ngarkuan pacientet ose doktoret |
| 423 | `frontend/src/app/dashboard/labs/[id]/page.tsx:181` | `labs.pdf_failed` | second-string-arg | Failed to download lab PDF | Failed to download lab PDF | Shkarkimi i PDF-së së laboratorit dështoi |
| 424 | `frontend/src/app/dashboard/labs/[id]/page.tsx:126` | `labs.result_add_failed` | second-string-arg | Failed to add result | Failed to add result | Shtimi i rezultatit deshtoi |
| 425 | `frontend/src/app/dashboard/labs/[id]/page.tsx:121` | `labs.result_add_success` | second-string-arg | Lab result added successfully | Lab result added successfully | Rezultati laboratorik u shtua me sukses |
| 426 | `frontend/src/app/dashboard/labs/[id]/page.tsx:108` | `labs.result_name_value_required` | second-string-arg | Test name and value are required | Test name and value are required | Emri i testit dhe vlera jane te detyrueshme |
| 427 | `frontend/src/app/dashboard/labs/[id]/page.tsx:161` | `labs.result_update_failed` | second-string-arg | Failed to update result | Failed to update result | Perditesimi i rezultatit deshtoi |
| 428 | `frontend/src/app/dashboard/labs/[id]/page.tsx:157` | `labs.result_update_success` | second-string-arg | Result updated | Result updated | Rezultati u perditesua |
| 429 | `frontend/src/app/dashboard/labs/[id]/page.tsx:99` | `labs.status_update_failed` | second-string-arg | Failed to update status | Failed to update status | Perditesimi i statusit deshtoi |
| 430 | `frontend/src/app/dashboard/labs/[id]/page.tsx:96` | `labs.status_update_success` | second-string-arg | Order status updated to {{status}} | Order status updated to {{status}} | Statusi i urdhrit u perditesua ne {{status}} |
| 431 | `frontend/src/app/dashboard/labs/[id]/page.tsx:144` | `labs.value_required` | second-string-arg | Value is required | Value is required | Vlera eshte e detyrueshme |
| 432 | `frontend/src/app/(auth)/login/page.tsx:198` | `login.email_or_username` | second-string-arg | Email or Username | Email or Username | Email ose Emër Përdoruesi |
| 433 | `frontend/src/app/(auth)/login/page.tsx:205` | `login.identifier_placeholder` | second-string-arg | email@example.com or username | email@example.com or username | email@example.com ose emri i përdoruesit |
| 434 | `frontend/src/app/dashboard/billing/error.tsx:54` | `nav.billing` | second-string-arg | Billing | Billing | Faturimi |
| 435 | `frontend/src/app/dashboard/calendar/error.tsx:54` | `nav.calendar` | second-string-arg | Calendar | Calendar | Kalendari |
| 436 | `frontend/src/app/dashboard/inventory/page.tsx:393` | `nav.inventory` | second-string-arg | Inventory | Inventory | Inventari |
| 437 | `frontend/src/app/dashboard/inventory/page.tsx:398` | `nav.inventory` | second-string-arg | Inventory | Inventory | Inventari |
| 438 | `frontend/src/app/dashboard/labs/error.tsx:54` | `nav.laboratories` | second-string-arg | Laboratories | Laboratories | Laboratorët |
| 439 | `frontend/src/app/dashboard/patients/[id]/error.tsx:52` | `nav.patients` | second-string-arg | Patients | Patients | Pacientët |
| 440 | `frontend/src/app/dashboard/patients/error.tsx:59` | `nav.patients` | second-string-arg | Patients | Patients | Pacientët |
| 441 | `frontend/src/components/dashboard/notification-panel.tsx:228` | `notifications.all_read` | second-string-arg | All caught up! | All caught up! | Gjithçka në rregull! |
| 442 | `frontend/src/components/dashboard/patient-detail-page.tsx:472` | `patient_file.edit_patient` | second-string-arg | Edit Patient | Edit Patient | Modifiko Pacientin |
| 443 | `frontend/src/components/dashboard/patient-detail-page.tsx:462` | `patient_file.patient_updated` | second-string-arg | Patient updated successfully | Patient updated successfully | Pacienti u përditësua me sukses |
| 444 | `frontend/src/components/dashboard/patient-detail-page.tsx:604` | `patient_file.record_vitals` | second-string-arg | Record Vitals | Record Vitals | Regjistro Shenjat Vitale |
| 445 | `frontend/src/components/dashboard/patient-detail-page.tsx:152` | `patient_file.soap_pdf_failed` | second-string-arg | Failed to download SOAP PDF | Failed to download SOAP PDF | Shkarkimi i PDF-së SOAP dështoi |
| 446 | `frontend/src/components/dashboard/patient-detail-page.tsx:112` | `patient_file.summary_pdf_failed` | second-string-arg | Failed to download patient summary PDF | Failed to download patient summary PDF | Shkarkimi i PDF-së me përmbledhjen e pacientit dështoi |
| 447 | `frontend/src/components/dashboard/patient-detail-page.tsx:136` | `patient_file.summary_pdf_failed` | second-string-arg | Failed to download patient summary PDF | Failed to download patient summary PDF | Shkarkimi i PDF-së me përmbledhjen e pacientit dështoi |
| 448 | `frontend/src/components/dashboard/patient-detail-page.tsx:465` | `patient_file.update_failed` | second-string-arg | Failed to update patient | Failed to update patient | Përditësimi i pacientit dështoi |
| 449 | `frontend/src/components/dashboard/patient-detail-page.tsx:587` | `patient_file.vitals_failed` | second-string-arg | Failed to record vitals | Failed to record vitals | Regjistrimi i shenjave vitale dështoi |
| 450 | `frontend/src/components/dashboard/patient-detail-page.tsx:583` | `patient_file.vitals_recorded` | second-string-arg | Vitals recorded successfully | Vitals recorded successfully | Shenja vitale u regjistruan me sukses |
| 451 | `frontend/src/components/dashboard/patients-page.tsx:239` | `patients.add_first_patient` | default-value-option | Add your first patient to get started | Add your first patient to get started | Shto pacientin e parë për të filluar |
| 452 | `frontend/src/app/dashboard/patients/new/page.tsx:228` | `patients.create_continue` | second-string-arg | Create & Continue | Create & Continue | Krijo & Vazhdo |
| 453 | `frontend/src/app/dashboard/patients/new/page.tsx:240` | `patients.created_success` | second-string-arg | Patient created successfully. Fill in additional details below. | Patient created successfully. Fill in additional details below. | Pacienti u krijua me sukses. Plotëso detajet shtesë më poshtë. |
| 454 | `frontend/src/components/dashboard/patient-detail-page.tsx:595` | `patients.diastolic` | second-string-arg | Diastolic BP | Diastolic BP | Tensioni Diastolik |
| 455 | `frontend/src/components/dashboard/patient-detail-page.tsx:600` | `patients.height` | second-string-arg | Height (cm) | Height (cm) | Gjatësia (cm) |
| 456 | `frontend/src/components/dashboard/command-palette.tsx:127` | `patients.new_patient` | second-string-arg | New Patient | New Patient | Pacient i Ri |
| 457 | `frontend/src/components/dashboard/layout.tsx:263` | `patients.new_patient` | second-string-arg | New Patient | New Patient | Pacient i Ri |
| 458 | `frontend/src/components/dashboard/patient-detail-page.tsx:254` | `patients.record_vitals` | second-string-arg | Record Vitals | Record Vitals | Regjistro Shenjat Vitale |
| 459 | `frontend/src/app/dashboard/patients/new/page.tsx:179` | `patients.register_subtitle` | second-string-arg | Register a new patient in the system | Register a new patient in the system | Regjistro një pacient të ri në sistem |
| 460 | `frontend/src/app/dashboard/patients/new/page.tsx:250` | `patients.save_section` | second-string-arg | Save | Save | Ruaj |
| 461 | `frontend/src/app/dashboard/patients/new/page.tsx:281` | `patients.save_section` | second-string-arg | Save | Save | Ruaj |
| 462 | `frontend/src/app/dashboard/patients/new/page.tsx:321` | `patients.save_section` | second-string-arg | Save | Save | Ruaj |
| 463 | `frontend/src/app/dashboard/patients/new/page.tsx:344` | `patients.save_section` | second-string-arg | Save | Save | Ruaj |
| 464 | `frontend/src/components/dashboard/patient-detail-page.tsx:594` | `patients.systolic` | second-string-arg | Systolic BP | Systolic BP | Tensioni Sistolik |
| 465 | `frontend/src/app/dashboard/patients/new/page.tsx:374` | `patients.view_patient` | second-string-arg | View Patient | View Patient | Shiko Pacientin |
| 466 | `frontend/src/components/dashboard/patient-detail-page.tsx:599` | `patients.weight` | second-string-arg | Weight (kg) | Weight (kg) | Pesha (kg) |
| 467 | `frontend/src/app/dashboard/prescriptions/new/page.tsx:64` | `prescriptions.duration_required_error` | second-string-arg | Enter a valid duration in days for each medication | Enter a valid duration in days for each medication | Vendosni një kohëzgjatje të vlefshme në ditë për çdo medikament |
| 468 | `frontend/src/app/dashboard/prescriptions/page.tsx:134` | `prescriptions.duration_required_error` | second-string-arg | Enter a valid duration in days for each medication | Enter a valid duration in days for each medication | Vendosni një kohëzgjatje të vlefshme në ditë për çdo medikament |
| 469 | `frontend/src/app/dashboard/prescriptions/new/page.tsx:31` | `prescriptions.failed_load_patients` | second-string-arg | Failed to load patients | Failed to load patients | Nuk u ngarkuan pacientët |
| 470 | `frontend/src/app/dashboard/prescriptions/page.tsx:108` | `prescriptions.pdf_failed` | second-string-arg | Failed to download prescription PDF | Failed to download prescription PDF | Shkarkimi i PDF-së së recetës dështoi |
| 471 | `frontend/src/app/dashboard/reports/page.tsx:76` | `reports.executive_overview` | second-string-arg | Executive overview | Executive overview | Përmbledhje Ekzekutive |
| 472 | `frontend/src/app/dashboard/settings/branding/page.tsx:144` | `settings.branding.logo_hint` | second-string-arg | Paste a URL to your clinic logo image. | Paste a URL to your clinic logo image. | Ngjisni një URL të imazhit të logosë së klinikës suaj. |
| 473 | `frontend/src/app/dashboard/settings/branding/page.tsx:139` | `settings.branding.logo_url` | second-string-arg | Logo URL | Logo URL | URL e Logosë |
| 474 | `frontend/src/app/dashboard/settings/branding/page.tsx:197` | `settings.branding.pdf_desc` | second-string-arg | Header and footer text for PDFs | Header and footer text for PDFs | Teksti i kokës dhe i fundit për PDF-të |
| 475 | `frontend/src/app/dashboard/settings/branding/page.tsx:213` | `settings.branding.pdf_footer` | second-string-arg | PDF Footer Text | PDF Footer Text | Teksti i Fundit të PDF |
| 476 | `frontend/src/app/dashboard/settings/branding/page.tsx:206` | `settings.branding.pdf_header` | second-string-arg | PDF Header Text | PDF Header Text | Teksti i Kokës së PDF |
| 477 | `frontend/src/app/dashboard/settings/branding/page.tsx:196` | `settings.branding.pdf_title` | second-string-arg | PDF Text | PDF Text | Teksti PDF |
| 478 | `frontend/src/app/dashboard/settings/branding/page.tsx:158` | `settings.branding.primary_color` | second-string-arg | Primary Color | Primary Color | Ngjyra Parësore |
| 479 | `frontend/src/app/dashboard/settings/branding/page.tsx:167` | `settings.branding.secondary_color` | second-string-arg | Secondary Color | Secondary Color | Ngjyra Dytësore |
| 480 | `frontend/src/app/dashboard/settings/branding/page.tsx:152` | `settings.branding.stamp_hint` | second-string-arg | Optional stamp/signature image for PDF documents. | Optional stamp/signature image for PDF documents. | Imazh opsional vule ose nënshkrimi për dokumentet PDF. |
| 481 | `frontend/src/app/dashboard/settings/branding/page.tsx:149` | `settings.branding.stamp_url` | second-string-arg | Clinic Stamp URL | Clinic Stamp URL | URL e Vulës së Klinikës |
| 482 | `frontend/src/app/dashboard/settings/branding/page.tsx:104` | `settings.branding.subtitle` | second-string-arg | Customize how your clinic appears on PDFs, receipts, and documents. | Customize how your clinic appears on PDFs, receipts, and documents. | Përshtatni pamjen e klinikës suaj në PDF, kurtat dhe dokumente. |
| 483 | `frontend/src/app/dashboard/settings/branding/page.tsx:101` | `settings.branding.title` | second-string-arg | Branding & PDF Settings | Branding & PDF Settings | Cilësimet e Markës & PDF |
| 484 | `frontend/src/app/dashboard/settings/branding/page.tsx:130` | `settings.branding.visuals_desc` | second-string-arg | Logo, stamp, and colors | Logo, stamp, and colors | Logo, vula dhe ngjyrat |
| 485 | `frontend/src/app/dashboard/settings/branding/page.tsx:129` | `settings.branding.visuals_title` | second-string-arg | Visual Branding | Visual Branding | Marka Vizuale |
| 486 | `frontend/src/app/dashboard/settings/page.tsx:169` | `settings.paper_a4_desc` | second-string-arg | Full-size invoice (default) | Full-size invoice (default) | Faturë në madhësi të plotë (e paracaktuar) |
| 487 | `frontend/src/app/dashboard/settings/page.tsx:170` | `settings.paper_a5_desc` | second-string-arg | Compact format for smaller printers | Compact format for smaller printers | Format kompakt për printerë më të vegjël |
| 488 | `frontend/src/app/dashboard/settings/page.tsx:171` | `settings.paper_thermal_desc` | second-string-arg | Receipt-style for thermal printers | Receipt-style for thermal printers | Stil kurtë për printerë termikë |
| 489 | `frontend/src/app/dashboard/settings/page.tsx:165` | `settings.printer_subtitle` | second-string-arg | Select the default paper format for receipts and invoices | Select the default paper format for receipts and invoices | Zgjidhni formatin e letrës së paracaktuar për kurtat dhe faturat |
| 490 | `frontend/src/app/dashboard/settings/page.tsx:162` | `settings.printer_title` | second-string-arg | Printer Settings | Printer Settings | Cilësimet e Printimit |
| 491 | `frontend/src/app/dashboard/settings/page.tsx:133` | `settings.workspace_controls` | second-string-arg | Workspace controls | Workspace controls | Kontrollet e ambientit të punës |
| 492 | `frontend/src/components/dashboard/sms-page.tsx:267` | `sms.col_date` | second-string-arg | Date | Date | Data |
| 493 | `frontend/src/components/dashboard/sms-page.tsx:264` | `sms.col_message` | second-string-arg | Message | Message | Mesazhi |
| 494 | `frontend/src/components/dashboard/sms-page.tsx:263` | `sms.col_phone` | second-string-arg | Phone | Phone | Telefoni |
| 495 | `frontend/src/components/dashboard/sms-page.tsx:266` | `sms.col_provider` | second-string-arg | Provider | Provider | Ofruesi |
| 496 | `frontend/src/components/dashboard/sms-page.tsx:265` | `sms.col_status` | second-string-arg | Status | Status | Statusi |
| 497 | `frontend/src/components/dashboard/sms-page.tsx:154` | `sms.delivered` | second-string-arg | Delivered | Delivered | Dorëzuar |
| 498 | `frontend/src/components/dashboard/sms-page.tsx:126` | `sms.empty_message` | second-string-arg | Message cannot be empty | Message cannot be empty | Mesazhi nuk mund të jetë bosh |
| 499 | `frontend/src/components/dashboard/sms-page.tsx:155` | `sms.failed` | second-string-arg | Failed | Failed | Dështoi |
| 500 | `frontend/src/components/dashboard/sms-page.tsx:301` | `sms.full_message` | second-string-arg | Full Message: | Full Message: | Mesazhi i plotë: |
| 501 | `frontend/src/components/dashboard/sms-page.tsx:246` | `sms.history` | second-string-arg | SMS History | SMS History | Historiku i SMS-ve |
| 502 | `frontend/src/components/dashboard/sms-page.tsx:207` | `sms.message` | second-string-arg | Message | Message | Mesazhi |
| 503 | `frontend/src/components/dashboard/sms-page.tsx:212` | `sms.message_placeholder` | second-string-arg | Type your message... | Type your message... | Shkruani mesazhin... |
| 504 | `frontend/src/components/dashboard/sms-page.tsx:164` | `sms.messaging_center` | second-string-arg | Messaging center | Messaging center | Qendra e mesazheve |
| 505 | `frontend/src/components/dashboard/sms-page.tsx:256` | `sms.no_logs` | second-string-arg | No SMS logs found | No SMS logs found | Nuk u gjetën regjistra SMS |
| 506 | `frontend/src/components/dashboard/sms-page.tsx:317` | `sms.page_info` | second-string-arg | Page {{page}} of {{total}} | Page {{page}} of {{total}} | Faqja {{page}} nga {{total}} |
| 507 | `frontend/src/components/dashboard/sms-page.tsx:156` | `sms.pending` | second-string-arg | Pending | Pending | Në pritje |
| 508 | `frontend/src/components/dashboard/sms-page.tsx:194` | `sms.phone` | second-string-arg | Phone Number | Phone Number | Numri i telefonit |
| 509 | `frontend/src/components/dashboard/sms-page.tsx:234` | `sms.send_btn` | second-string-arg | Send | Send | Dërgo |
| 510 | `frontend/src/components/dashboard/sms-page.tsx:144` | `sms.send_failed` | second-string-arg | Failed to send SMS | Failed to send SMS | Dërgimi i SMS dështoi |
| 511 | `frontend/src/components/dashboard/sms-page.tsx:190` | `sms.send_sms` | second-string-arg | Send SMS | Send SMS | Dërgo SMS |
| 512 | `frontend/src/components/dashboard/sms-page.tsx:138` | `sms.send_success` | second-string-arg | SMS sent successfully | SMS sent successfully | SMS u dërgua me sukses |
| 513 | `frontend/src/components/dashboard/sms-page.tsx:229` | `sms.sending` | second-string-arg | Sending... | Sending... | Duke dërguar... |
| 514 | `frontend/src/components/dashboard/sms-page.tsx:163` | `sms.subtitle` | second-string-arg | Send SMS messages and view history | Send SMS messages and view history | Dërgoni SMS dhe shikoni historikun |
| 515 | `frontend/src/components/dashboard/sms-page.tsx:162` | `sms.title` | second-string-arg | SMS Management | SMS Management | Menaxhimi i SMS-ve |
| 516 | `frontend/src/components/dashboard/sms-page.tsx:153` | `sms.total_sent` | second-string-arg | Total Sent | Total Sent | Gjithsej të dërguara |
| 517 | `frontend/src/components/dashboard/soap-page.tsx:818` | `soap.remove_medication` | second-string-arg | Remove medication | Remove medication | Hiq medikamentin |
| 518 | `frontend/src/components/dashboard/soap-page.tsx:819` | `soap.remove_medication` | second-string-arg | Remove medication | Remove medication | Hiq medikamentin |
| 519 | `frontend/src/components/dashboard/soap-page.tsx:958` | `soap.remove_medication` | second-string-arg | Remove medication | Remove medication | Hiq medikamentin |
| 520 | `frontend/src/components/dashboard/soap-page.tsx:959` | `soap.remove_medication` | second-string-arg | Remove medication | Remove medication | Hiq medikamentin |
| 521 | `frontend/src/components/dashboard/imaging-page.tsx:310` | `status.CANCELLED` | second-string-arg | Cancelled | Cancelled | Anuluar |
| 522 | `frontend/src/components/dashboard/imaging-page.tsx:309` | `status.COMPLETED` | second-string-arg | Completed | Completed | Kryer |
| 523 | `frontend/src/components/dashboard/imaging-page.tsx:308` | `status.IN_PROGRESS` | second-string-arg | In Progress | In Progress | Në proces |
| 524 | `frontend/src/components/dashboard/imaging-page.tsx:306` | `status.ORDERED` | second-string-arg | Ordered | Ordered | Porusitur |
| 525 | `frontend/src/components/dashboard/imaging-page.tsx:307` | `status.SCHEDULED` | second-string-arg | Scheduled | Scheduled | Planifikuar |
| 526 | `frontend/src/components/dashboard/subscription-page.tsx:174` | `subscription.title` | second-string-arg | Subscription | Subscription | Abonimi |
| 527 | `frontend/src/components/dashboard/telemedicine-page.tsx:387` | `telemedicine.actions` | second-string-arg | Actions | Actions | Veprime |
| 528 | `frontend/src/components/dashboard/telemedicine-page.tsx:363` | `telemedicine.active_sessions` | second-string-arg | Active Sessions | Active Sessions | Seanca aktive |
| 529 | `frontend/src/components/dashboard/telemedicine-page.tsx:381` | `telemedicine.appointment_date` | second-string-arg | Appointment Date | Appointment Date | Data e takimit |
| 530 | `frontend/src/components/dashboard/telemedicine-page.tsx:452` | `telemedicine.confirm_end` | second-string-arg | End this session? | End this session? | Ta përfundoj këtë seancë? |
| 531 | `frontend/src/components/dashboard/telemedicine-page.tsx:466` | `telemedicine.end` | second-string-arg | End | End | Përfundo |
| 532 | `frontend/src/components/dashboard/telemedicine-page.tsx:176` | `telemedicine.end_error` | second-string-arg | Failed to end call | Failed to end call | Mbyllja e thirrjes deshtoi |
| 533 | `frontend/src/components/dashboard/telemedicine-page.tsx:451` | `telemedicine.end_session` | second-string-arg | End Session | End Session | Përfundo Seancën |
| 534 | `frontend/src/components/dashboard/telemedicine-page.tsx:445` | `telemedicine.join` | second-string-arg | Join | Join | Bashkohu |
| 535 | `frontend/src/components/dashboard/telemedicine-page.tsx:480` | `telemedicine.messages` | second-string-arg | Messages | Messages | Mesazhe |
| 536 | `frontend/src/components/dashboard/telemedicine-page.tsx:370` | `telemedicine.no_sessions` | second-string-arg | No telemedicine sessions found | No telemedicine sessions found | Nuk u gjetën seanca telemjekësie |
| 537 | `frontend/src/components/dashboard/telemedicine-page.tsx:378` | `telemedicine.patient` | second-string-arg | Patient | Patient | Pacienti |
| 538 | `frontend/src/components/dashboard/telemedicine-page.tsx:384` | `telemedicine.status` | second-string-arg | Status | Status | Statusi |
| 539 | `frontend/src/components/dashboard/telemedicine-page.tsx:433` | `telemedicine.status_active` | second-string-arg | Active | Active | Aktive |
| 540 | `frontend/src/components/dashboard/telemedicine-page.tsx:434` | `telemedicine.status_ended` | second-string-arg | Ended | Ended | Përfunduar |
| 541 | `frontend/src/components/dashboard/telemedicine-page.tsx:343` | `telemedicine.subtitle` | second-string-arg | Manage virtual consultation sessions | Manage virtual consultation sessions | Menaxhoni seancat e konsultave virtuale |
| 542 | `frontend/src/components/dashboard/telemedicine-page.tsx:340` | `telemedicine.title` | second-string-arg | Telemedicine | Telemedicine | Telemjekësia |
| 543 | `frontend/src/components/dashboard/users-page.tsx:250` | `users.activate` | second-string-arg | Activate | Activate | Aktivizo |
| 544 | `frontend/src/components/dashboard/users-page.tsx:123` | `users.activated` | second-string-arg | User activated | User activated | Përdoruesi u aktivizua |
| 545 | `frontend/src/components/dashboard/users-page.tsx:449` | `users.active_account` | second-string-arg | Active account | Active account | Llogari aktive |
| 546 | `frontend/src/app/dashboard/users/new/page.tsx:55` | `users.add_user` | second-string-arg | Add Staff Member | Add Staff Member | Shto Anëtar Stafi |
| 547 | `frontend/src/app/dashboard/users/new/page.tsx:58` | `users.add_user_subtitle` | second-string-arg | Add a new team member to your clinic | Add a new team member to your clinic | Shto një anëtar të ri në ekipin e klinikës |
| 548 | `frontend/src/app/dashboard/users/new/page.tsx:41` | `users.create_success` | second-string-arg | User created successfully | User created successfully | Përdoruesi u krijua me sukses |
| 549 | `frontend/src/components/dashboard/users-page.tsx:250` | `users.deactivate` | second-string-arg | Deactivate | Deactivate | Çaktivizo |
| 550 | `frontend/src/components/dashboard/users-page.tsx:123` | `users.deactivated` | second-string-arg | User deactivated | User deactivated | Përdoruesi u çaktivizua |
| 551 | `frontend/src/components/dashboard/users-page.tsx:132` | `users.delete_confirm` | second-string-arg | Are you sure you want to delete this user? | Are you sure you want to delete this user? | Jeni i sigurt që dëshironi të fshini këtë përdorues? |
| 552 | `frontend/src/components/dashboard/users-page.tsx:382` | `users.edit_staff` | second-string-arg | Edit Staff Member | Edit Staff Member | Modifiko Anëtarin e Stafit |
| 553 | `frontend/src/components/dashboard/users-page.tsx:239` | `users.edit_user` | second-string-arg | Edit user | Edit user | Ndrysho përdoruesin |
| 554 | `frontend/src/components/dashboard/users-page.tsx:391` | `users.editing` | second-string-arg | Editing | Editing | Duke ndryshuar |
| 555 | `frontend/src/components/dashboard/users-page.tsx:455` | `users.new_password` | second-string-arg | New Password (leave blank to keep current) | New Password (leave blank to keep current) | Fjalëkalim i Ri (lëre zbrazët për të mbajtur të tanishmin) |
| 556 | `frontend/src/components/dashboard/users-page.tsx:480` | `users.save_changes` | second-string-arg | Save Changes | Save Changes | Ruaj Ndryshimet |
| 557 | `frontend/src/components/dashboard/users-page.tsx:154` | `users.title` | second-string-arg | Staff Management | Staff Management | Menaxhimi i Stafit |
| 558 | `frontend/src/components/dashboard/users-page.tsx:126` | `users.toggle_failed` | second-string-arg | Failed to update user status | Failed to update user status | Ndryshimi i statusit të përdoruesit dështoi |
| 559 | `frontend/src/components/dashboard/users-page.tsx:114` | `users.update_failed` | second-string-arg | Failed to update staff member | Failed to update staff member | Përditësimi i anëtarit të stafit dështoi |
| 560 | `frontend/src/components/dashboard/users-page.tsx:110` | `users.update_success` | second-string-arg | Staff member updated | Staff member updated | Anëtari i stafit u përditësua |

## MATCH_SQ (128)

Fallback equals the sq value - consistent with the Albanian-first bundle.

| # | Site | Key | Pattern | Fallback | en value | sq value |
|---|---|---|---|---|---|---|
| 1 | `frontend/src/components/dashboard/billing-page.tsx:496` | `billing_desk.discount_amount` | second-string-arg | Zbritje | Discount | Zbritje |
| 2 | `frontend/src/components/dashboard/billing-page.tsx:461` | `billing_desk.discount_percent` | second-string-arg | Zbritje (%): | Discount (%): | Zbritje (%): |
| 3 | `frontend/src/app/blog/page.tsx:73` | `blog.read_more` | second-string-arg | Lexo më shumë | Read more | Lexo më shumë |
| 4 | `frontend/src/components/dashboard/calendar-page.tsx:502` | `calendar.all_doctors` | second-string-arg | Të gjithë mjekët | All doctors | Të gjithë mjekët |
| 5 | `frontend/src/components/dashboard/calendar-page.tsx:534` | `calendar.book_appointment` | second-string-arg | + Rezervo Takim | + Book Appointment | + Rezervo Takim |
| 6 | `frontend/src/components/dashboard/calendar-page.tsx:866` | `calendar.book_btn` | second-string-arg | Rezervo | Book | Rezervo |
| 7 | `frontend/src/components/dashboard/calendar-page.tsx:744` | `calendar.book_title` | second-string-arg | Rezervo Takim të Ri | Book New Appointment | Rezervo Takim të Ri |
| 8 | `frontend/src/components/dashboard/calendar-page.tsx:355` | `calendar.booked` | second-string-arg | Rezervuar | Booked | Rezervuar |
| 9 | `frontend/src/components/dashboard/calendar-page.tsx:356` | `calendar.check_in` | second-string-arg | Regjistrim | Check In | Regjistrim |
| 10 | `frontend/src/components/dashboard/calendar-page.tsx:358` | `calendar.complete` | second-string-arg | Kryer | Complete | Kryer |
| 11 | `frontend/src/components/dashboard/calendar-page.tsx:357` | `calendar.consultation` | second-string-arg | Konsultim | Consultation | Konsultim |
| 12 | `frontend/src/components/dashboard/calendar-page.tsx:677` | `calendar.daily_schedule` | second-string-arg | Takimet e ditës | Daily Schedule | Takimet e ditës |
| 13 | `frontend/src/components/dashboard/calendar-page.tsx:796` | `calendar.date` | second-string-arg | Data * | Date * | Data * |
| 14 | `frontend/src/components/dashboard/calendar-page.tsx:525` | `calendar.day_view` | second-string-arg | Dita | Day | Dita |
| 15 | `frontend/src/components/dashboard/calendar-page.tsx:427` | `calendar.delete_confirm` | second-string-arg | A jeni i sigurt që dëshironi të fshini këtë takim? | Are you sure you want to delete this appointment? | A jeni i sigurt që dëshironi të fshini këtë takim? |
| 16 | `frontend/src/components/dashboard/calendar-page.tsx:435` | `calendar.delete_error` | second-string-arg | Dështoi fshirja e takimit | Failed to delete appointment | Dështoi fshirja e takimit |
| 17 | `frontend/src/components/dashboard/calendar-page.tsx:426` | `calendar.delete_title` | second-string-arg | Fshi Takimin | Delete Appointment | Fshi Takimin |
| 18 | `frontend/src/components/dashboard/calendar-page.tsx:880` | `calendar.details_title` | second-string-arg | Detajet e Takimit | Appointment Details | Detajet e Takimit |
| 19 | `frontend/src/components/dashboard/calendar-page.tsx:777` | `calendar.doctor_label` | second-string-arg | Mjeku * | Doctor * | Mjeku * |
| 20 | `frontend/src/components/dashboard/calendar-page.tsx:819` | `calendar.duration` | second-string-arg | Kohëzgjatja * | Duration * | Kohëzgjatja * |
| 21 | `frontend/src/components/dashboard/calendar-page.tsx:479` | `calendar.fri` | second-string-arg | Pre | Fri | Pre |
| 22 | `frontend/src/components/dashboard/calendar-page.tsx:479` | `calendar.mon` | second-string-arg | Hën | Mon | Hën |
| 23 | `frontend/src/components/dashboard/calendar-page.tsx:517` | `calendar.month_view` | second-string-arg | Muaji | Month | Muaji |
| 24 | `frontend/src/components/dashboard/calendar-page.tsx:617` | `calendar.next_month` | second-string-arg | Muaji i ardhshëm | Next month | Muaji i ardhshëm |
| 25 | `frontend/src/components/dashboard/calendar-page.tsx:682` | `calendar.no_appointments_day` | second-string-arg | Nuk ka takime të planifikuara për këtë ditë. | No appointments scheduled for this day. | Nuk ka takime të planifikuara për këtë ditë. |
| 26 | `frontend/src/components/dashboard/calendar-page.tsx:842` | `calendar.notes` | second-string-arg | Shënime Shtesë | Additional Notes | Shënime Shtesë |
| 27 | `frontend/src/components/dashboard/calendar-page.tsx:759` | `calendar.patient_label` | second-string-arg | Pacienti * | Patient * | Pacienti * |
| 28 | `frontend/src/components/dashboard/calendar-page.tsx:604` | `calendar.prev_month` | second-string-arg | Muaji i mëparshëm | Previous month | Muaji i mëparshëm |
| 29 | `frontend/src/components/dashboard/calendar-page.tsx:830` | `calendar.reason` | second-string-arg | Arsyeja | Reason | Arsyeja |
| 30 | `frontend/src/components/dashboard/calendar-page.tsx:913` | `calendar.reason_label` | second-string-arg | ARSYEJA | REASON | ARSYEJA |
| 31 | `frontend/src/components/dashboard/calendar-page.tsx:936` | `calendar.reschedule` | second-string-arg | Riplanifiko | Reschedule | Riplanifiko |
| 32 | `frontend/src/components/dashboard/calendar-page.tsx:1016` | `calendar.reschedule_btn` | second-string-arg | Riplanifiko | Reschedule | Riplanifiko |
| 33 | `frontend/src/components/dashboard/calendar-page.tsx:303` | `calendar.reschedule_error` | second-string-arg | Dështoi riplanifikimi | Failed to reschedule | Dështoi riplanifikimi |
| 34 | `frontend/src/components/dashboard/calendar-page.tsx:418` | `calendar.reschedule_error` | second-string-arg | Dështoi riplanifikimi | Failed to reschedule | Dështoi riplanifikimi |
| 35 | `frontend/src/components/dashboard/calendar-page.tsx:300` | `calendar.reschedule_success` | second-string-arg | Takimi u riplanifikua me sukses | Appointment rescheduled successfully | Takimi u riplanifikua me sukses |
| 36 | `frontend/src/components/dashboard/calendar-page.tsx:412` | `calendar.reschedule_success` | second-string-arg | Takimi u riplanifikua me sukses | Appointment rescheduled successfully | Takimi u riplanifikua me sukses |
| 37 | `frontend/src/components/dashboard/calendar-page.tsx:958` | `calendar.reschedule_title` | second-string-arg | Riplanifiko Takimin | Reschedule Appointment | Riplanifiko Takimin |
| 38 | `frontend/src/components/dashboard/calendar-page.tsx:479` | `calendar.sat` | second-string-arg | Sht | Sat | Sht |
| 39 | `frontend/src/components/dashboard/calendar-page.tsx:785` | `calendar.select_doctor` | second-string-arg | -- Zgjidh Mjekun -- | -- Select Doctor -- | -- Zgjidh Mjekun -- |
| 40 | `frontend/src/components/dashboard/calendar-page.tsx:767` | `calendar.select_patient` | second-string-arg | -- Zgjidh Pacientin -- | -- Select Patient -- | -- Zgjidh Pacientin -- |
| 41 | `frontend/src/components/dashboard/calendar-page.tsx:348` | `calendar.status_update_error` | second-string-arg | Dështoi përditësimi i statusit | Failed to update status | Dështoi përditësimi i statusit |
| 42 | `frontend/src/components/dashboard/calendar-page.tsx:344` | `calendar.status_updated` | second-string-arg | Statusi i takimit u përditësua | Appointment status updated | Statusi i takimit u përditësua |
| 43 | `frontend/src/components/dashboard/calendar-page.tsx:479` | `calendar.sun` | second-string-arg | Die | Sun | Die |
| 44 | `frontend/src/components/dashboard/calendar-page.tsx:479` | `calendar.thu` | second-string-arg | Enj | Thu | Enj |
| 45 | `frontend/src/components/dashboard/calendar-page.tsx:806` | `calendar.time` | second-string-arg | Koha * | Time * | Koha * |
| 46 | `frontend/src/components/dashboard/calendar-page.tsx:489` | `calendar.title` | second-string-arg | Kalendari i Takimeve | Appointment Scheduler | Kalendari i Takimeve |
| 47 | `frontend/src/components/dashboard/calendar-page.tsx:479` | `calendar.tue` | second-string-arg | Mar | Tue | Mar |
| 48 | `frontend/src/components/dashboard/calendar-page.tsx:479` | `calendar.wed` | second-string-arg | Mër | Wed | Mër |
| 49 | `frontend/src/components/dashboard/calendar-page.tsx:550` | `calendar.workflow_title` | second-string-arg | Rrjedha e Takimeve | Appointment Workflow | Rrjedha e Takimeve |
| 50 | `frontend/src/components/dashboard/not-found-page.tsx:26` | `common.back_to_dashboard` | second-string-arg | Kthehu në Panel | Back to Dashboard | Kthehu në Panel |
| 51 | `frontend/src/components/dashboard/calendar-page.tsx:858` | `common.cancel` | second-string-arg | Anulo | Cancel | Anulo |
| 52 | `frontend/src/components/dashboard/calendar-page.tsx:1008` | `common.cancel` | second-string-arg | Anulo | Cancel | Anulo |
| 53 | `frontend/src/components/dashboard/calendar-page.tsx:944` | `common.close` | second-string-arg | Mbyll | Close | Mbyll |
| 54 | `frontend/src/components/dashboard/error-boundary.tsx:26` | `common.error_occurred` | second-string-arg | Diçka shkoi keq | Something went wrong | Diçka shkoi keq |
| 55 | `frontend/src/components/dashboard/not-found-page.tsx:19` | `common.not_found_desc` | second-string-arg | Faqja që kërkoni nuk ekziston ose është zhvendosur. | The page you're looking for doesn't exist or has been moved. | Faqja që kërkoni nuk ekziston ose është zhvendosur. |
| 56 | `frontend/src/components/dashboard/not-found-page.tsx:17` | `common.page_not_found` | second-string-arg | Faqja nuk u gjet | Page not found | Faqja nuk u gjet |
| 57 | `frontend/src/app/dashboard/settings/branding/page.tsx:187` | `common.saved` | second-string-arg | U ruajt | Saved | U ruajt |
| 58 | `frontend/src/app/dashboard/settings/branding/page.tsx:228` | `common.saved` | second-string-arg | U ruajt | Saved | U ruajt |
| 59 | `frontend/src/app/dashboard/settings/branding/page.tsx:245` | `common.saved` | second-string-arg | U ruajt | Saved | U ruajt |
| 60 | `frontend/src/app/dashboard/settings/page.tsx:233` | `common.saved` | second-string-arg | U ruajt | Saved | U ruajt |
| 61 | `frontend/src/app/dashboard/settings/page.tsx:254` | `common.saved` | second-string-arg | U ruajt | Saved | U ruajt |
| 62 | `frontend/src/app/dashboard/settings/page.tsx:331` | `common.saved` | second-string-arg | U ruajt | Saved | U ruajt |
| 63 | `frontend/src/app/dashboard/settings/branding/page.tsx:251` | `common.saving` | second-string-arg | Duke ruajtur... | Saving... | Duke ruajtur... |
| 64 | `frontend/src/app/dashboard/settings/page.tsx:337` | `common.saving` | second-string-arg | Duke ruajtur... | Saving... | Duke ruajtur... |
| 65 | `frontend/src/components/dashboard/calendar-page.tsx:612` | `common.today` | second-string-arg | Sot | Today | Sot |
| 66 | `frontend/src/components/dashboard/error-boundary.tsx:35` | `common.try_again` | second-string-arg | Provo përsëri | Try again | Provo përsëri |
| 67 | `frontend/src/components/dashboard/error-boundary.tsx:28` | `common.unexpected_error` | second-string-arg | Ndodhi një gabim i papritur. | An unexpected error occurred. | Ndodhi një gabim i papritur. |
| 68 | `frontend/src/app/contact/page.tsx:238` | `contact.inquiry_demo` | second-string-arg | Kërkesë për demo | Demo Request | Kërkesë për demo |
| 69 | `frontend/src/app/contact/page.tsx:237` | `contact.inquiry_general` | second-string-arg | Pyetje e përgjithshme | General Question | Pyetje e përgjithshme |
| 70 | `frontend/src/app/contact/page.tsx:241` | `contact.inquiry_partnership` | second-string-arg | Partneritet | Partnership | Partneritet |
| 71 | `frontend/src/app/contact/page.tsx:240` | `contact.inquiry_pricing` | second-string-arg | Informacion mbi çmimet | Pricing Information | Informacion mbi çmimet |
| 72 | `frontend/src/app/contact/page.tsx:239` | `contact.inquiry_support` | second-string-arg | Mbështetje teknike | Technical Support | Mbështetje teknike |
| 73 | `frontend/src/app/page.tsx:499` | `landing.demo_appointment_confirmed` | second-string-arg | Takimi i konfirmuar | Appointment confirmed | Takimi i konfirmuar |
| 74 | `frontend/src/app/page.tsx:508` | `landing.demo_lab_results` | second-string-arg | Rezultatet e laboratorit gati | Lab results ready | Rezultatet e laboratorit gati |
| 75 | `frontend/src/app/page.tsx:490` | `landing.demo_new_prescription` | second-string-arg | Recetë e re krijuar | New prescription created | Recetë e re krijuar |
| 76 | `frontend/src/app/page.tsx:426` | `landing.no_credit_card` | second-string-arg | Pa kartë krediti | No credit card required | Pa kartë krediti |
| 77 | `frontend/src/components/dashboard/prescription-audit-modal.tsx:93` | `prescriptions.audit_failed` | second-string-arg | Dështoi ngarkimi i historikut | Failed to load history | Dështoi ngarkimi i historikut |
| 78 | `frontend/src/components/dashboard/edit-prescription-modal.tsx:257` | `prescriptions.cancel` | second-string-arg | Anulo | Cancel | Anulo |
| 79 | `frontend/src/components/dashboard/prescription-audit-modal.tsx:184` | `prescriptions.changed_by` | second-string-arg | Ndryshuar nga | Changed by | Ndryshuar nga |
| 80 | `frontend/src/components/dashboard/prescription-audit-modal.tsx:177` | `prescriptions.date` | second-string-arg | Data | Date | Data |
| 81 | `frontend/src/components/dashboard/edit-prescription-modal.tsx:232` | `prescriptions.duration_placeholder` | second-string-arg | Kohëzgjatja (ditë) | Duration (days) | Kohëzgjatja (ditë) |
| 82 | `frontend/src/components/dashboard/edit-prescription-modal.tsx:124` | `prescriptions.edit_success` | second-string-arg | Recetë u përditësua me sukses | Prescription updated successfully | Recetë u përditësua me sukses |
| 83 | `frontend/src/components/dashboard/edit-prescription-modal.tsx:94` | `prescriptions.finalized_readonly` | second-string-arg | Kjo recetë është nënshkruar dhe nuk mund të ndryshohet. Krijoni një recetë të re për korrigjim. | This prescription is signed and cannot be changed. Create a new prescription to correct it. | Kjo recetë është nënshkruar dhe nuk mund të ndryshohet. Krijoni një recetë të re për korrigjim. |
| 84 | `frontend/src/components/dashboard/edit-prescription-modal.tsx:158` | `prescriptions.finalized_readonly_notice` | second-string-arg | Kjo recetë është nënshkruar dhe nuk mund të ndryshohet — është regjistrim mjekësor ligjor. Për korrigjime, krijoni nj... | This prescription is signed and cannot be changed — it is a legal medical record. For corrections, create a new presc... | Kjo recetë është nënshkruar dhe nuk mund të ndryshohet — është regjistrim mjekësor ligjor. Për korrigjime, krijoni nj... |
| 85 | `frontend/src/app/dashboard/prescriptions/page.tsx:267` | `prescriptions.history` | second-string-arg | Historiku | History | Historiku |
| 86 | `frontend/src/components/dashboard/edit-prescription-modal.tsx:66` | `prescriptions.load_failed` | second-string-arg | Dështoi ngarkimi i recetës | Failed to load prescription | Dështoi ngarkimi i recetës |
| 87 | `frontend/src/components/dashboard/edit-prescription-modal.tsx:211` | `prescriptions.medication_name_placeholder` | second-string-arg | Emri i medikamentit | Medication name | Emri i medikamentit |
| 88 | `frontend/src/components/dashboard/prescription-audit-modal.tsx:204` | `prescriptions.new_value` | second-string-arg | E re | New | E re |
| 89 | `frontend/src/components/dashboard/prescription-audit-modal.tsx:198` | `prescriptions.old_value` | second-string-arg | Vjetër | Old | Vjetër |
| 90 | `frontend/src/components/dashboard/edit-prescription-modal.tsx:266` | `prescriptions.save_changes` | second-string-arg | Ruaj Ndryshimet | Save Changes | Ruaj Ndryshimet |
| 91 | `frontend/src/components/dashboard/recall-page.tsx:152` | `recall.avg_days` | second-string-arg | Mesatarja e ditëve | Avg Days Since | Mesatarja e ditëve |
| 92 | `frontend/src/components/dashboard/recall-page.tsx:181` | `recall.channel_both` | second-string-arg | SMS + Njoftim | SMS + In-App | SMS + Njoftim |
| 93 | `frontend/src/components/dashboard/recall-page.tsx:179` | `recall.channel_in_app` | second-string-arg | Njoftim në aplikacion | In-App Notification | Njoftim në aplikacion |
| 94 | `frontend/src/components/dashboard/recall-page.tsx:293` | `recall.col_contact` | second-string-arg | Kontakti | Contact | Kontakti |
| 95 | `frontend/src/components/dashboard/recall-page.tsx:292` | `recall.col_days` | second-string-arg | Ditë nga vizita | Days Since | Ditë nga vizita |
| 96 | `frontend/src/components/dashboard/recall-page.tsx:290` | `recall.col_doctor` | second-string-arg | Doktori | Doctor | Doktori |
| 97 | `frontend/src/components/dashboard/recall-page.tsx:291` | `recall.col_last_visit` | second-string-arg | Vizita e fundit | Last Visit | Vizita e fundit |
| 98 | `frontend/src/components/dashboard/recall-page.tsx:289` | `recall.col_patient` | second-string-arg | Pacienti | Patient | Pacienti |
| 99 | `frontend/src/components/dashboard/recall-page.tsx:327` | `recall.days` | second-string-arg | ditë | days | ditë |
| 100 | `frontend/src/components/dashboard/recall-page.tsx:261` | `recall.deselect_all` | second-string-arg | Çzgjidh të gjithë | Deselect All | Çzgjidh të gjithë |
| 101 | `frontend/src/components/dashboard/recall-page.tsx:253` | `recall.due_list` | second-string-arg | Lista e pacientëve për rikujtim | Patients Due for Recall | Lista e pacientëve për rikujtim |
| 102 | `frontend/src/components/dashboard/recall-page.tsx:171` | `recall.eyebrow` | second-string-arg | Menaxhimi i rikujtave | Recall Management | Menaxhimi i rikujtave |
| 103 | `frontend/src/components/dashboard/recall-page.tsx:241` | `recall.failed_count` | second-string-arg | Të dështuara: {{n}} | Failed: {{n}} | Të dështuara: {{n}} |
| 104 | `frontend/src/components/dashboard/recall-page.tsx:66` | `recall.fetch_failed` | second-string-arg | Ndodhi një gabim gjatë marrjes së pacientëve. | An error occurred while fetching patients. | Ndodhi një gabim gjatë marrjes së pacientëve. |
| 105 | `frontend/src/components/dashboard/recall-page.tsx:360` | `recall.footer_info` | second-string-arg | Pacientët shfaqen kur kanë kaluar më shumë se {{days}} ditë nga vizita e fundit e përfunduar. Pragu mund të konfiguro... | Patients are shown when they have passed {{days}} days since their last completed appointment. The threshold can be c... | Pacientët shfaqen kur kanë kaluar më shumë se {{days}} ditë nga vizita e fundit e përfunduar. Pragu mund të konfiguro... |
| 106 | `frontend/src/components/dashboard/recall-page.tsx:228` | `recall.last_result` | second-string-arg | Rezultati i fundit | Last Result | Rezultati i fundit |
| 107 | `frontend/src/components/dashboard/recall-page.tsx:274` | `recall.no_patients` | second-string-arg | Nuk ka pacientë për rikujtim në këtë moment. | No patients due for recall at this time. | Nuk ka pacientë për rikujtim në këtë moment. |
| 108 | `frontend/src/components/dashboard/recall-page.tsx:262` | `recall.select_all` | second-string-arg | Zgjidh të gjithë | Select All | Zgjidh të gjithë |
| 109 | `frontend/src/components/dashboard/recall-page.tsx:99` | `recall.select_at_least` | second-string-arg | Ju lutemi zgjidhni të paktën një pacient. | Please select at least one patient. | Ju lutemi zgjidhni të paktën një pacient. |
| 110 | `frontend/src/components/dashboard/recall-page.tsx:159` | `recall.selected` | second-string-arg | Të zgjedhur | Selected | Të zgjedhur |
| 111 | `frontend/src/components/dashboard/recall-page.tsx:130` | `recall.send_failed` | second-string-arg | Dërgimi i rikujtave dështoi. | Failed to send reminders. | Dërgimi i rikujtave dështoi. |
| 112 | `frontend/src/components/dashboard/recall-page.tsx:196` | `recall.send_reminders` | second-string-arg | Dërgo Rikujtaret | Send Reminders | Dërgo Rikujtaret |
| 113 | `frontend/src/components/dashboard/recall-page.tsx:118` | `recall.send_success` | second-string-arg | {{count}} rikujtesa u dërgua me sukses. | {{count}} reminder(s) sent successfully. | {{count}} rikujtesa u dërgua me sukses. |
| 114 | `frontend/src/components/dashboard/recall-page.tsx:191` | `recall.sending` | second-string-arg | Duke dërguar... | Sending... | Duke dërguar... |
| 115 | `frontend/src/components/dashboard/recall-page.tsx:236` | `recall.sent_count` | second-string-arg | Të dërguara: {{n}} | Sent: {{n}} | Të dërguara: {{n}} |
| 116 | `frontend/src/components/dashboard/recall-page.tsx:170` | `recall.subtitle` | second-string-arg | Pacientë që kanë kaluar afatin e kontrollit të fundit dhe duhen kujtuar. | Patients who have passed their last check-up threshold and need to be reminded. | Pacientë që kanë kaluar afatin e kontrollit të fundit dhe duhen kujtuar. |
| 117 | `frontend/src/components/dashboard/recall-page.tsx:169` | `recall.title` | second-string-arg | Rikujtim Pacientësh | Patient Recall | Rikujtim Pacientësh |
| 118 | `frontend/src/components/dashboard/recall-page.tsx:145` | `recall.total_due` | second-string-arg | Pacientë për rikujtim | Patients Due | Pacientë për rikujtim |
| 119 | `frontend/src/app/(auth)/register/page.tsx:295` | `register.no_plans` | second-string-arg | Nuk ka plane të disponueshme | No plans available | Nuk ka plane të disponueshme |
| 120 | `frontend/src/app/dashboard/settings/branding/page.tsx:215` | `settings.branding.pdf_footer_placeholder` | second-string-arg | p.sh. 'Faleminderit që zgjodhët Klinikën Jonë' | e.g. 'Thank you for choosing Our Clinic' | p.sh. 'Faleminderit që zgjodhët Klinikën Jonë' |
| 121 | `frontend/src/app/dashboard/settings/branding/page.tsx:208` | `settings.branding.pdf_header_placeholder` | second-string-arg | p.sh. 'Klinika Jonë — Tiranë' | e.g. 'Our Clinic — Tirana' | p.sh. 'Klinika Jonë — Tiranë' |
| 122 | `frontend/src/app/dashboard/settings/branding/page.tsx:81` | `settings.branding.pdf_saved` | second-string-arg | Cilësimet e PDF u ruajtën | PDF settings saved | Cilësimet e PDF u ruajtën |
| 123 | `frontend/src/app/dashboard/settings/branding/page.tsx:66` | `settings.branding.save_failed` | second-string-arg | Ruajtja dështoi | Failed to save | Ruajtja dështoi |
| 124 | `frontend/src/app/dashboard/settings/branding/page.tsx:83` | `settings.branding.save_failed` | second-string-arg | Ruajtja dështoi | Failed to save | Ruajtja dështoi |
| 125 | `frontend/src/app/dashboard/settings/branding/page.tsx:223` | `settings.branding.save_pdf` | second-string-arg | Ruaj Cilësimet e PDF | Save PDF Settings | Ruaj Cilësimet e PDF |
| 126 | `frontend/src/app/dashboard/settings/branding/page.tsx:182` | `settings.branding.save_visuals` | second-string-arg | Ruaj Cilësimet Vizuale | Save Visual Settings | Ruaj Cilësimet Vizuale |
| 127 | `frontend/src/app/dashboard/settings/branding/page.tsx:64` | `settings.branding.visuals_saved` | second-string-arg | Cilësimet vizuale u ruajtën | Visual settings saved | Cilësimet vizuale u ruajtën |
| 128 | `frontend/src/app/dashboard/settings/page.tsx:184` | `settings.save_failed` | second-string-arg | Ruajtja dështoi | Failed to save | Ruajtja dështoi |

## MATCH_BOTH (13)

Fallback equals both bundle values - harmless today, but the literal
is still a drift risk if the bundle value is ever edited.

| # | Site | Key | Pattern | Fallback | en value | sq value |
|---|---|---|---|---|---|---|
| 1 | `frontend/src/app/admin/blog/[id]/edit/page.tsx:145` | `admin.blog.slug` | second-string-arg | Slug | Slug | Slug |
| 2 | `frontend/src/app/admin/blog/new/page.tsx:118` | `admin.blog.slug` | second-string-arg | Slug | Slug | Slug |
| 3 | `frontend/src/app/admin/help/[id]/edit/page.tsx:136` | `admin.help.slug` | second-string-arg | Slug | Slug | Slug |
| 4 | `frontend/src/app/admin/help/new/page.tsx:118` | `admin.help.slug` | second-string-arg | Slug | Slug | Slug |
| 5 | `frontend/src/components/dashboard/layout.tsx:370` | `common.lang_en` | second-string-arg | English | English | English |
| 6 | `frontend/src/components/dashboard/layout.tsx:395` | `common.lang_en` | second-string-arg | English | English | English |
| 7 | `frontend/src/components/dashboard/layout.tsx:370` | `common.lang_sq` | second-string-arg | Shqip | Shqip | Shqip |
| 8 | `frontend/src/components/dashboard/layout.tsx:384` | `common.lang_sq` | second-string-arg | Shqip | Shqip | Shqip |
| 9 | `frontend/src/app/dashboard/inventory/page.tsx:779` | `inventory.sku` | second-string-arg | SKU | SKU | SKU |
| 10 | `frontend/src/app/dashboard/inventory/page.tsx:905` | `inventory.sku` | second-string-arg | SKU | SKU | SKU |
| 11 | `frontend/src/app/dashboard/inventory/page.tsx:489` | `inventory.th_sku` | second-string-arg | SKU | SKU | SKU |
| 12 | `frontend/src/components/dashboard/recall-page.tsx:180` | `recall.channel_sms` | second-string-arg | SMS | SMS | SMS |
| 13 | `frontend/src/components/dashboard/recall-page.tsx:232` | `recall.total_processed` | second-string-arg | Total: {{n}} | Total: {{n}} | Total: {{n}} |

## Method and limitations

- Bundles are flattened by dot-joining nested object keys; arrays are leaves.
  A non-string bundle value (array) can never equal a string fallback and
  is reported under DIFFERS.
- Only string-literal keys in t() calls are resolved; dynamic template and
  expression keys cannot be checked statically (see scripts/check-i18n.mjs).
- The lexer is duplicated from scripts/check-i18n.mjs (that file exports
  nothing and runs main() on import), extended to capture fallback VALUES
  and to decode string escapes so comparisons are exact.
- When a call carries more than one fallback pattern (e.g. a second
  argument AND a || literal), the first pattern in the order above is
  classified; the record counts the extra patterns.
- Single namespace (`common`, defaultNS) per `frontend/src/lib/i18n.ts`.

