-- ============================================================================
-- MediPing Local: Initial Verified & Demo Medicine Master Catalogue Seed
-- ============================================================================

insert into public.medicine_data_sources (id, source_name, source_type, authority_or_provider, api_endpoint, is_ai_generated, last_synced_at)
values
  ('11111111-1111-4111-8111-111111111101', 'CDSCO Approved Drug Formulary', 'authorized_api', 'Central Drugs Standard Control Organization', 'https://cdscoonline.gov.in/api/formulary', false, '2026-12-10T09:00:00Z'),
  ('11111111-1111-4111-8111-111111111102', 'DailyMed / FDA SPL API', 'authorized_api', 'U.S. National Library of Medicine', 'https://dailymed.nlm.nih.gov/dailymed/services/v2/spls.json', false, '2026-12-12T11:30:00Z'),
  ('11111111-1111-4111-8111-111111111103', 'CIMS / Medscape Licensed Reference', 'licensed_provider', 'MIMS / CIMS Drug Database', null, false, '2026-12-08T14:15:00Z'),
  ('11111111-1111-4111-8111-111111111104', 'Manufacturer Product Monograph', 'manufacturer_info', 'Registered Pharmaceutical Manufacturer', null, false, '2026-12-01T08:00:00Z'),
  ('11111111-1111-4111-8111-111111111105', 'Admin-Reviewed Pharmacy Submission', 'admin_reviewed', 'MediPing Clinical & Pharmacist Review Board', null, false, '2026-12-15T10:00:00Z'),
  ('11111111-1111-4111-8111-111111111106', 'Local Demo Catalogue (Sample Only)', 'demo', 'MediPing Sandbox Seed', null, false, '2026-12-01T00:00:00Z')
on conflict (source_name) do nothing;

-- Sample Verified & Demo Medicines (distinct strength / dosage form / release type per record)
insert into public.medicines (
  id, catalogue_code, generic_name, dosage_form, release_type, is_combination,
  combination_ingredients_summary, strength_display, identity_fingerprint,
  data_source_id, source_record_ref, verification_status, last_verified_at
) values
  (
    '22222222-2222-4222-8222-222222222201', 'MED-0001', 'Paracetamol', 'tablet', 'immediate_release', false,
    null, '500 mg', 'paracetamol:500:mg|tablet|immediate_release',
    '11111111-1111-4111-8111-111111111101', 'CDSCO-PCM-500-IR', 'verified', '2026-12-10T09:00:00Z'
  ),
  (
    '22222222-2222-4222-8222-222222222202', 'MED-0002', 'Paracetamol', 'tablet', 'immediate_release', false,
    null, '650 mg', 'paracetamol:650:mg|tablet|immediate_release',
    '11111111-1111-4111-8111-111111111101', 'CDSCO-PCM-650-IR', 'verified', '2026-12-10T09:00:00Z'
  ),
  (
    '22222222-2222-4222-8222-222222222203', 'MED-0003', 'Metformin Hydrochloride', 'tablet', 'immediate_release', false,
    null, '500 mg', 'metformin hydrochloride:500:mg|tablet|immediate_release',
    '11111111-1111-4111-8111-111111111102', 'SPL-MET-500-IR', 'verified', '2026-12-12T11:30:00Z'
  ),
  (
    '22222222-2222-4222-8222-222222222204', 'MED-0004', 'Metformin Hydrochloride', 'tablet', 'sustained_release', false,
    null, '500 mg', 'metformin hydrochloride:500:mg|tablet|sustained_release',
    '11111111-1111-4111-8111-111111111102', 'SPL-MET-500-SR', 'verified', '2026-12-12T11:30:00Z'
  ),
  (
    '22222222-2222-4222-8222-222222222205', 'MED-0005', 'Amoxicillin + Clavulanic Acid', 'tablet', 'immediate_release', true,
    'Amoxicillin 500 mg + Clavulanic Acid 125 mg', '500 mg / 125 mg',
    'amoxicillin:500:mg+clavulanic acid:125:mg|tablet|immediate_release',
    '11111111-1111-4111-8111-111111111103', 'CIMS-AMOXCLAV-625', 'verified', '2026-12-08T14:15:00Z'
  ),
  (
    '22222222-2222-4222-8222-222222222206', 'MED-0006', 'Telmisartan + Amlodipine', 'tablet', 'immediate_release', true,
    'Telmisartan 40 mg + Amlodipine 5 mg', '40 mg / 5 mg',
    'amlodipine:5:mg+telmisartan:40:mg|tablet|immediate_release',
    '11111111-1111-4111-8111-111111111104', 'MFG-TELAML-40-5', 'verified', '2026-12-01T08:00:00Z'
  ),
  (
    '22222222-2222-4222-8222-222222222207', 'MED-0007', 'Pantoprazole + Domperidone', 'capsule', 'sustained_release', true,
    'Pantoprazole 40 mg + Domperidone 30 mg (SR)', '40 mg / 30 mg',
    'domperidone:30:mg+pantoprazole:40:mg|capsule|sustained_release',
    '11111111-1111-4111-8111-111111111103', 'CIMS-PANDOM-40-30', 'verified', '2026-12-08T14:15:00Z'
  ),
  (
    '22222222-2222-4222-8222-222222222208', 'MED-0008', 'Azithromycin', 'tablet', 'immediate_release', false,
    null, '500 mg', 'azithromycin:500:mg|tablet|immediate_release',
    '11111111-1111-4111-8111-111111111101', 'CDSCO-AZM-500', 'verified', '2026-12-10T09:00:00Z'
  ),
  (
    '22222222-2222-4222-8222-222222222209', 'MED-0009', 'Atorvastatin', 'tablet', 'immediate_release', false,
    null, '20 mg', 'atorvastatin:20:mg|tablet|immediate_release',
    '11111111-1111-4111-8111-111111111102', 'SPL-ATOR-20', 'verified', '2026-12-12T11:30:00Z'
  ),
  (
    '22222222-2222-4222-8222-222222222210', 'MED-0010', 'Paracetamol', 'suspension', 'immediate_release', false,
    null, '250 mg / 5 mL', 'paracetamol:250:mg/5ml|suspension|immediate_release',
    '11111111-1111-4111-8111-111111111106', 'DEMO-PCM-SUSP-250', 'demo', '2026-12-01T00:00:00Z'
  )
on conflict (catalogue_code) do nothing;

insert into public.medicine_ingredients (medicine_id, active_ingredient, strength_value, strength_unit, salt_form, ingredient_order)
values
  ('22222222-2222-4222-8222-222222222201', 'Paracetamol', 500, 'mg', null, 1),
  ('22222222-2222-4222-8222-222222222202', 'Paracetamol', 650, 'mg', null, 1),
  ('22222222-2222-4222-8222-222222222203', 'Metformin', 500, 'mg', 'Hydrochloride', 1),
  ('22222222-2222-4222-8222-222222222204', 'Metformin', 500, 'mg', 'Hydrochloride', 1),
  ('22222222-2222-4222-8222-222222222205', 'Amoxicillin', 500, 'mg', 'Trihydrate', 1),
  ('22222222-2222-4222-8222-222222222205', 'Clavulanic Acid', 125, 'mg', 'Potassium Clavulanate', 2),
  ('22222222-2222-4222-8222-222222222206', 'Telmisartan', 40, 'mg', null, 1),
  ('22222222-2222-4222-8222-222222222206', 'Amlodipine', 5, 'mg', 'Besylate', 2),
  ('22222222-2222-4222-8222-222222222207', 'Pantoprazole', 40, 'mg', 'Sodium', 1),
  ('22222222-2222-4222-8222-222222222207', 'Domperidone', 30, 'mg', null, 2),
  ('22222222-2222-4222-8222-222222222208', 'Azithromycin', 500, 'mg', 'Dihydrate', 1),
  ('22222222-2222-4222-8222-222222222209', 'Atorvastatin', 20, 'mg', 'Calcium', 1),
  ('22222222-2222-4222-8222-222222222210', 'Paracetamol', 250, 'mg/5mL', null, 1)
on conflict do nothing;

insert into public.medicine_brands (medicine_id, brand_name, manufacturer, pack_size, is_primary_brand, data_source_id, verification_status, last_verified_at)
values
  ('22222222-2222-4222-8222-222222222201', 'Crocin Advance 500', 'Haleon (GSK Consumer Healthcare)', '15 Tablets', true, '11111111-1111-4111-8111-111111111101', 'verified', '2026-12-10T09:00:00Z'),
  ('22222222-2222-4222-8222-222222222201', 'Calpol 500', 'GlaxoSmithKline Pharmaceuticals', '15 Tablets', false, '11111111-1111-4111-8111-111111111101', 'verified', '2026-12-10T09:00:00Z'),
  ('22222222-2222-4222-8222-222222222202', 'Dolo 650', 'Micro Labs Ltd', '15 Tablets', true, '11111111-1111-4111-8111-111111111101', 'verified', '2026-12-10T09:00:00Z'),
  ('22222222-2222-4222-8222-222222222202', 'Calpol 650', 'GlaxoSmithKline Pharmaceuticals', '15 Tablets', false, '11111111-1111-4111-8111-111111111101', 'verified', '2026-12-10T09:00:00Z'),
  ('22222222-2222-4222-8222-222222222203', 'Glycomet 500', 'USV Private Limited', '20 Tablets', true, '11111111-1111-4111-8111-111111111102', 'verified', '2026-12-12T11:30:00Z'),
  ('22222222-2222-4222-8222-222222222204', 'Glycomet-SR 500', 'USV Private Limited', '20 Tablets', true, '11111111-1111-4111-8111-111111111102', 'verified', '2026-12-12T11:30:00Z'),
  ('22222222-2222-4222-8222-222222222204', 'Cetapin XR 500', 'Sanofi India', '15 Tablets', false, '11111111-1111-4111-8111-111111111102', 'verified', '2026-12-12T11:30:00Z'),
  ('22222222-2222-4222-8222-222222222205', 'Augmentin 625 Duo', 'GlaxoSmithKline Pharmaceuticals', '10 Tablets', true, '11111111-1111-4111-8111-111111111103', 'verified', '2026-12-08T14:15:00Z'),
  ('22222222-2222-4222-8222-222222222205', 'Moxikind-CV 625', 'Mankind Pharma', '10 Tablets', false, '11111111-1111-4111-8111-111111111103', 'verified', '2026-12-08T14:15:00Z'),
  ('22222222-2222-4222-8222-222222222206', 'Telma-AM', 'Glenmark Pharmaceuticals', '15 Tablets', true, '11111111-1111-4111-8111-111111111104', 'verified', '2026-12-01T08:00:00Z'),
  ('22222222-2222-4222-8222-222222222206', 'Tazloc-AM', 'USV Private Limited', '15 Tablets', false, '11111111-1111-4111-8111-111111111104', 'verified', '2026-12-01T08:00:00Z'),
  ('22222222-2222-4222-8222-222222222207', 'Pan-D', 'Alkem Laboratories', '15 Capsules', true, '11111111-1111-4111-8111-111111111103', 'verified', '2026-12-08T14:15:00Z'),
  ('22222222-2222-4222-8222-222222222207', 'Pantocid DSR', 'Sun Pharmaceutical Industries', '15 Capsules', false, '11111111-1111-4111-8111-111111111103', 'verified', '2026-12-08T14:15:00Z'),
  ('22222222-2222-4222-8222-222222222208', 'Azithral 500', 'Alembic Pharmaceuticals', '5 Tablets', true, '11111111-1111-4111-8111-111111111101', 'verified', '2026-12-10T09:00:00Z'),
  ('22222222-2222-4222-8222-222222222208', 'Azee 500', 'Cipla Ltd', '5 Tablets', false, '11111111-1111-4111-8111-111111111101', 'verified', '2026-12-10T09:00:00Z'),
  ('22222222-2222-4222-8222-222222222209', 'Atorva 20', 'Zydus Cadila', '15 Tablets', true, '11111111-1111-4111-8111-111111111102', 'verified', '2026-12-12T11:30:00Z'),
  ('22222222-2222-4222-8222-222222222209', 'Lipitor 20', 'Pfizer / Viatris', '10 Tablets', false, '11111111-1111-4111-8111-111111111102', 'verified', '2026-12-12T11:30:00Z'),
  ('22222222-2222-4222-8222-222222222210', 'Calpol 250 Suspension (Demo)', 'GlaxoSmithKline Pharmaceuticals', '60 mL Bottle', true, '11111111-1111-4111-8111-111111111106', 'demo', '2026-12-01T00:00:00Z')
on conflict do nothing;
