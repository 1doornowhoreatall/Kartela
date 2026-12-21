# i18n fallback inventory - Kartela.al (Phase 0, 2026-12)

- Generated: 2026-12-21T09:16:30.511Z by `scripts/check-i18n-fallbacks.mjs`
- Bundles: `frontend/public/locales/en/common.json` (1687 keys), `frontend/public/locales/sq/common.json` (1687 keys)
- Files scanned: 215 (.ts/.tsx under `frontend/src`); 1 file(s) contain fallback-carrying t() calls
- Static t() calls: 1904 total, 139 carrying an inline fallback
- Scope: static t() calls with an inline fallback literal (second string
  argument, defaultValue option, or || literal). Dynamic/expression keys
  are out of scope; see scripts/check-i18n.mjs for the full call census.
- This is a REPORT, not a gate: the script always exits 0.

## Summary

| Classification | Count | Meaning |
|---|---|---|
| **DIFFERS** | **21** | fallback differs from the bundle value(s) - latent bug class: UI shows one string, translators edit another |
| KEY_MISSING | 0 | key not in the bundle(s) - the fallback masks a missing key at runtime |
| MATCH_EN | 118 | fallback equals the en value (sq value differs, or key missing in sq) |
| MATCH_SQ | 0 | fallback equals the sq value (en value differs, or key missing in en) |
| MATCH_BOTH | 0 | fallback equals both en and sq values (harmless duplicate) |
| **Total fallback-carrying calls** | **139** | |

Fallback pattern breakdown:

| Pattern | Count |
|---|
| Second string argument t(key, "fallback") | 139 |
| Options object t(key, { defaultValue: "..." }) | 0 |
| Or-literal t(key) || "fallback") | 0 |

## DIFFERS - actionable (21)

The key resolves in at least one bundle, but the inline fallback text
differs from the resolved bundle value(s). Where the key exists in the
bundle the fallback is dead code that can drift; review each row and
either remove the fallback or align it. Where the key exists in only
one bundle the fallback also masks a parity gap.

| # | Site | Key | Pattern | Fallback | en value | sq value |
|---|---|---|---|---|---|---|
| 1 | `frontend/src/components/dashboard/page.tsx:191` | `common.loading_statistics` | second-string-arg | Loading dashboard statistics... | Loading statistics... | Duke ngarkuar statistikat... |
| 2 | `frontend/src/components/dashboard/page.tsx:257` | `dashboard.active_in_clinic` | second-string-arg | Total active records | Active in clinic | Aktive në klinikë |
| 3 | `frontend/src/components/dashboard/page.tsx:1058` | `dashboard.analytics_overview` | second-string-arg | Performance Analytics | Analytics Overview | Përmbledhje Analitike |
| 4 | `frontend/src/components/dashboard/page.tsx:1059` | `dashboard.analytics_subtitle` | second-string-arg | Visual breakdown of metrics and activities | Today's operational metrics | Metrikat operative të ditës |
| 5 | `frontend/src/components/dashboard/page.tsx:603` | `dashboard.appointments_list` | second-string-arg | Today's Appointments | TODAY'S APPOINTMENT LIST | LISTA E TAKIMEVE SOT |
| 6 | `frontend/src/components/dashboard/page.tsx:606` | `dashboard.clinic_queue_subtitle` | second-string-arg | Patients scheduled for today | Clinic queue and statuses | Radha klinike dhe statuset |
| 7 | `frontend/src/components/dashboard/page.tsx:266` | `dashboard.completed_count` | second-string-arg | Completed: {{count}} | {{count}} completed | {{count}} të kryera |
| 8 | `frontend/src/components/dashboard/page.tsx:296` | `dashboard.completed_count` | second-string-arg | Completed: {{count}} | {{count}} completed | {{count}} të kryera |
| 9 | `frontend/src/components/dashboard/page.tsx:335` | `dashboard.completed_count` | second-string-arg | Completed: {{count}} | {{count}} completed | {{count}} të kryera |
| 10 | `frontend/src/components/dashboard/page.tsx:365` | `dashboard.completed_count` | second-string-arg | Completed: {{count}} | {{count}} completed | {{count}} të kryera |
| 11 | `frontend/src/components/dashboard/page.tsx:828` | `dashboard.date` | second-string-arg | Issued Date | Ordered Date | Data e Porosisë |
| 12 | `frontend/src/components/dashboard/page.tsx:655` | `dashboard.default_reason` | second-string-arg | Routine Checkup | Clinical consultation | Konsultim klinik |
| 13 | `frontend/src/components/dashboard/page.tsx:168` | `dashboard.load_error` | second-string-arg | Failed to load dashboard data. | Failed to load dashboard statistics | Ngarkimi i statistikave dështoi |
| 14 | `frontend/src/components/dashboard/page.tsx:275` | `dashboard.needs_followup` | second-string-arg | Pending collections | Needs follow-up | Për ndjekje |
| 15 | `frontend/src/components/dashboard/page.tsx:1036` | `dashboard.no_activity` | second-string-arg | No recent logs. | No recent activity yet. | Ende pa aktivitet. |
| 16 | `frontend/src/components/dashboard/page.tsx:671` | `dashboard.no_appointments` | second-string-arg | No appointments scheduled | No appointments scheduled for today. | Nuk ka takime për sot. |
| 17 | `frontend/src/components/dashboard/page.tsx:672` | `dashboard.no_appointments_desc` | second-string-arg | There are no appointments today. | New appointments will appear here. | Takimet e reja do të shfaqen këtu. |
| 18 | `frontend/src/components/dashboard/page.tsx:284` | `dashboard.pending` | second-string-arg | Awaiting test results | Pending | Në pritje |
| 19 | `frontend/src/components/dashboard/page.tsx:281` | `dashboard.pending_labs` | second-string-arg | Pending Labs | Lab | Laboratori |
| 20 | `frontend/src/components/dashboard/page.tsx:211` | `dashboard.quick_prescribe` | second-string-arg | New Prescription | Prescribe | Recetë |
| 21 | `frontend/src/components/dashboard/page.tsx:613` | `dashboard.view_all` | second-string-arg | View Calendar | View All | Shiko të Gjitha |

## KEY_MISSING (0)

None - every fallback-carrying key resolves in at least one bundle.

## MATCH_EN (118)

Fallback equals the en value. In the Albanian-first UI these render
the fallback (English) whenever the sq lookup misses; where the key
exists in sq with a different value the fallback is redundant.

| # | Site | Key | Pattern | Fallback | en value | sq value |
|---|---|---|---|---|---|---|
| 1 | `frontend/src/components/dashboard/page.tsx:518` | `common.refresh` | second-string-arg | Refresh | Refresh | Rifresko |
| 2 | `frontend/src/components/dashboard/page.tsx:518` | `common.refreshing` | second-string-arg | Refreshing... | Refreshing... | Duke rifreskuar... |
| 3 | `frontend/src/components/dashboard/page.tsx:533` | `common.retry` | second-string-arg | Retry | Retry | Provo përsëri |
| 4 | `frontend/src/components/dashboard/page.tsx:818` | `dashboard.accountant_invoices_subtitle` | second-string-arg | Latest financial statements generated | Latest financial statements generated | Pasqyrat financiare më të fundit të gjeneruara |
| 5 | `frontend/src/components/dashboard/page.tsx:702` | `dashboard.action` | second-string-arg | Action | Action | Veprim |
| 6 | `frontend/src/components/dashboard/page.tsx:772` | `dashboard.action` | second-string-arg | Action | Action | Veprim |
| 7 | `frontend/src/components/dashboard/page.tsx:350` | `dashboard.active_queue` | second-string-arg | Queue Length | Queue Length | Gjatësia e Radhës |
| 8 | `frontend/src/components/dashboard/page.tsx:830` | `dashboard.amount` | second-string-arg | Amount | Amount | Shuma |
| 9 | `frontend/src/components/dashboard/page.tsx:263` | `dashboard.appointments_today` | second-string-arg | Appointments Today | Appointments Today | Takimet Sot |
| 10 | `frontend/src/components/dashboard/page.tsx:332` | `dashboard.appointments_today` | second-string-arg | Appointments Today | Appointments Today | Takimet Sot |
| 11 | `frontend/src/components/dashboard/page.tsx:362` | `dashboard.appointments_today` | second-string-arg | Appointments Today | Appointments Today | Takimet Sot |
| 12 | `frontend/src/components/dashboard/page.tsx:1073` | `dashboard.appointments_trend` | second-string-arg | Appointments Trend | Appointments Trend | Tendenca e takimeve |
| 13 | `frontend/src/components/dashboard/page.tsx:374` | `dashboard.awaiting_care` | second-string-arg | Awaiting doctor | Awaiting doctor | Në pritje të mjekut |
| 14 | `frontend/src/components/dashboard/page.tsx:434` | `dashboard.cashflow_today` | second-string-arg | Total receipts today | Total receipts today | Arkëtime gjithsej sot |
| 15 | `frontend/src/components/dashboard/page.tsx:371` | `dashboard.checkins_today` | second-string-arg | Checked-in Today | Checked-in Today | Check-in Sot |
| 16 | `frontend/src/components/dashboard/page.tsx:479` | `dashboard.completed_labs` | second-string-arg | My Lab Results | My Lab Results | Rezultatet e Mia Laboratorike |
| 17 | `frontend/src/components/dashboard/page.tsx:410` | `dashboard.completed_today` | second-string-arg | Completed Today | Completed Today | Përfunduar Sot |
| 18 | `frontend/src/components/dashboard/page.tsx:768` | `dashboard.date` | second-string-arg | Ordered Date | Ordered Date | Data e Porosisë |
| 19 | `frontend/src/components/dashboard/page.tsx:700` | `dashboard.doctor` | second-string-arg | Assigned Doctor | Assigned Doctor | Mjeku i Caktuar |
| 20 | `frontend/src/components/dashboard/page.tsx:383` | `dashboard.future_bookings` | second-string-arg | Future appointments booked | Future appointments booked | Takime të ardhshme të rezervuara |
| 21 | `frontend/src/components/dashboard/page.tsx:755` | `dashboard.lab_orders_queue` | second-string-arg | Pending Lab Orders | Pending Lab Orders | Porosi Laboratori në Pritje |
| 22 | `frontend/src/components/dashboard/page.tsx:758` | `dashboard.lab_queue_subtitle` | second-string-arg | Samples waiting to be processed | Samples waiting to be processed | Mostrat që presin për t'u përpunuar |
| 23 | `frontend/src/components/dashboard/page.tsx:1074` | `dashboard.last_30_days` | second-string-arg | Last 30 days | Last 30 days | 30 ditët e fundit |
| 24 | `frontend/src/components/dashboard/page.tsx:1082` | `dashboard.last_30_days` | second-string-arg | Last 30 days | Last 30 days | 30 ditët e fundit |
| 25 | `frontend/src/components/dashboard/page.tsx:1091` | `dashboard.last_30_days` | second-string-arg | Last 30 days | Last 30 days | 30 ditët e fundit |
| 26 | `frontend/src/components/dashboard/page.tsx:473` | `dashboard.medication_plans` | second-string-arg | Current medications | Current medications | Medikamente aktuale |
| 27 | `frontend/src/components/dashboard/page.tsx:440` | `dashboard.monthly_revenue` | second-string-arg | Monthly Revenue | Monthly Revenue | Të Ardhura Mujore |
| 28 | `frontend/src/components/dashboard/page.tsx:470` | `dashboard.my_active_prescriptions` | second-string-arg | Active Prescriptions | Active Prescriptions | Receta Aktive |
| 29 | `frontend/src/components/dashboard/page.tsx:293` | `dashboard.my_appointments_today` | second-string-arg | My Appointments Today | My Appointments Today | Takimet e Mia Sot |
| 30 | `frontend/src/components/dashboard/page.tsx:928` | `dashboard.my_lab_results` | second-string-arg | My Lab Results | My Lab Results | Rezultatet e Mia Laboratorike |
| 31 | `frontend/src/components/dashboard/page.tsx:302` | `dashboard.my_patients` | second-string-arg | My Patients | My Patients | Pacientët e Mi |
| 32 | `frontend/src/components/dashboard/page.tsx:898` | `dashboard.my_prescriptions` | second-string-arg | My Prescriptions | My Prescriptions | Recetat e Mia |
| 33 | `frontend/src/components/dashboard/page.tsx:482` | `dashboard.my_tests` | second-string-arg | Completed laboratory reports | Completed laboratory reports | Raporte laboratorike të përfunduara |
| 34 | `frontend/src/components/dashboard/page.tsx:871` | `dashboard.my_upcoming_appointments` | second-string-arg | My Upcoming Appointments | My Upcoming Appointments | Takimet e Mia të Ardhshme |
| 35 | `frontend/src/components/dashboard/page.tsx:425` | `dashboard.needs_collection` | second-string-arg | Invoiced amount pending | Invoiced amount pending | Shumë faturuar në pritje |
| 36 | `frontend/src/components/dashboard/page.tsx:1090` | `dashboard.new_patients_trend` | second-string-arg | New Patients | New Patients | Pacientë të rinj |
| 37 | `frontend/src/components/dashboard/page.tsx:858` | `dashboard.no_invoices` | second-string-arg | No invoices created | No invoices created | Nuk ka fatura të krijuara |
| 38 | `frontend/src/components/dashboard/page.tsx:801` | `dashboard.no_labs` | second-string-arg | No lab orders | No lab orders | Nuk ka porosi laboratori |
| 39 | `frontend/src/components/dashboard/page.tsx:802` | `dashboard.no_labs_desc` | second-string-arg | There are no pending lab tests. | There are no pending lab tests. | Nuk ka teste laboratorike në pritje. |
| 40 | `frontend/src/components/dashboard/page.tsx:947` | `dashboard.no_labs_results` | second-string-arg | No lab test history available | No lab test history available | Nuk ka histori testesh laboratorike |
| 41 | `frontend/src/components/dashboard/page.tsx:920` | `dashboard.no_prescriptions` | second-string-arg | No active prescription records | No active prescription records | Nuk ka regjistra recetash aktive |
| 42 | `frontend/src/components/dashboard/page.tsx:890` | `dashboard.no_upcoming_appts` | second-string-arg | No upcoming appointments scheduled | No upcoming appointments scheduled | Nuk ka takime të planifikuara |
| 43 | `frontend/src/components/dashboard/page.tsx:314` | `dashboard.notes_needed` | second-string-arg | Needs documentation | Needs documentation | Kërkon dokumentim |
| 44 | `frontend/src/components/dashboard/page.tsx:688` | `dashboard.nurse_queue_subtitle` | second-string-arg | Checked-in patients waiting for care | Checked-in patients waiting for care | Pacientët e regjistruar që presin për kujdes |
| 45 | `frontend/src/components/dashboard/page.tsx:272` | `dashboard.open_invoices` | second-string-arg | Open Invoices | Open Invoices | Fatura të Hapura |
| 46 | `frontend/src/components/dashboard/page.tsx:395` | `dashboard.ordered_and_collected` | second-string-arg | Ordered or Sample collected | Ordered or Sample collected | Porositur ose mostra e marrë |
| 47 | `frontend/src/components/dashboard/page.tsx:770` | `dashboard.ordered_by` | second-string-arg | Doctor | Doctor | Mjeku |
| 48 | `frontend/src/components/dashboard/page.tsx:422` | `dashboard.outstanding_balance` | second-string-arg | Outstanding Balance | Outstanding Balance | Balancë e Papaguar |
| 49 | `frontend/src/components/dashboard/page.tsx:449` | `dashboard.overdue_invoices` | second-string-arg | Overdue Invoices | Overdue Invoices | Fatura të Vonuara |
| 50 | `frontend/src/components/dashboard/page.tsx:431` | `dashboard.paid_today` | second-string-arg | Payments Received Today | Payments Received Today | Pagesa të Marra Sot |
| 51 | `frontend/src/components/dashboard/page.tsx:452` | `dashboard.past_due_date` | second-string-arg | Invoices past due date | Invoices past due date | Fatura pas afatit |
| 52 | `frontend/src/components/dashboard/page.tsx:623` | `dashboard.patient` | second-string-arg | Patient | Patient | Pacienti |
| 53 | `frontend/src/components/dashboard/page.tsx:699` | `dashboard.patient` | second-string-arg | Patient | Patient | Pacienti |
| 54 | `frontend/src/components/dashboard/page.tsx:769` | `dashboard.patient` | second-string-arg | Patient | Patient | Pacienti |
| 55 | `frontend/src/components/dashboard/page.tsx:829` | `dashboard.patient` | second-string-arg | Patient | Patient | Pacienti |
| 56 | `frontend/src/components/dashboard/page.tsx:1047` | `dashboard.patient_help_desc` | second-string-arg | Use this portal to review your appointments, prescriptions, and lab tests. For emergencies, please call emergency ser... | Use this portal to review your appointments, prescriptions, and lab tests. For emergencies, please call emergency ser... | Përdorni këtë portal për të shqyrtuar takimet, recetat dhe testet e laboratorit. Për emergjenca, ju lutemi telefononi... |
| 57 | `frontend/src/components/dashboard/page.tsx:1045` | `dashboard.patient_help_title` | second-string-arg | Your Health Record | Your Health Record | Regjistri Juaj Shëndetësor |
| 58 | `frontend/src/components/dashboard/page.tsx:685` | `dashboard.patient_queue` | second-string-arg | Triage & Patient Queue | Triage & Patient Queue | Triage & Radha e Pacientëve |
| 59 | `frontend/src/components/dashboard/page.tsx:254` | `dashboard.patients_active` | second-string-arg | Active Patients | Active Patients | Pacientë Aktivë |
| 60 | `frontend/src/components/dashboard/page.tsx:305` | `dashboard.patients_treated` | second-string-arg | Unique patients treated | Unique patients treated | Pacientë unikë të trajtuar |
| 61 | `frontend/src/components/dashboard/page.tsx:353` | `dashboard.patients_waiting` | second-string-arg | Waiting for triage/consult | Waiting for triage/consult | Në pritje për triage/konsultë |
| 62 | `frontend/src/components/dashboard/page.tsx:392` | `dashboard.pending_lab_orders` | second-string-arg | Pending Lab Orders | Pending Lab Orders | Porosi Laboratori në Pritje |
| 63 | `frontend/src/components/dashboard/page.tsx:311` | `dashboard.pending_soap` | second-string-arg | Pending SOAP Notes | Pending SOAP Notes | Shënime SOAP në Pritje |
| 64 | `frontend/src/components/dashboard/page.tsx:320` | `dashboard.prescriptions_created` | second-string-arg | Prescriptions Created | Prescriptions Created | Receta të Krijuara |
| 65 | `frontend/src/components/dashboard/page.tsx:996` | `dashboard.priority_empty` | second-string-arg | No urgent items | No urgent items | Nuk ka artikuj urgjentë |
| 66 | `frontend/src/components/dashboard/page.tsx:997` | `dashboard.priority_empty_desc` | second-string-arg | Your current queue is clear. | Your current queue is clear. | Radha juaj aktuale është e zbrazët. |
| 67 | `frontend/src/components/dashboard/page.tsx:961` | `dashboard.priority_queue` | second-string-arg | Priority Queue | Priority Queue | Radha e Përparësisë |
| 68 | `frontend/src/components/dashboard/page.tsx:962` | `dashboard.priority_queue_desc` | second-string-arg | Important items that need attention. | Important items that need attention. | Artikuj të rëndësishëm që kërkojnë vëmendje. |
| 69 | `frontend/src/components/dashboard/page.tsx:401` | `dashboard.processing_labs` | second-string-arg | Processing Labs | Processing Labs | Laboratorë në Proces |
| 70 | `frontend/src/components/dashboard/page.tsx:741` | `dashboard.queue_empty` | second-string-arg | Queue is empty | Queue is empty | Radha është e zbrazët |
| 71 | `frontend/src/components/dashboard/page.tsx:742` | `dashboard.queue_empty_desc` | second-string-arg | All checked-in patients have been seen. | All checked-in patients have been seen. | Të gjithë pacientët e regjistruar janë vizituar. |
| 72 | `frontend/src/components/dashboard/page.tsx:543` | `dashboard.quick_actions` | second-string-arg | Quick Actions | Quick Actions | Veprime të Shpejta |
| 73 | `frontend/src/components/dashboard/page.tsx:544` | `dashboard.quick_actions_desc` | second-string-arg | High-frequency tasks for your current role. | High-frequency tasks for your current role. | Detyra me frekuencë të lartë për rolin tuaj aktual. |
| 74 | `frontend/src/components/dashboard/page.tsx:218` | `dashboard.quick_appointments` | second-string-arg | View Schedule | View Schedule | Shiko Orarin |
| 75 | `frontend/src/components/dashboard/page.tsx:224` | `dashboard.quick_billing` | second-string-arg | Billing & Payments | Billing & Payments | Faturimi & Pagesat |
| 76 | `frontend/src/components/dashboard/page.tsx:238` | `dashboard.quick_book_appointment` | second-string-arg | Book Appointment | Book Appointment | Rezervo Takim |
| 77 | `frontend/src/components/dashboard/page.tsx:217` | `dashboard.quick_checkin_patient` | second-string-arg | Check-in Patient | Check-in Patient | Check-in Pacienti |
| 78 | `frontend/src/components/dashboard/page.tsx:233` | `dashboard.quick_create_invoice` | second-string-arg | Create Invoice | Create Invoice | Krijo Faturë |
| 79 | `frontend/src/components/dashboard/page.tsx:234` | `dashboard.quick_generate_report` | second-string-arg | Generate Report | Generate Report | Gjenero Raport |
| 80 | `frontend/src/components/dashboard/page.tsx:240` | `dashboard.quick_my_labs` | second-string-arg | My Lab Results | My Lab Results | Rezultatet e Mia Laboratorike |
| 81 | `frontend/src/components/dashboard/page.tsx:239` | `dashboard.quick_my_prescriptions` | second-string-arg | My Prescriptions | My Prescriptions | Recetat e Mia |
| 82 | `frontend/src/components/dashboard/page.tsx:203` | `dashboard.quick_new_appointment` | second-string-arg | New Appointment | New Appointment | Takim i Ri |
| 83 | `frontend/src/components/dashboard/page.tsx:222` | `dashboard.quick_new_appointment` | second-string-arg | New Appointment | New Appointment | Takim i Ri |
| 84 | `frontend/src/components/dashboard/page.tsx:205` | `dashboard.quick_new_invoice` | second-string-arg | New Invoice | New Invoice | Faturë e Re |
| 85 | `frontend/src/components/dashboard/page.tsx:202` | `dashboard.quick_new_patient` | second-string-arg | New Patient | New Patient | Pacient i Ri |
| 86 | `frontend/src/components/dashboard/page.tsx:209` | `dashboard.quick_new_patient` | second-string-arg | New Patient | New Patient | Pacient i Ri |
| 87 | `frontend/src/components/dashboard/page.tsx:210` | `dashboard.quick_new_soap` | second-string-arg | New SOAP Note | New SOAP Note | Shënim i Ri SOAP |
| 88 | `frontend/src/components/dashboard/page.tsx:228` | `dashboard.quick_pending_labs` | second-string-arg | Pending Labs | Pending Labs | Laboratorë në Pritje |
| 89 | `frontend/src/components/dashboard/page.tsx:204` | `dashboard.quick_prescribe` | second-string-arg | Prescribe | Prescribe | Recetë |
| 90 | `frontend/src/components/dashboard/page.tsx:216` | `dashboard.quick_record_vitals` | second-string-arg | Record Vitals | Record Vitals | Regjistro Shenjat Vitale |
| 91 | `frontend/src/components/dashboard/page.tsx:223` | `dashboard.quick_register_patient` | second-string-arg | Register Patient | Register Patient | Regjistro Pacient |
| 92 | `frontend/src/components/dashboard/page.tsx:212` | `dashboard.quick_telemedicine` | second-string-arg | Telemedicine | Telemedicine | Telemjekësia |
| 93 | `frontend/src/components/dashboard/page.tsx:229` | `dashboard.quick_update_results` | second-string-arg | Update Lab Results | Update Lab Results | Përditëso Rezultatet Laboratorike |
| 94 | `frontend/src/components/dashboard/page.tsx:624` | `dashboard.reason` | second-string-arg | Reason | Reason | Arsyeja |
| 95 | `frontend/src/components/dashboard/page.tsx:1005` | `dashboard.recent_activity` | second-string-arg | Recent Activity | Recent Activity | Aktiviteti i Fundit |
| 96 | `frontend/src/components/dashboard/page.tsx:815` | `dashboard.recent_invoices` | second-string-arg | Recent Invoices | Recent Invoices | Faturat e Fundit |
| 97 | `frontend/src/components/dashboard/page.tsx:413` | `dashboard.results_released` | second-string-arg | Released to clinic/patient | Released to clinic/patient | Lëshuar për klinikën/pacientin |
| 98 | `frontend/src/components/dashboard/page.tsx:443` | `dashboard.revenue_this_month` | second-string-arg | Month-to-date total | Month-to-date total | Totali i muajit deri tani |
| 99 | `frontend/src/components/dashboard/page.tsx:1081` | `dashboard.revenue_trend` | second-string-arg | Revenue Trend | Revenue Trend | Tendenca e të ardhurave |
| 100 | `frontend/src/components/dashboard/page.tsx:404` | `dashboard.running_tests` | second-string-arg | Currently analyzing | Currently analyzing | Aktualisht në analizë |
| 101 | `frontend/src/components/dashboard/page.tsx:464` | `dashboard.scheduled_visits` | second-string-arg | My upcoming clinic visits | My upcoming clinic visits | Vizitat e mia të ardhshme në klinikë |
| 102 | `frontend/src/components/dashboard/page.tsx:625` | `dashboard.status_lbl` | second-string-arg | Status | Status | Statusi |
| 103 | `frontend/src/components/dashboard/page.tsx:701` | `dashboard.status_lbl` | second-string-arg | Status | Status | Statusi |
| 104 | `frontend/src/components/dashboard/page.tsx:771` | `dashboard.status_lbl` | second-string-arg | Status | Status | Statusi |
| 105 | `frontend/src/components/dashboard/page.tsx:831` | `dashboard.status_lbl` | second-string-arg | Status | Status | Statusi |
| 106 | `frontend/src/components/dashboard/page.tsx:506` | `dashboard.team_member` | second-string-arg | Team member | Team member | Anëtar i ekipit |
| 107 | `frontend/src/components/dashboard/page.tsx:622` | `dashboard.time` | second-string-arg | Time | Time | Koha |
| 108 | `frontend/src/components/dashboard/page.tsx:698` | `dashboard.time` | second-string-arg | Time | Time | Koha |
| 109 | `frontend/src/components/dashboard/page.tsx:323` | `dashboard.total_prescribed` | second-string-arg | Total prescriptions issued | Total prescriptions issued | Receta të lëshuara gjithsej |
| 110 | `frontend/src/components/dashboard/page.tsx:730` | `dashboard.triage` | second-string-arg | Record Vitals | Record Vitals | Regjistro Shenjat Vitale |
| 111 | `frontend/src/components/dashboard/page.tsx:461` | `dashboard.upcoming_appointments` | second-string-arg | Upcoming Appointments | Upcoming Appointments | Takime të Ardhshme |
| 112 | `frontend/src/components/dashboard/page.tsx:380` | `dashboard.upcoming_schedule` | second-string-arg | Upcoming Schedule | Upcoming Schedule | Orari i Ardhshëm |
| 113 | `frontend/src/components/dashboard/page.tsx:791` | `dashboard.update_results` | second-string-arg | Upload Results | Upload Results | Ngarko Rezultatet |
| 114 | `frontend/src/components/dashboard/page.tsx:1010` | `dashboard.view_all` | second-string-arg | View All | View All | Shiko të Gjitha |
| 115 | `frontend/src/components/dashboard/page.tsx:914` | `dashboard.view_prescription` | second-string-arg | View Prescription | View Prescription | Shiko Recetën |
| 116 | `frontend/src/components/dashboard/page.tsx:344` | `dashboard.vitals_needed` | second-string-arg | Checked-in without vitals | Checked-in without vitals | Check-in pa shenja vitale |
| 117 | `frontend/src/components/dashboard/page.tsx:341` | `dashboard.vitals_pending` | second-string-arg | Vitals Pending | Vitals Pending | Shenja Vitale në Pritje |
| 118 | `frontend/src/components/dashboard/page.tsx:506` | `dashboard.welcome` | second-string-arg | Welcome | Welcome | Mirësevini |

## MATCH_SQ (0)

Fallback equals the sq value - consistent with the Albanian-first bundle.

None.

## MATCH_BOTH (0)

Fallback equals both bundle values - harmless today, but the literal
is still a drift risk if the bundle value is ever edited.

None.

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

