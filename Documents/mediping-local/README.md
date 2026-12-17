# MediPing Local — Medicine Master Catalogue & Availability Request Network

MediPing Local integrates a **verified Medicine Master Catalogue and Search System** with local **Pharmacy Discovery (Google Maps)**, **Pharmacy Registration & Verification**, and the **Availability Request Network**.

## Implemented Modules (A–H)

- **A. Medicine Master Catalogue** (`supabase/migrations/001_mediping_schema.sql`, `src/data/seedData.ts`):
  - Centralized records with unique Medicine ID (`catalogue_code` + UUID), Generic name, Brand name(s), itemized Active ingredients & Individual strengths, Dosage form, Release type, Combination ingredients, Manufacturer, Data source, Verification status (`verified`, `pending_review`, `demo`), and Last verified date.
- **B. Customer Medicine Search** (`src/components/CustomerSearchPortal.tsx`, `src/lib/catalogueEngine.ts`):
  - Search by medicine name, generic name, or brand name without requiring medicine composition.
  - Displays Brand name, Generic name, Strength, Dosage form, Release type, Data Source, Verification Status, and Last Verified Date, with disambiguation when multiple matches exist.
- **C. Brand Preference** (`src/lib/catalogueEngine.ts`, `src/components/CustomerSearchPortal.tsx`):
  - Supports **Exact brand only**, **Any brand is acceptable**, and **Preferred brand, other brands also shown**.
  - Matches identities strictly by verified active ingredients, strengths, dosage form, release type, and combination ingredients without unsolicited substitutions.
- **D. Pharmacy Request Information** (`src/components/PharmacistDashboard.tsx`):
  - Sends selected catalogue Medicine ID and details to verified pharmacies.
  - Shows Medicine name, Brand preference, Strength, Dosage form, Release type, Request ID, Customer name, and Request timestamp.
  - Includes a separate **View Composition** button — composition is hidden until clicked.
- **E. Missing Medicine Handling** (`src/components/CustomerSearchPortal.tsx`, `src/components/AdminPortal.tsx`):
  - Shows a "No verified catalogue match found" message without guessing, lets customers report missing medicines, and queues them for Admin validation before adding to the verified catalogue.
- **F. Data Accuracy** (`001_mediping_schema.sql`, `src/lib/catalogueEngine.ts`):
  - Blocks AI-generated ingredient data from being stored as verified records (both in PostgreSQL constraints/triggers and TypeScript validation).
  - Distinguishes `Verified`, `Pending Review`, and `Demo` records across all views.
- **G. Customer Activity** (`src/components/CustomerActivityPage.tsx`):
  - Private customer Activity page with recent searches, search dates, submitted requests, request statuses, pharmacy responses, and a **Clear Activity** option.
  - Search histories (`customer_search_logs`) are strictly private via Supabase RLS and never exposed to pharmacies.
- **H. Backend** (`supabase/migrations/001_mediping_schema.sql`, `002_seed_catalogue.sql`):
  - Supabase PostgreSQL tables: `medicines`, `medicine_brands`, `medicine_ingredients`, `medicine_data_sources`, `medicine_reports`, `availability_requests`, `request_targets`, `availability_replies`, plus `profiles`, `pharmacies`, and `customer_search_logs` with Row Level Security and role-based access.

## Running Locally

```bash
npm install
npm test
npm run dev
```

Copy `.env.example` to `.env` to connect live Supabase PostgreSQL (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`) and Google Maps JavaScript API (`VITE_GOOGLE_MAPS_API_KEY`). Without `.env`, the app runs in **Local Demo Mode** using `localStorage` persistence and an interactive map fallback.
