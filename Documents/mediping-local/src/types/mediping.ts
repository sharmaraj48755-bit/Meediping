export type UserRole = 'customer' | 'pharmacist' | 'admin';

export type VerificationStatus = 'verified' | 'pending_review' | 'demo';

export type DataSourceType =
  | 'authorized_api'
  | 'licensed_provider'
  | 'manufacturer_info'
  | 'admin_reviewed'
  | 'demo';

export type BrandPreference =
  | 'exact_brand_only'
  | 'any_brand_acceptable'
  | 'preferred_brand_others_shown';

export type DosageForm =
  | 'tablet'
  | 'capsule'
  | 'syrup'
  | 'suspension'
  | 'injection'
  | 'inhaler'
  | 'drops'
  | 'ointment'
  | 'gel'
  | 'powder'
  | 'patch'
  | 'other';

export type ReleaseType =
  | 'immediate_release'
  | 'extended_release'
  | 'sustained_release'
  | 'delayed_release'
  | 'controlled_release'
  | 'modified_release'
  | 'standard';

export type PharmacyVerificationStatus = 'pending' | 'verified' | 'rejected';

export type AvailabilityStatus =
  | 'in_stock'
  | 'limited_stock'
  | 'out_of_stock'
  | 'order_available';

export interface UserProfile {
  id: string;
  full_name: string;
  email: string;
  phone?: string;
  role: UserRole;
  allergy_issues?: string;
  has_no_allergies?: boolean;
  created_at: string;
}

export interface Pharmacy {
  id: string;
  owner_id: string;
  name: string;
  license_number: string;
  address?: string | null;
  locality?: string | null;
  city?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  phone?: string | null;
  opening_hours?: string | null;
  verification_status: PharmacyVerificationStatus;
  verified_at?: string | null;
  verified_by?: string | null;
  created_at: string;
}

export interface MedicineDataSource {
  id: string;
  source_name: string;
  source_type: DataSourceType;
  authority_or_provider: string;
  api_endpoint?: string | null;
  is_ai_generated: boolean;
  last_synced_at?: string | null;
}

export interface MedicineIngredient {
  id: string;
  medicine_id: string;
  active_ingredient: string;
  strength_value: number;
  strength_unit: string;
  salt_form?: string | null;
  ingredient_order: number;
}

export interface MedicineBrand {
  id: string;
  medicine_id: string;
  brand_name: string;
  manufacturer: string;
  pack_size?: string | null;
  gtin_or_ndc?: string | null;
  is_primary_brand: boolean;
  data_source_id: string;
  verification_status: VerificationStatus;
  last_verified_at?: string | null;
}

export interface Medicine {
  id: string;
  catalogue_code: string;
  generic_name: string;
  dosage_form: DosageForm;
  release_type: ReleaseType;
  is_combination: boolean;
  combination_ingredients_summary?: string | null;
  strength_display: string;
  identity_fingerprint: string;
  data_source_id: string;
  source_record_ref?: string | null;
  verification_status: VerificationStatus;
  last_verified_at?: string | null;
  verified_by?: string | null;
  created_at: string;
}

export interface EnrichedMedicine extends Medicine {
  ingredients: MedicineIngredient[];
  brands: MedicineBrand[];
  data_source: MedicineDataSource;
}

export interface SearchMatch {
  medicine: EnrichedMedicine;
  matchedBrand: MedicineBrand;
  matchReason: 'brand_exact' | 'brand_partial' | 'generic_exact' | 'generic_partial';
  score: number;
}

export interface MissingMedicineReport {
  id: string;
  reported_by: string;
  customer_name: string;
  entered_name: string;
  entered_generic_name?: string;
  entered_brand_name?: string;
  entered_strength?: string;
  entered_dosage_form?: string;
  entered_release_type?: string;
  entered_manufacturer?: string;
  additional_notes?: string;
  status: 'pending_review' | 'approved_added' | 'rejected';
  reviewed_by?: string | null;
  reviewed_at?: string | null;
  review_source_note?: string | null;
  linked_medicine_id?: string | null;
  created_at: string;
}

export interface CustomerSearchLog {
  id: string;
  customer_id: string;
  search_query: string;
  matched_count: number;
  selected_medicine_id?: string | null;
  selected_brand_id?: string | null;
  selected_label?: string | null;
  searched_at: string;
}

export interface AvailabilityRequest {
  id: string;
  request_code: string;
  customer_id: string;
  customer_name: string;
  medicine_id: string;
  medicine_brand_id?: string | null;
  requested_medicine_name: string;
  brand_preference: BrandPreference;
  preferred_brand_name?: string | null;
  strength_display: string;
  dosage_form: DosageForm;
  release_type: ReleaseType;
  quantity_requested: number;
  customer_notes?: string;
  search_latitude?: number;
  search_longitude?: number;
  status: 'open' | 'partially_responded' | 'completed' | 'cancelled';
  created_at: string;
  updated_at: string;
}

export interface RequestTarget {
  id: string;
  request_id: string;
  pharmacy_id: string;
  target_status: 'pending' | 'viewed' | 'replied' | 'expired';
  composition_revealed: boolean;
  composition_revealed_at?: string | null;
  sent_at: string;
  viewed_at?: string | null;
}

export interface AvailabilityReply {
  id: string;
  request_id: string;
  target_id: string;
  pharmacy_id: string;
  responder_user_id: string;
  availability_status: AvailabilityStatus;
  matched_brand_id?: string | null;
  matched_brand_name?: string | null;
  price_estimate?: number | null;
  stock_quantity?: number | null;
  pharmacy_notes?: string;
  expires_at?: string | null;
  replied_at: string;
}

export interface HydratedAvailabilityRequest extends AvailabilityRequest {
  medicine: EnrichedMedicine;
  selected_brand?: MedicineBrand | null;
  targets: Array<RequestTarget & { pharmacy: Pharmacy; reply?: AvailabilityReply | null }>;
}
