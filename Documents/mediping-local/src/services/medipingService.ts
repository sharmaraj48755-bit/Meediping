import {
  assertAuthoritativeDataSource,
  computeIdentityFingerprint,
  validatePharmacyReplySelection,
} from '../lib/catalogueEngine';
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient';
import {
  SEED_DATA_SOURCES,
  SEED_MEDICINES,
  SEED_PHARMACIES,
  SEED_PROFILES,
  SEED_REPLIES,
  SEED_REPORTS,
  SEED_REQUESTS,
  SEED_SEARCH_LOGS,
  SEED_TARGETS,
} from '../data/seedData';
import type {
  AvailabilityReply,
  AvailabilityRequest,
  AvailabilityStatus,
  BrandPreference,
  CustomerSearchLog,
  DosageForm,
  EnrichedMedicine,
  HydratedAvailabilityRequest,
  MedicineBrand,
  MedicineDataSource,
  MedicineIngredient,
  MissingMedicineReport,
  Pharmacy,
  PharmacyVerificationStatus,
  ReleaseType,
  RequestTarget,
  UserProfile,
  UserRole,
  VerificationStatus,
} from '../types/mediping';

const STORAGE_KEY = 'mediping_local_state_v1';
const ONBOARDING_STORAGE_KEY = 'mediping_onboarding_v1';

export interface OnboardingSessionState {
  customerOnboarded: boolean;
  activeCustomerId: string | null;
  pharmacyOnboarded: boolean;
  activePharmacyUserId: string | null;
}

const DEFAULT_ONBOARDING: OnboardingSessionState = {
  customerOnboarded: false,
  activeCustomerId: null,
  pharmacyOnboarded: false,
  activePharmacyUserId: null,
};

export function loadOnboardingState(): OnboardingSessionState {
  try {
    const raw = localStorage.getItem(ONBOARDING_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_ONBOARDING };
    const parsed = JSON.parse(raw) as Partial<OnboardingSessionState>;
    return {
      customerOnboarded: Boolean(parsed.customerOnboarded),
      activeCustomerId: parsed.activeCustomerId ?? null,
      pharmacyOnboarded: Boolean(parsed.pharmacyOnboarded),
      activePharmacyUserId: parsed.activePharmacyUserId ?? null,
    };
  } catch {
    return { ...DEFAULT_ONBOARDING };
  }
}

export function saveOnboardingState(next: OnboardingSessionState): void {
  try {
    localStorage.setItem(ONBOARDING_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors in restricted environments
  }
}

export interface MediPingLocalState {
  profiles: UserProfile[];
  pharmacies: Pharmacy[];
  dataSources: MedicineDataSource[];
  medicines: EnrichedMedicine[];
  reports: MissingMedicineReport[];
  searchLogs: CustomerSearchLog[];
  requests: AvailabilityRequest[];
  targets: RequestTarget[];
  replies: AvailabilityReply[];
}

function cloneSeedState(): MediPingLocalState {
  return structuredClone({
    profiles: SEED_PROFILES,
    pharmacies: SEED_PHARMACIES,
    dataSources: SEED_DATA_SOURCES,
    medicines: SEED_MEDICINES,
    reports: SEED_REPORTS,
    searchLogs: SEED_SEARCH_LOGS,
    requests: SEED_REQUESTS,
    targets: SEED_TARGETS,
    replies: SEED_REPLIES,
  });
}

export function loadState(): MediPingLocalState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = cloneSeedState();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    return JSON.parse(raw) as MediPingLocalState;
  } catch {
    return cloneSeedState();
  }
}

export function saveState(state: MediPingLocalState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in restricted environments
  }
}

export function resetDemoState(): MediPingLocalState {
  const fresh = cloneSeedState();
  saveState(fresh);
  saveOnboardingState({ ...DEFAULT_ONBOARDING });
  return fresh;
}

/**
 * Attempts to hydrate state from Supabase PostgreSQL if configured;
 * falls back seamlessly to local persistence when running without live Supabase keys.
 */
export async function syncFromSupabaseIfConfigured(): Promise<MediPingLocalState> {
  if (!isSupabaseConfigured || !supabase) {
    return loadState();
  }

  try {
    const [
      { data: sources },
      { data: meds },
      { data: ingredients },
      { data: brands },
      { data: pharmacies },
      { data: reports },
      { data: requests },
      { data: targets },
      { data: replies },
      { data: searchLogs },
      { data: profiles },
    ] = await Promise.all([
      supabase.from('medicine_data_sources').select('*'),
      supabase.from('medicines').select('*'),
      supabase.from('medicine_ingredients').select('*').order('ingredient_order'),
      supabase.from('medicine_brands').select('*'),
      supabase.from('pharmacies').select('*'),
      supabase.from('medicine_reports').select('*').order('created_at', { ascending: false }),
      supabase.from('availability_requests').select('*').order('created_at', { ascending: false }),
      supabase.from('request_targets').select('*'),
      supabase.from('availability_replies').select('*'),
      supabase.from('customer_search_logs').select('*').order('searched_at', { ascending: false }),
      supabase.from('profiles').select('*'),
    ]);

    if (!meds || meds.length === 0) {
      return loadState();
    }

    const sourceMap = new Map<string, MedicineDataSource>((sources ?? []).map((s) => [s.id, s]));
    const enrichedMeds: EnrichedMedicine[] = meds.map((m) => ({
      ...m,
      data_source: sourceMap.get(m.data_source_id) ?? SEED_DATA_SOURCES[0],
      ingredients: (ingredients ?? []).filter((ing) => ing.medicine_id === m.id),
      brands: (brands ?? []).filter((b) => b.medicine_id === m.id),
    }));

    const nextState: MediPingLocalState = {
      profiles: (profiles as UserProfile[] | null) ?? SEED_PROFILES,
      pharmacies: (pharmacies as Pharmacy[] | null) ?? SEED_PHARMACIES,
      dataSources: (sources as MedicineDataSource[] | null) ?? SEED_DATA_SOURCES,
      medicines: enrichedMeds,
      reports: (reports as MissingMedicineReport[] | null) ?? [],
      searchLogs: (searchLogs as CustomerSearchLog[] | null) ?? [],
      requests: (requests as AvailabilityRequest[] | null) ?? [],
      targets: (targets as RequestTarget[] | null) ?? [],
      replies: (replies as AvailabilityReply[] | null) ?? [],
    };
    saveState(nextState);
    return nextState;
  } catch {
    return loadState();
  }
}

export function hydrateRequests(state: MediPingLocalState): HydratedAvailabilityRequest[] {
  const medMap = new Map(state.medicines.map((m) => [m.id, m]));
  const pharmMap = new Map(state.pharmacies.map((p) => [p.id, p]));
  const brandMap = new Map<string, MedicineBrand>();
  for (const m of state.medicines) {
    for (const b of m.brands) brandMap.set(b.id, b);
  }

  return state.requests
    .map((req): HydratedAvailabilityRequest | null => {
      const medicine = medMap.get(req.medicine_id);
      if (!medicine) return null;
      const reqTargets = state.targets
        .filter((t) => t.request_id === req.id)
        .map((t) => {
          const pharmacy = pharmMap.get(t.pharmacy_id);
          if (!pharmacy) return null;
          const reply = state.replies.find((r) => r.target_id === t.id) ?? null;
          return { ...t, pharmacy, reply };
        })
        .filter((t): t is NonNullable<typeof t> => t !== null);

      return {
        ...req,
        medicine,
        selected_brand: req.medicine_brand_id ? brandMap.get(req.medicine_brand_id) ?? null : null,
        targets: reqTargets,
      };
    })
    .filter((r): r is HydratedAvailabilityRequest => r !== null)
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
}

export async function registerUserAccount(
  state: MediPingLocalState,
  input: {
    fullName: string;
    email: string;
    phone: string;
    role: UserRole;
    pharmacyDetails?: {
      name: string;
      licenseNumber: string;
      address: string;
      locality?: string;
      city: string;
      latitude: number;
      longitude: number;
      phone: string;
      openingHours: string;
    };
  }
): Promise<{ state: MediPingLocalState; user: UserProfile; pharmacy?: Pharmacy }> {
  const userId = `usr-${crypto.randomUUID().slice(0, 8)}`;
  const newUser: UserProfile = {
    id: userId,
    full_name: input.fullName.trim(),
    email: input.email.trim().toLowerCase(),
    phone: input.phone.trim(),
    role: input.role,
    created_at: new Date().toISOString(),
  };

  let newPharmacy: Pharmacy | undefined;
  if (input.role === 'pharmacist' && input.pharmacyDetails) {
    newPharmacy = {
      id: `pharm-${crypto.randomUUID().slice(0, 8)}`,
      owner_id: userId,
      name: input.pharmacyDetails.name.trim(),
      license_number: input.pharmacyDetails.licenseNumber.trim(),
      address: input.pharmacyDetails.address.trim(),
      locality: input.pharmacyDetails.locality?.trim() || null,
      city: input.pharmacyDetails.city.trim(),
      latitude: input.pharmacyDetails.latitude,
      longitude: input.pharmacyDetails.longitude,
      phone: input.pharmacyDetails.phone.trim() || input.phone.trim(),
      opening_hours: input.pharmacyDetails.openingHours.trim() || '08:00 AM - 10:00 PM',
      verification_status: 'pending',
      verified_at: null,
      verified_by: null,
      created_at: new Date().toISOString(),
    };
  }

  const nextState: MediPingLocalState = {
    ...state,
    profiles: [...state.profiles, newUser],
    pharmacies: newPharmacy ? [...state.pharmacies, newPharmacy] : state.pharmacies,
  };
  saveState(nextState);
  return { state: nextState, user: newUser, pharmacy: newPharmacy };
}

export function saveCustomerOnboardingProfile(
  state: MediPingLocalState,
  input: {
    existingUserId?: string | null;
    fullName: string;
    allergyIssues: string;
    hasNoAllergies: boolean;
  }
): { state: MediPingLocalState; user: UserProfile } {
  const cleanName = input.fullName.trim();
  const cleanAllergies = input.hasNoAllergies ? '' : input.allergyIssues.trim();

  const existing = input.existingUserId
    ? state.profiles.find((p) => p.id === input.existingUserId && p.role === 'customer')
    : undefined;

  let user: UserProfile;
  let profiles: UserProfile[];

  if (existing) {
    user = {
      ...existing,
      full_name: cleanName,
      allergy_issues: cleanAllergies,
      has_no_allergies: input.hasNoAllergies,
    };
    profiles = state.profiles.map((p) => (p.id === existing.id ? user : p));
  } else {
    user = {
      id: `usr-${crypto.randomUUID().slice(0, 8)}`,
      full_name: cleanName,
      email: `${cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '.') || 'customer'}@mediping.local`,
      role: 'customer',
      allergy_issues: cleanAllergies,
      has_no_allergies: input.hasNoAllergies,
      created_at: new Date().toISOString(),
    };
    profiles = [...state.profiles, user];
  }

  const nextState: MediPingLocalState = {
    ...state,
    profiles,
  };
  saveState(nextState);
  return { state: nextState, user };
}

export async function logCustomerSearch(
  state: MediPingLocalState,
  input: {
    customerId: string;
    query: string;
    matchedCount: number;
    selectedMedicineId?: string | null;
    selectedBrandId?: string | null;
    selectedLabel?: string | null;
  }
): Promise<MediPingLocalState> {
  const entry: CustomerSearchLog = {
    id: `slog-${crypto.randomUUID().slice(0, 8)}`,
    customer_id: input.customerId,
    search_query: input.query.trim(),
    matched_count: input.matchedCount,
    selected_medicine_id: input.selectedMedicineId ?? null,
    selected_brand_id: input.selectedBrandId ?? null,
    selected_label: input.selectedLabel ?? null,
    searched_at: new Date().toISOString(),
  };

  if (isSupabaseConfigured && supabase) {
    await supabase.from('customer_search_logs').insert({
      customer_id: entry.customer_id,
      search_query: entry.search_query,
      matched_count: entry.matched_count,
      selected_medicine_id: entry.selected_medicine_id,
      selected_brand_id: entry.selected_brand_id,
    });
  }

  const nextState: MediPingLocalState = {
    ...state,
    searchLogs: [entry, ...state.searchLogs],
  };
  saveState(nextState);
  return nextState;
}

export async function clearCustomerSearchActivity(
  state: MediPingLocalState,
  customerId: string
): Promise<MediPingLocalState> {
  if (isSupabaseConfigured && supabase) {
    await supabase.from('customer_search_logs').delete().eq('customer_id', customerId);
  }

  const nextState: MediPingLocalState = {
    ...state,
    searchLogs: state.searchLogs.filter((l) => l.customer_id !== customerId),
  };
  saveState(nextState);
  return nextState;
}

export async function submitAvailabilityRequest(
  state: MediPingLocalState,
  input: {
    customer: UserProfile;
    medicine: EnrichedMedicine;
    selectedBrand: MedicineBrand;
    brandPreference: BrandPreference;
    quantityRequested: number;
    customerNotes?: string;
    targetPharmacyIds: string[];
    searchLat?: number;
    searchLng?: number;
  }
): Promise<{ state: MediPingLocalState; request: AvailabilityRequest }> {
  const verifiedIds = new Set(
    state.pharmacies
      .filter((p) => p.verification_status === 'verified')
      .map((p) => p.id)
  );
  const validPharmacyIds = input.targetPharmacyIds.filter((id) => verifiedIds.has(id));
  if (validPharmacyIds.length === 0) {
    throw new Error('Select at least one verified pharmacy to send your availability request.');
  }

  const now = new Date().toISOString();
  const reqId = crypto.randomUUID();
  const requestCode = `REQ-${now.slice(0, 10).replace(/-/g, '')}-${String(state.requests.length + 1).padStart(3, '0')}`;

  const request: AvailabilityRequest = {
    id: reqId,
    request_code: requestCode,
    customer_id: input.customer.id,
    customer_name: input.customer.full_name,
    medicine_id: input.medicine.id,
    medicine_brand_id: input.selectedBrand.id,
    requested_medicine_name: input.selectedBrand.brand_name,
    brand_preference: input.brandPreference,
    preferred_brand_name:
      input.brandPreference === 'any_brand_acceptable' ? null : input.selectedBrand.brand_name,
    strength_display: input.medicine.strength_display,
    dosage_form: input.medicine.dosage_form,
    release_type: input.medicine.release_type,
    quantity_requested: Math.max(1, input.quantityRequested),
    customer_notes: input.customerNotes?.trim() || undefined,
    search_latitude: input.searchLat,
    search_longitude: input.searchLng,
    status: 'open',
    created_at: now,
    updated_at: now,
  };

  const newTargets: RequestTarget[] = validPharmacyIds.map((pharmacyId) => ({
    id: crypto.randomUUID(),
    request_id: reqId,
    pharmacy_id: pharmacyId,
    target_status: 'pending',
    composition_revealed: false,
    composition_revealed_at: null,
    sent_at: now,
    viewed_at: null,
  }));

  if (isSupabaseConfigured && supabase) {
    await supabase.from('availability_requests').insert(request);
    await supabase.from('request_targets').insert(newTargets);
  }

  const nextState: MediPingLocalState = {
    ...state,
    requests: [request, ...state.requests],
    targets: [...newTargets, ...state.targets],
  };
  saveState(nextState);
  return { state: nextState, request };
}

export async function revealTargetComposition(
  state: MediPingLocalState,
  targetId: string
): Promise<MediPingLocalState> {
  const now = new Date().toISOString();
  if (isSupabaseConfigured && supabase) {
    await supabase
      .from('request_targets')
      .update({
        composition_revealed: true,
        composition_revealed_at: now,
        target_status: 'viewed',
        viewed_at: now,
      })
      .eq('id', targetId);
  }

  const nextState: MediPingLocalState = {
    ...state,
    targets: state.targets.map((t) =>
      t.id === targetId
        ? {
            ...t,
            composition_revealed: true,
            composition_revealed_at: now,
            target_status: t.target_status === 'pending' ? 'viewed' : t.target_status,
            viewed_at: t.viewed_at ?? now,
          }
        : t
    ),
  };
  saveState(nextState);
  return nextState;
}

export async function submitPharmacyReply(
  state: MediPingLocalState,
  input: {
    request: AvailabilityRequest;
    target: RequestTarget;
    responder: UserProfile;
    availabilityStatus: AvailabilityStatus;
    matchedBrand?: MedicineBrand | null;
    priceEstimate?: number | null;
    stockQuantity?: number | null;
    pharmacyNotes?: string;
  }
): Promise<MediPingLocalState> {
  const pharmacy = state.pharmacies.find((p) => p.id === input.target.pharmacy_id);
  if (!pharmacy || pharmacy.verification_status !== 'verified') {
    throw new Error('Only verified pharmacies can submit availability replies.');
  }

  const validation = validatePharmacyReplySelection(input.request, input.matchedBrand);
  if (!validation.valid) {
    throw new Error(validation.reason);
  }

  const now = new Date();
  const nowIso = now.toISOString();
  const expiresAtIso = new Date(now.getTime() + 6 * 60 * 60 * 1000).toISOString();
  const existingReply = state.replies.find((r) => r.target_id === input.target.id);
  const reply: AvailabilityReply = {
    id: existingReply?.id ?? crypto.randomUUID(),
    request_id: input.request.id,
    target_id: input.target.id,
    pharmacy_id: input.target.pharmacy_id,
    responder_user_id: input.responder.id,
    availability_status: input.availabilityStatus,
    matched_brand_id: input.matchedBrand?.id ?? null,
    matched_brand_name: input.matchedBrand?.brand_name ?? null,
    price_estimate: input.priceEstimate ?? null,
    stock_quantity: input.stockQuantity ?? null,
    pharmacy_notes: input.pharmacyNotes?.trim() || undefined,
    expires_at: expiresAtIso,
    replied_at: nowIso,
  };

  const updatedTargets = state.targets.map((t) =>
    t.id === input.target.id
      ? { ...t, target_status: 'replied' as const, viewed_at: t.viewed_at ?? nowIso }
      : t
  );
  const reqTargets = updatedTargets.filter((t) => t.request_id === input.request.id);
  const allReplied = reqTargets.every((t) => t.target_status === 'replied');

  const updatedRequests = state.requests.map((r) =>
    r.id === input.request.id
      ? {
          ...r,
          status: allReplied ? ('completed' as const) : ('partially_responded' as const),
          updated_at: nowIso,
        }
      : r
  );

  const updatedReplies = existingReply
    ? state.replies.map((r) => (r.id === existingReply.id ? reply : r))
    : [reply, ...state.replies];

  if (isSupabaseConfigured && supabase) {
    await supabase.from('availability_replies').upsert(reply, { onConflict: 'target_id' });
    await supabase
      .from('availability_requests')
      .update({ status: allReplied ? 'completed' : 'partially_responded', updated_at: nowIso })
      .eq('id', input.request.id);
  }

  const nextState: MediPingLocalState = {
    ...state,
    targets: updatedTargets,
    requests: updatedRequests,
    replies: updatedReplies,
  };
  saveState(nextState);
  return nextState;
}

export async function submitMissingMedicineReport(
  state: MediPingLocalState,
  input: {
    customer: UserProfile;
    enteredName: string;
    enteredGenericName?: string;
    enteredBrandName?: string;
    enteredStrength?: string;
    enteredDosageForm?: string;
    enteredReleaseType?: string;
    enteredManufacturer?: string;
    additionalNotes?: string;
  }
): Promise<{ state: MediPingLocalState; report: MissingMedicineReport }> {
  const report: MissingMedicineReport = {
    id: `rep-${crypto.randomUUID().slice(0, 8)}`,
    reported_by: input.customer.id,
    customer_name: input.customer.full_name,
    entered_name: input.enteredName.trim(),
    entered_generic_name: input.enteredGenericName?.trim() || undefined,
    entered_brand_name: input.enteredBrandName?.trim() || undefined,
    entered_strength: input.enteredStrength?.trim() || undefined,
    entered_dosage_form: input.enteredDosageForm?.trim() || undefined,
    entered_release_type: input.enteredReleaseType?.trim() || undefined,
    entered_manufacturer: input.enteredManufacturer?.trim() || undefined,
    additional_notes: input.additionalNotes?.trim() || undefined,
    status: 'pending_review',
    reviewed_by: null,
    reviewed_at: null,
    review_source_note: null,
    linked_medicine_id: null,
    created_at: new Date().toISOString(),
  };

  if (isSupabaseConfigured && supabase) {
    await supabase.from('medicine_reports').insert(report);
  }

  const nextState: MediPingLocalState = {
    ...state,
    reports: [report, ...state.reports],
  };
  saveState(nextState);
  return { state: nextState, report };
}

export async function adminUpdatePharmacyStatus(
  state: MediPingLocalState,
  pharmacyId: string,
  status: PharmacyVerificationStatus,
  adminUser: UserProfile
): Promise<MediPingLocalState> {
  if (adminUser.role !== 'admin') {
    throw new Error('Only administrators can verify or reject pharmacies.');
  }

  const now = new Date().toISOString();
  if (isSupabaseConfigured && supabase) {
    await supabase
      .from('pharmacies')
      .update({
        verification_status: status,
        verified_at: status === 'verified' ? now : null,
        verified_by: adminUser.id,
      })
      .eq('id', pharmacyId);
  }

  const nextState: MediPingLocalState = {
    ...state,
    pharmacies: state.pharmacies.map((p) =>
      p.id === pharmacyId
        ? {
            ...p,
            verification_status: status,
            verified_at: status === 'verified' ? now : null,
            verified_by: adminUser.id,
          }
        : p
    ),
  };
  saveState(nextState);
  return nextState;
}

export async function adminPublishMedicineToCatalogue(
  state: MediPingLocalState,
  adminUser: UserProfile,
  input: {
    genericName: string;
    brandName: string;
    manufacturer: string;
    packSize?: string;
    dosageForm: DosageForm;
    releaseType: ReleaseType;
    ingredients: Array<{ activeIngredient: string; strengthValue: number; strengthUnit: string; saltForm?: string }>;
    dataSourceId: string;
    sourceRecordRef?: string;
    verificationStatus: VerificationStatus;
    linkedReportId?: string;
    reviewSourceNote?: string;
  }
): Promise<{ state: MediPingLocalState; medicine: EnrichedMedicine }> {
  if (adminUser.role !== 'admin') {
    throw new Error('Only administrators can publish records to the Medicine Master Catalogue.');
  }

  const source = state.dataSources.find((s) => s.id === input.dataSourceId);
  if (!source) {
    throw new Error('Select a valid medicine data source.');
  }
  assertAuthoritativeDataSource(source, input.verificationStatus);

  if (input.ingredients.length === 0) {
    throw new Error('At least one verified active ingredient and strength is required.');
  }

  const now = new Date().toISOString();
  const medId = crypto.randomUUID();
  const code = `MED-${String(state.medicines.length + 1).padStart(4, '0')}`;

  const ingredients: MedicineIngredient[] = input.ingredients.map((ing, idx) => ({
    id: crypto.randomUUID(),
    medicine_id: medId,
    active_ingredient: ing.activeIngredient.trim(),
    strength_value: ing.strengthValue,
    strength_unit: ing.strengthUnit.trim(),
    salt_form: ing.saltForm?.trim() || null,
    ingredient_order: idx + 1,
  }));

  const isCombination = ingredients.length > 1;
  const strengthDisplay = ingredients.map((i) => `${i.strength_value} ${i.strength_unit}`).join(' / ');
  const combinationSummary = isCombination
    ? ingredients.map((i) => `${i.active_ingredient} ${i.strength_value} ${i.strength_unit}`).join(' + ')
    : null;

  const fingerprint = computeIdentityFingerprint(ingredients, input.dosageForm, input.releaseType);

  const brand: MedicineBrand = {
    id: crypto.randomUUID(),
    medicine_id: medId,
    brand_name: input.brandName.trim(),
    manufacturer: input.manufacturer.trim(),
    pack_size: input.packSize?.trim() || null,
    is_primary_brand: true,
    data_source_id: source.id,
    verification_status: input.verificationStatus,
    last_verified_at: input.verificationStatus === 'verified' ? now : null,
  };

  const newMedicine: EnrichedMedicine = {
    id: medId,
    catalogue_code: code,
    generic_name: input.genericName.trim(),
    dosage_form: input.dosageForm,
    release_type: input.releaseType,
    is_combination: isCombination,
    combination_ingredients_summary: combinationSummary,
    strength_display: strengthDisplay,
    identity_fingerprint: fingerprint,
    data_source_id: source.id,
    source_record_ref: input.sourceRecordRef?.trim() || undefined,
    verification_status: input.verificationStatus,
    last_verified_at: input.verificationStatus === 'verified' ? now : null,
    verified_by: input.verificationStatus === 'verified' ? adminUser.id : null,
    created_at: now,
    data_source: source,
    ingredients,
    brands: [brand],
  };

  const updatedReports = input.linkedReportId
    ? state.reports.map((r) =>
        r.id === input.linkedReportId
          ? {
              ...r,
              status: 'approved_added' as const,
              reviewed_by: adminUser.id,
              reviewed_at: now,
              review_source_note: input.reviewSourceNote || `${source.source_name}`,
              linked_medicine_id: medId,
            }
          : r
      )
    : state.reports;

  if (isSupabaseConfigured && supabase) {
    const { data_source: _ds, ingredients: _ings, brands: _brs, ...medRow } = newMedicine;
    await supabase.from('medicines').insert(medRow);
    await supabase.from('medicine_ingredients').insert(ingredients);
    await supabase.from('medicine_brands').insert(brand);
    if (input.linkedReportId) {
      await supabase
        .from('medicine_reports')
        .update({
          status: 'approved_added',
          reviewed_by: adminUser.id,
          reviewed_at: now,
          review_source_note: input.reviewSourceNote || source.source_name,
          linked_medicine_id: medId,
        })
        .eq('id', input.linkedReportId);
    }
  }

  const nextState: MediPingLocalState = {
    ...state,
    medicines: [newMedicine, ...state.medicines],
    reports: updatedReports,
  };
  saveState(nextState);
  return { state: nextState, medicine: newMedicine };
}

export async function adminRejectMissingReport(
  state: MediPingLocalState,
  reportId: string,
  adminUser: UserProfile,
  note: string
): Promise<MediPingLocalState> {
  if (adminUser.role !== 'admin') {
    throw new Error('Only administrators can reject medicine reports.');
  }
  const now = new Date().toISOString();
  if (isSupabaseConfigured && supabase) {
    await supabase
      .from('medicine_reports')
      .update({
        status: 'rejected',
        reviewed_by: adminUser.id,
        reviewed_at: now,
        review_source_note: note,
      })
      .eq('id', reportId);
  }
  const nextState: MediPingLocalState = {
    ...state,
    reports: state.reports.map((r) =>
      r.id === reportId
        ? {
            ...r,
            status: 'rejected',
            reviewed_by: adminUser.id,
            reviewed_at: now,
            review_source_note: note,
          }
        : r
    ),
  };
  saveState(nextState);
  return nextState;
}
