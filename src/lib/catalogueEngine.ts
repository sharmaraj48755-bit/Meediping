import type {
  AvailabilityRequest,
  BrandPreference,
  DosageForm,
  EnrichedMedicine,
  MedicineBrand,
  MedicineDataSource,
  MedicineIngredient,
  ReleaseType,
  SearchMatch,
  VerificationStatus,
} from '../types/mediping';

export const RELEASE_TYPE_LABELS: Record<ReleaseType, string> = {
  immediate_release: 'Immediate Release (IR)',
  extended_release: 'Extended Release (ER / XR)',
  sustained_release: 'Sustained Release (SR)',
  delayed_release: 'Delayed Release (DR)',
  controlled_release: 'Controlled Release (CR)',
  modified_release: 'Modified Release (MR)',
  standard: 'Standard',
};

export const DOSAGE_FORM_LABELS: Record<DosageForm, string> = {
  tablet: 'Tablet',
  capsule: 'Capsule',
  syrup: 'Syrup',
  suspension: 'Oral Suspension',
  injection: 'Injection',
  inhaler: 'Inhaler',
  drops: 'Drops',
  ointment: 'Ointment',
  gel: 'Gel',
  powder: 'Powder',
  patch: 'Transdermal Patch',
  other: 'Other',
};

export const BRAND_PREFERENCE_LABELS: Record<BrandPreference, { title: string; description: string }> = {
  exact_brand_only: {
    title: 'Exact brand only',
    description: 'Pharmacies must confirm only the selected brand. No other brands or substitutions.',
  },
  any_brand_acceptable: {
    title: 'Any brand is acceptable',
    description: 'Any verified brand with identical active ingredients, strengths, dosage form, and release type is acceptable.',
  },
  preferred_brand_others_shown: {
    title: 'Preferred brand, other brands also shown',
    description: 'Request prioritizes your preferred brand while allowing verified identical-composition brands.',
  },
};

export function normalizeText(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

/**
 * Deterministic canonical identity fingerprint for a medicine.
 * Two products share the same identity ONLY when all active ingredients,
 * individual strengths + units, dosage form, and release type match exactly.
 */
export function computeIdentityFingerprint(
  ingredients: Array<Pick<MedicineIngredient, 'active_ingredient' | 'strength_value' | 'strength_unit'>>,
  dosageForm: DosageForm,
  releaseType: ReleaseType
): string {
  const normalizedIngredients = [...ingredients]
    .map((ing) => `${normalizeText(ing.active_ingredient)}:${Number(ing.strength_value)}:${normalizeText(ing.strength_unit).replace(/\s+/g, '')}`)
    .sort()
    .join('+');

  return `${normalizedIngredients}|${normalizeText(dosageForm)}|${normalizeText(releaseType)}`;
}

/**
 * Enforces Section F: AI-generated ingredient data can NEVER be accepted as verified.
 */
export function assertAuthoritativeDataSource(
  source: MedicineDataSource,
  targetStatus: VerificationStatus
): void {
  if (targetStatus === 'verified') {
    if (source.is_ai_generated) {
      throw new Error('AI-generated ingredient information cannot be stored as verified medicine data.');
    }
    if (source.source_type === 'demo') {
      throw new Error('Demo data sources cannot be marked as verified medicine records.');
    }
  }
}

export interface SearchCatalogueOptions {
  includeDemo?: boolean;
  includePendingReview?: boolean;
}

/**
 * Searches the Medicine Master Catalogue by medicine name, generic name, or brand name
 * without requiring the customer to enter composition.
 * Never guesses or invents products.
 */
export function searchCatalogue(
  rawQuery: string,
  catalogue: EnrichedMedicine[],
  options: SearchCatalogueOptions = {}
): SearchMatch[] {
  const query = normalizeText(rawQuery);
  if (!query) return [];

  const { includeDemo = true, includePendingReview = true } = options;

  const allowedStatuses = new Set<VerificationStatus>(['verified']);
  if (includeDemo) allowedStatuses.add('demo');
  if (includePendingReview) allowedStatuses.add('pending_review');

  const matches: SearchMatch[] = [];

  for (const medicine of catalogue) {
    if (!allowedStatuses.has(medicine.verification_status)) continue;
    const genericNorm = normalizeText(medicine.generic_name);
    const strengthNorm = normalizeText(medicine.strength_display);
    const combinedGenericNorm = `${genericNorm} ${strengthNorm}`;

    for (const brand of medicine.brands) {
      if (!allowedStatuses.has(brand.verification_status)) continue;

      const brandNorm = normalizeText(brand.brand_name);
      let matchReason: SearchMatch['matchReason'] | null = null;
      let score = 0;

      if (brandNorm === query) {
        matchReason = 'brand_exact';
        score = 100;
      } else if (brandNorm.includes(query)) {
        matchReason = 'brand_partial';
        score = brandNorm.startsWith(query) ? 85 : 75;
      } else if (genericNorm === query || combinedGenericNorm === query) {
        matchReason = 'generic_exact';
        score = 80;
      } else if (genericNorm.includes(query) || combinedGenericNorm.includes(query)) {
        matchReason = 'generic_partial';
        score = genericNorm.startsWith(query) ? 70 : 60;
      } else {
        // Also support multi-word medicine name query like "metformin sr" or "crocin 500"
        const tokens = query.split(' ').filter(Boolean);
        const searchableText = `${brandNorm} ${genericNorm} ${strengthNorm} ${normalizeText(RELEASE_TYPE_LABELS[medicine.release_type])} ${normalizeText(medicine.dosage_form)}`;
        if (tokens.length > 1 && tokens.every((token) => searchableText.includes(token))) {
          matchReason = brandNorm.includes(tokens[0]) ? 'brand_partial' : 'generic_partial';
          score = 65;
        }
      }

      if (matchReason) {
        // Verified records sort above demo/pending_review for safety clarity
        const statusBoost = medicine.verification_status === 'verified' ? 10 : 0;
        matches.push({
          medicine,
          matchedBrand: brand,
          matchReason,
          score: score + statusBoost,
        });
      }
    }
  }

  return matches.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.matchedBrand.brand_name.localeCompare(b.matchedBrand.brand_name);
  });
}

/**
 * Section C: Respects customer brand preference strictly.
 * - exact_brand_only: returns ONLY the chosen brand (no unsolicited alternatives)
 * - any_brand_acceptable / preferred_brand_others_shown: returns ONLY verified brands
 *   whose medicine has the exact same identity_fingerprint (active ingredients, strengths,
 *   dosage form, release type, and combination ingredients).
 */
export function getBrandsForPreference(
  selectedMedicine: EnrichedMedicine,
  selectedBrand: MedicineBrand,
  allMedicines: EnrichedMedicine[],
  preference: BrandPreference
): MedicineBrand[] {
  if (preference === 'exact_brand_only') {
    return [selectedBrand];
  }

  const targetFingerprint = selectedMedicine.identity_fingerprint;
  const matchingVerifiedBrands: MedicineBrand[] = [];

  for (const med of allMedicines) {
    if (med.verification_status !== 'verified') continue;
    if (med.identity_fingerprint !== targetFingerprint) continue;
    for (const brand of med.brands) {
      if (brand.verification_status === 'verified') {
        matchingVerifiedBrands.push(brand);
      }
    }
  }

  // Always place the customer's selected brand first if verified (or include it if it's the selected item)
  const deduped = new Map<string, MedicineBrand>();
  if (selectedBrand.verification_status === 'verified') {
    deduped.set(selectedBrand.id, selectedBrand);
  }
  for (const b of matchingVerifiedBrands) {
    if (!deduped.has(b.id)) {
      deduped.set(b.id, b);
    }
  }

  // If the customer selected a non-verified/demo item, never mix verified alternatives silently
  if (selectedMedicine.verification_status !== 'verified') {
    return [selectedBrand];
  }

  return Array.from(deduped.values());
}

/**
 * Validates that a pharmacy reply does not violate brand preference or composition identity.
 */
export function validatePharmacyReplySelection(
  request: Pick<AvailabilityRequest, 'brand_preference' | 'medicine_id' | 'medicine_brand_id'>,
  replyBrand: MedicineBrand | null | undefined
): { valid: boolean; reason?: string } {
  if (!replyBrand) {
    return { valid: true };
  }

  if (replyBrand.medicine_id !== request.medicine_id) {
    return {
      valid: false,
      reason: 'Selected brand does not match the requested medicine ID, strength, dosage form, or release type.',
    };
  }

  if (
    request.brand_preference === 'exact_brand_only' &&
    request.medicine_brand_id &&
    replyBrand.id !== request.medicine_brand_id
  ) {
    return {
      valid: false,
      reason: 'Customer chose "Exact brand only". Brand substitution is strictly prohibited.',
    };
  }

  return { valid: true };
}

export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export function formatVerificationDate(isoDate?: string | null): string {
  if (!isoDate) return 'Not verified yet';
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('en-IN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}
