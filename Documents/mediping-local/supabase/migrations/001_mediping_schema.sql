-- ============================================================================
-- MediPing Local: Medicine Master Catalogue & Availability Request Network
-- Supabase PostgreSQL Schema + Row Level Security + Integrity Triggers
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. Profiles & Verified Pharmacies (Existing MediPing Local Core)
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text not null,
  phone text,
  role text not null default 'customer' check (role in ('customer', 'pharmacist', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.pharmacies (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  license_number text not null unique,
  address text not null,
  locality text,
  city text not null,
  latitude double precision not null,
  longitude double precision not null,
  phone text not null,
  opening_hours text not null default '08:00 AM - 10:00 PM',
  verification_status text not null default 'pending' check (verification_status in ('pending', 'verified', 'rejected')),
  verified_at timestamptz,
  verified_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 2. Medicine Master Catalogue Tables
-- ----------------------------------------------------------------------------
create table if not exists public.medicine_data_sources (
  id uuid primary key default gen_random_uuid(),
  source_name text not null unique,
  source_type text not null check (source_type in ('authorized_api', 'licensed_provider', 'manufacturer_info', 'admin_reviewed', 'demo')),
  authority_or_provider text not null,
  api_endpoint text,
  is_ai_generated boolean not null default false,
  last_synced_at timestamptz,
  created_at timestamptz not null default now(),
  -- Section F: Never use AI-generated ingredient information as verified medicine data
  constraint chk_non_ai_verified_sources check (
    not (is_ai_generated = true and source_type in ('authorized_api', 'licensed_provider', 'manufacturer_info', 'admin_reviewed'))
  )
);

create table if not exists public.medicines (
  id uuid primary key default gen_random_uuid(),
  catalogue_code text not null unique,
  generic_name text not null,
  dosage_form text not null,
  release_type text not null,
  is_combination boolean not null default false,
  combination_ingredients_summary text,
  strength_display text not null,
  identity_fingerprint text not null,
  data_source_id uuid not null references public.medicine_data_sources(id),
  source_record_ref text,
  verification_status text not null default 'pending_review' check (verification_status in ('verified', 'pending_review', 'demo')),
  last_verified_at timestamptz,
  verified_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_medicines_generic on public.medicines using gin (to_tsvector('english', generic_name));
create index if not exists idx_medicines_fingerprint on public.medicines (identity_fingerprint);
create index if not exists idx_medicines_status on public.medicines (verification_status);

create table if not exists public.medicine_ingredients (
  id uuid primary key default gen_random_uuid(),
  medicine_id uuid not null references public.medicines(id) on delete cascade,
  active_ingredient text not null,
  strength_value numeric not null check (strength_value > 0),
  strength_unit text not null,
  salt_form text,
  ingredient_order int not null default 1,
  created_at timestamptz not null default now(),
  unique (medicine_id, active_ingredient, strength_value, strength_unit)
);

create index if not exists idx_medicine_ingredients_med on public.medicine_ingredients (medicine_id);

create table if not exists public.medicine_brands (
  id uuid primary key default gen_random_uuid(),
  medicine_id uuid not null references public.medicines(id) on delete cascade,
  brand_name text not null,
  manufacturer text not null,
  pack_size text,
  gtin_or_ndc text,
  is_primary_brand boolean not null default false,
  data_source_id uuid not null references public.medicine_data_sources(id),
  verification_status text not null default 'pending_review' check (verification_status in ('verified', 'pending_review', 'demo')),
  last_verified_at timestamptz,
  created_at timestamptz not null default now(),
  unique (medicine_id, brand_name, manufacturer)
);

create index if not exists idx_medicine_brands_name on public.medicine_brands using gin (to_tsvector('english', brand_name));
create index if not exists idx_medicine_brands_med on public.medicine_brands (medicine_id);

-- ----------------------------------------------------------------------------
-- 3. Missing Medicine Reports (Customer -> Admin Review)
-- ----------------------------------------------------------------------------
create table if not exists public.medicine_reports (
  id uuid primary key default gen_random_uuid(),
  reported_by uuid not null references public.profiles(id) on delete cascade,
  customer_name text not null,
  entered_name text not null,
  entered_generic_name text,
  entered_brand_name text,
  entered_strength text,
  entered_dosage_form text,
  entered_release_type text,
  entered_manufacturer text,
  additional_notes text,
  status text not null default 'pending_review' check (status in ('pending_review', 'approved_added', 'rejected')),
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  review_source_note text,
  linked_medicine_id uuid references public.medicines(id),
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 4. Private Customer Search Activity (NEVER exposed to pharmacies)
-- ----------------------------------------------------------------------------
create table if not exists public.customer_search_logs (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles(id) on delete cascade,
  search_query text not null,
  matched_count int not null default 0,
  selected_medicine_id uuid references public.medicines(id) on delete set null,
  selected_brand_id uuid references public.medicine_brands(id) on delete set null,
  searched_at timestamptz not null default now()
);

create index if not exists idx_search_logs_customer on public.customer_search_logs (customer_id, searched_at desc);

-- ----------------------------------------------------------------------------
-- 5. Availability Request Network Tables
-- ----------------------------------------------------------------------------
create table if not exists public.availability_requests (
  id uuid primary key default gen_random_uuid(),
  request_code text not null unique,
  customer_id uuid not null references public.profiles(id) on delete cascade,
  customer_name text not null,
  medicine_id uuid not null references public.medicines(id),
  medicine_brand_id uuid references public.medicine_brands(id),
  requested_medicine_name text not null,
  brand_preference text not null check (brand_preference in ('exact_brand_only', 'any_brand_acceptable', 'preferred_brand_others_shown')),
  preferred_brand_name text,
  strength_display text not null,
  dosage_form text not null,
  release_type text not null,
  quantity_requested int not null default 1 check (quantity_requested > 0),
  customer_notes text,
  search_latitude double precision,
  search_longitude double precision,
  status text not null default 'open' check (status in ('open', 'partially_responded', 'completed', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_avail_req_customer on public.availability_requests (customer_id, created_at desc);

create table if not exists public.request_targets (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.availability_requests(id) on delete cascade,
  pharmacy_id uuid not null references public.pharmacies(id) on delete cascade,
  target_status text not null default 'pending' check (target_status in ('pending', 'viewed', 'replied', 'expired')),
  composition_revealed boolean not null default false,
  composition_revealed_at timestamptz,
  sent_at timestamptz not null default now(),
  viewed_at timestamptz,
  unique (request_id, pharmacy_id)
);

create index if not exists idx_req_targets_pharmacy on public.request_targets (pharmacy_id, sent_at desc);

create table if not exists public.availability_replies (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.availability_requests(id) on delete cascade,
  target_id uuid not null references public.request_targets(id) on delete cascade,
  pharmacy_id uuid not null references public.pharmacies(id) on delete cascade,
  responder_user_id uuid not null references public.profiles(id),
  availability_status text not null check (availability_status in ('in_stock', 'limited_stock', 'out_of_stock', 'order_available')),
  matched_brand_id uuid references public.medicine_brands(id),
  matched_brand_name text,
  price_estimate numeric(10, 2),
  stock_quantity int,
  pharmacy_notes text,
  expires_at timestamptz not null default (now() + interval '6 hours'),
  replied_at timestamptz not null default now(),
  unique (target_id)
);

-- ----------------------------------------------------------------------------
-- 6. Integrity & Safety Triggers (Sections A, C, F)
-- ----------------------------------------------------------------------------
create or replace function public.enforce_verified_medicine_source()
returns trigger
language plpgsql
as $$
declare
  v_source_type text;
  v_is_ai boolean;
begin
  select source_type, is_ai_generated
  into v_source_type, v_is_ai
  from public.medicine_data_sources
  where id = new.data_source_id;

  if new.verification_status = 'verified' then
    if v_is_ai = true or v_source_type = 'demo' then
      raise exception 'Verified medicine records cannot originate from AI-generated or demo sources.';
    end if;
    if new.last_verified_at is null then
      new.last_verified_at := now();
    end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_medicines_verified_source on public.medicines;
create trigger trg_medicines_verified_source
before insert or update on public.medicines
for each row execute function public.enforce_verified_medicine_source();

create or replace function public.enforce_reply_brand_preference()
returns trigger
language plpgsql
as $$
declare
  v_pref text;
  v_req_brand_id uuid;
  v_req_med_id uuid;
  v_reply_med_id uuid;
  v_pharm_status text;
begin
  select verification_status into v_pharm_status
  from public.pharmacies where id = new.pharmacy_id;

  if v_pharm_status <> 'verified' then
    raise exception 'Only verified pharmacies may submit availability replies.';
  end if;

  select brand_preference, medicine_brand_id, medicine_id
  into v_pref, v_req_brand_id, v_req_med_id
  from public.availability_requests where id = new.request_id;

  if new.matched_brand_id is not null then
    select medicine_id into v_reply_med_id
    from public.medicine_brands where id = new.matched_brand_id;

    if v_reply_med_id <> v_req_med_id then
      raise exception 'Cannot substitute a brand with a different medicine ID / composition / strength / dosage form / release type.';
    end if;

    if v_pref = 'exact_brand_only' and v_req_brand_id is not null and new.matched_brand_id <> v_req_brand_id then
      raise exception 'Customer selected Exact Brand Only; automatic or manual brand substitution is prohibited.';
    end if;
  end if;

  update public.request_targets
  set target_status = 'replied'
  where id = new.target_id;

  return new;
end;
$$;

drop trigger if exists trg_reply_brand_preference on public.availability_replies;
create trigger trg_reply_brand_preference
before insert or update on public.availability_replies
for each row execute function public.enforce_reply_brand_preference();

-- ----------------------------------------------------------------------------
-- 7. Helper Functions for Row Level Security
-- ----------------------------------------------------------------------------
create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select role = 'admin' from public.profiles where id = auth.uid()), false);
$$;

create or replace function public.is_verified_pharmacy_owner(p_pharmacy_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.pharmacies
    where id = p_pharmacy_id
      and owner_id = auth.uid()
      and verification_status = 'verified'
  );
$$;

-- ----------------------------------------------------------------------------
-- 8. Row Level Security Policies (Section H & Privacy Rules)
-- ----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.pharmacies enable row level security;
alter table public.medicine_data_sources enable row level security;
alter table public.medicines enable row level security;
alter table public.medicine_ingredients enable row level security;
alter table public.medicine_brands enable row level security;
alter table public.medicine_reports enable row level security;
alter table public.customer_search_logs enable row level security;
alter table public.availability_requests enable row level security;
alter table public.request_targets enable row level security;
alter table public.availability_replies enable row level security;

-- Profiles
drop policy if exists "profiles_select_own_or_admin" on public.profiles;
create policy "profiles_select_own_or_admin" on public.profiles
  for select using (id = auth.uid() or public.is_admin());
drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles
  for insert with check (id = auth.uid());
drop policy if exists "profiles_update_own_or_admin" on public.profiles;
create policy "profiles_update_own_or_admin" on public.profiles
  for update using (id = auth.uid() or public.is_admin());

-- Pharmacies
drop policy if exists "pharmacies_select_verified_or_owner_or_admin" on public.pharmacies;
create policy "pharmacies_select_verified_or_owner_or_admin" on public.pharmacies
  for select using (
    verification_status = 'verified'
    or owner_id = auth.uid()
    or public.is_admin()
  );
drop policy if exists "pharmacies_insert_pharmacist" on public.pharmacies;
create policy "pharmacies_insert_pharmacist" on public.pharmacies
  for insert with check (owner_id = auth.uid() and public.current_user_role() in ('pharmacist', 'admin'));
drop policy if exists "pharmacies_update_owner_or_admin" on public.pharmacies;
create policy "pharmacies_update_owner_or_admin" on public.pharmacies
  for update using (owner_id = auth.uid() or public.is_admin());

-- Medicine Master Catalogue (read-all, admin-write only)
drop policy if exists "sources_read_all" on public.medicine_data_sources;
create policy "sources_read_all" on public.medicine_data_sources for select using (true);
drop policy if exists "sources_admin_write" on public.medicine_data_sources;
create policy "sources_admin_write" on public.medicine_data_sources for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "medicines_read_all" on public.medicines;
create policy "medicines_read_all" on public.medicines for select using (true);
drop policy if exists "medicines_admin_write" on public.medicines;
create policy "medicines_admin_write" on public.medicines for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "ingredients_read_all" on public.medicine_ingredients;
create policy "ingredients_read_all" on public.medicine_ingredients for select using (true);
drop policy if exists "ingredients_admin_write" on public.medicine_ingredients;
create policy "ingredients_admin_write" on public.medicine_ingredients for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "brands_read_all" on public.medicine_brands;
create policy "brands_read_all" on public.medicine_brands for select using (true);
drop policy if exists "brands_admin_write" on public.medicine_brands;
create policy "brands_admin_write" on public.medicine_brands for all using (public.is_admin()) with check (public.is_admin());

-- Missing Medicine Reports
drop policy if exists "reports_select_own_or_admin" on public.medicine_reports;
create policy "reports_select_own_or_admin" on public.medicine_reports
  for select using (reported_by = auth.uid() or public.is_admin());
drop policy if exists "reports_insert_customer" on public.medicine_reports;
create policy "reports_insert_customer" on public.medicine_reports
  for insert with check (reported_by = auth.uid());
drop policy if exists "reports_admin_update" on public.medicine_reports;
create policy "reports_admin_update" on public.medicine_reports
  for update using (public.is_admin());

-- Customer Search Logs: STRICTLY private to customer (never visible to pharmacies!)
drop policy if exists "search_logs_select_own_only" on public.customer_search_logs;
create policy "search_logs_select_own_only" on public.customer_search_logs
  for select using (customer_id = auth.uid());
drop policy if exists "search_logs_insert_own_only" on public.customer_search_logs;
create policy "search_logs_insert_own_only" on public.customer_search_logs
  for insert with check (customer_id = auth.uid());
drop policy if exists "search_logs_delete_own_only" on public.customer_search_logs;
create policy "search_logs_delete_own_only" on public.customer_search_logs
  for delete using (customer_id = auth.uid());

-- Availability Requests
drop policy if exists "requests_select_customer_targeted_pharmacy_or_admin" on public.availability_requests;
create policy "requests_select_customer_targeted_pharmacy_or_admin" on public.availability_requests
  for select using (
    customer_id = auth.uid()
    or public.is_admin()
    or exists (
      select 1 from public.request_targets rt
      join public.pharmacies p on p.id = rt.pharmacy_id
      where rt.request_id = availability_requests.id
        and p.owner_id = auth.uid()
        and p.verification_status = 'verified'
    )
  );
drop policy if exists "requests_insert_customer" on public.availability_requests;
create policy "requests_insert_customer" on public.availability_requests
  for insert with check (customer_id = auth.uid());
drop policy if exists "requests_update_customer_or_admin" on public.availability_requests;
create policy "requests_update_customer_or_admin" on public.availability_requests
  for update using (customer_id = auth.uid() or public.is_admin());

-- Request Targets
drop policy if exists "targets_select_customer_pharmacy_or_admin" on public.request_targets;
create policy "targets_select_customer_pharmacy_or_admin" on public.request_targets
  for select using (
    public.is_admin()
    or exists (
      select 1 from public.availability_requests ar
      where ar.id = request_targets.request_id and ar.customer_id = auth.uid()
    )
    or public.is_verified_pharmacy_owner(pharmacy_id)
  );
drop policy if exists "targets_insert_by_request_owner" on public.request_targets;
create policy "targets_insert_by_request_owner" on public.request_targets
  for insert with check (
    exists (
      select 1 from public.availability_requests ar
      where ar.id = request_targets.request_id and ar.customer_id = auth.uid()
    )
    and exists (
      select 1 from public.pharmacies p
      where p.id = request_targets.pharmacy_id and p.verification_status = 'verified'
    )
  );
drop policy if exists "targets_update_by_verified_pharmacy" on public.request_targets;
create policy "targets_update_by_verified_pharmacy" on public.request_targets
  for update using (public.is_verified_pharmacy_owner(pharmacy_id) or public.is_admin());

-- Availability Replies
drop policy if exists "replies_select_customer_pharmacy_or_admin" on public.availability_replies;
create policy "replies_select_customer_pharmacy_or_admin" on public.availability_replies
  for select using (
    public.is_admin()
    or exists (
      select 1 from public.availability_requests ar
      where ar.id = availability_replies.request_id and ar.customer_id = auth.uid()
    )
    or public.is_verified_pharmacy_owner(pharmacy_id)
  );
drop policy if exists "replies_insert_by_verified_pharmacy" on public.availability_replies;
create policy "replies_insert_by_verified_pharmacy" on public.availability_replies
  for insert with check (
    responder_user_id = auth.uid()
    and public.is_verified_pharmacy_owner(pharmacy_id)
    and exists (
      select 1 from public.request_targets rt
      where rt.id = availability_replies.target_id
        and rt.request_id = availability_replies.request_id
        and rt.pharmacy_id = availability_replies.pharmacy_id
    )
  );
drop policy if exists "replies_update_by_verified_pharmacy" on public.availability_replies;
create policy "replies_update_by_verified_pharmacy" on public.availability_replies
  for update using (
    responder_user_id = auth.uid()
    and public.is_verified_pharmacy_owner(pharmacy_id)
  );
