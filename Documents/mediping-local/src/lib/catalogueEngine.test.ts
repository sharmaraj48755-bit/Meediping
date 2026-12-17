import { describe, expect, it } from 'vitest';
import {
  assertAuthoritativeDataSource,
  computeIdentityFingerprint,
  getBrandsForPreference,
  searchCatalogue,
  validatePharmacyReplySelection,
} from './catalogueEngine';
import { SEED_MEDICINES } from '../data/seedData';
import type { MedicineDataSource } from '../types/mediping';

describe('MediPing Clinical Catalogue Engine', () => {
  it('searches by medicine brand name and generic name without requiring composition', () => {
    const brandMatches = searchCatalogue('Dolo 650', SEED_MEDICINES);
    expect(brandMatches.length).toBeGreaterThan(0);
    expect(brandMatches[0].matchedBrand.brand_name).toBe('Dolo 650');
    expect(brandMatches[0].medicine.strength_display).toBe('650 mg');

    const genericMatches = searchCatalogue('Paracetamol', SEED_MEDICINES);
    // Should surface distinct products (500mg, 650mg, 250mg/5mL demo) for explicit selection
    const codes = new Set(genericMatches.map((m) => m.medicine.catalogue_code));
    expect(codes.has('MED-0001')).toBe(true);
    expect(codes.has('MED-0002')).toBe(true);
    expect(codes.has('MED-0010')).toBe(true);
  });

  it('never confuses immediate release with sustained release or different strengths', () => {
    const fpIR = computeIdentityFingerprint(
      [{ active_ingredient: 'Metformin', strength_value: 500, strength_unit: 'mg' }],
      'tablet',
      'immediate_release'
    );
    const fpSR = computeIdentityFingerprint(
      [{ active_ingredient: 'Metformin', strength_value: 500, strength_unit: 'mg' }],
      'tablet',
      'sustained_release'
    );
    expect(fpIR).not.toBe(fpSR);

    const glycometSR = SEED_MEDICINES.find((m) => m.catalogue_code === 'MED-0004')!;
    const selectedBrand = glycometSR.brands[0]; // Glycomet-SR 500
    const allowedBrands = getBrandsForPreference(
      glycometSR,
      selectedBrand,
      SEED_MEDICINES,
      'any_brand_acceptable'
    );

    // Must include Cetapin XR 500 (500mg SR) and NOT Glycomet 500 (500mg IR)!
    const names = allowedBrands.map((b) => b.brand_name);
    expect(names).toContain('Glycomet-SR 500');
    expect(names).toContain('Cetapin XR 500');
    expect(names).not.toContain('Glycomet 500');
  });

  it('respects exact_brand_only without displaying unsolicited alternatives', () => {
    const med500 = SEED_MEDICINES.find((m) => m.catalogue_code === 'MED-0001')!;
    const crocin = med500.brands.find((b) => b.brand_name === 'Crocin Advance 500')!;
    const calpol = med500.brands.find((b) => b.brand_name === 'Calpol 500')!;

    const result = getBrandsForPreference(med500, crocin, SEED_MEDICINES, 'exact_brand_only');
    expect(result).toHaveLength(1);
    expect(result[0].brand_name).toBe('Crocin Advance 500');

    const invalidReply = validatePharmacyReplySelection(
      {
        brand_preference: 'exact_brand_only',
        medicine_id: med500.id,
        medicine_brand_id: crocin.id,
      },
      calpol
    );
    expect(invalidReply.valid).toBe(false);
  });

  it('returns no guessed match when a medicine is not in the catalogue', () => {
    const matches = searchCatalogue('NonExistentMiraclePill 999', SEED_MEDICINES);
    expect(matches).toHaveLength(0);
  });

  it('blocks AI-generated or demo sources from being marked as verified', () => {
    const aiSource: MedicineDataSource = {
      id: 'src-ai',
      source_name: 'LLM Guessed Composition',
      source_type: 'admin_reviewed',
      authority_or_provider: 'AI',
      is_ai_generated: true,
    };
    expect(() => assertAuthoritativeDataSource(aiSource, 'verified')).toThrow();

    const demoSource: MedicineDataSource = {
      id: 'src-demo',
      source_name: 'Demo Seed',
      source_type: 'demo',
      authority_or_provider: 'Sandbox',
      is_ai_generated: false,
    };
    expect(() => assertAuthoritativeDataSource(demoSource, 'verified')).toThrow();
  });
});
