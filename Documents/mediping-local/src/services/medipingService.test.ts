import { beforeEach, describe, expect, it } from 'vitest';
import {
  adminPublishMedicineToCatalogue,
  adminUpdatePharmacyStatus,
  clearCustomerSearchActivity,
  loadOnboardingState,
  loadState,
  logCustomerSearch,
  resetDemoState,
  revealTargetComposition,
  saveCustomerOnboardingProfile,
  saveOnboardingState,
  submitAvailabilityRequest,
  submitMissingMedicineReport,
  submitPharmacyReply,
} from './medipingService';

// Polyfill minimal localStorage for Node vitest environment
const memoryStorage = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', {
  value: {
    getItem: (k: string) => memoryStorage.get(k) ?? null,
    setItem: (k: string, v: string) => memoryStorage.set(k, v),
    removeItem: (k: string) => memoryStorage.delete(k),
    clear: () => memoryStorage.clear(),
  },
  configurable: true,
});

describe('MediPing Service Workflows', () => {
  beforeEach(() => {
    memoryStorage.clear();
    resetDemoState();
  });

  it('keeps pharmacist composition hidden until View Composition is clicked and enforces exact_brand_only', async () => {
    let state = loadState();
    const customer = state.profiles.find((p) => p.role === 'customer')!;
    const pharmacist = state.profiles.find((p) => p.role === 'pharmacist')!;
    const med = state.medicines.find((m) => m.catalogue_code === 'MED-0001')!; // Paracetamol 500mg
    const crocin = med.brands.find((b) => b.brand_name === 'Crocin Advance 500')!;
    const calpol = med.brands.find((b) => b.brand_name === 'Calpol 500')!;

    const { state: afterReq, request } = await submitAvailabilityRequest(state, {
      customer,
      medicine: med,
      selectedBrand: crocin,
      brandPreference: 'exact_brand_only',
      quantityRequested: 1,
      targetPharmacyIds: ['pharm-1'],
    });
    state = afterReq;

    const target = state.targets.find((t) => t.request_id === request.id)!;
    expect(target.composition_revealed).toBe(false);

    // Reveal composition only after explicit action
    state = await revealTargetComposition(state, target.id);
    expect(state.targets.find((t) => t.id === target.id)!.composition_revealed).toBe(true);

    // Reject brand substitution on exact_brand_only
    await expect(
      submitPharmacyReply(state, {
        request,
        target,
        responder: pharmacist,
        availabilityStatus: 'in_stock',
        matchedBrand: calpol,
      })
    ).rejects.toThrow(/Exact brand only/i);

    // Accept exact brand
    state = await submitPharmacyReply(state, {
      request,
      target,
      responder: pharmacist,
      availabilityStatus: 'in_stock',
      matchedBrand: crocin,
      priceEstimate: 22,
      stockQuantity: 10,
    });
    expect(state.replies.some((r) => r.target_id === target.id && r.matched_brand_name === 'Crocin Advance 500')).toBe(
      true
    );
  });

  it('routes missing medicines to admin review and publishes only after validation', async () => {
    let state = loadState();
    const customer = state.profiles.find((p) => p.role === 'customer')!;
    const admin = state.profiles.find((p) => p.role === 'admin')!;
    const authSource = state.dataSources.find((s) => s.source_type === 'authorized_api')!;

    const { state: afterReport, report } = await submitMissingMedicineReport(state, {
      customer,
      enteredName: 'Telma 40',
      enteredGenericName: 'Telmisartan',
      enteredStrength: '40 mg',
      enteredDosageForm: 'tablet',
    });
    state = afterReport;
    expect(report.status).toBe('pending_review');

    const { state: afterPublish, medicine } = await adminPublishMedicineToCatalogue(state, admin, {
      genericName: 'Telmisartan',
      brandName: 'Telma 40',
      manufacturer: 'Glenmark Pharmaceuticals',
      dosageForm: 'tablet',
      releaseType: 'immediate_release',
      ingredients: [{ activeIngredient: 'Telmisartan', strengthValue: 40, strengthUnit: 'mg' }],
      dataSourceId: authSource.id,
      sourceRecordRef: 'CDSCO-TEL-40',
      verificationStatus: 'verified',
      linkedReportId: report.id,
    });
    state = afterPublish;

    expect(medicine.verification_status).toBe('verified');
    expect(state.reports.find((r) => r.id === report.id)!.status).toBe('approved_added');
  });

  it('logs and clears private customer search activity and verifies pending pharmacies', async () => {
    let state = loadState();
    const customer = state.profiles.find((p) => p.role === 'customer')!;
    const admin = state.profiles.find((p) => p.role === 'admin')!;

    state = await logCustomerSearch(state, {
      customerId: customer.id,
      query: 'Azithral 500',
      matchedCount: 1,
    });
    expect(state.searchLogs.some((l) => l.search_query === 'Azithral 500')).toBe(true);

    state = await clearCustomerSearchActivity(state, customer.id);
    expect(state.searchLogs.filter((l) => l.customer_id === customer.id)).toHaveLength(0);

    state = await adminUpdatePharmacyStatus(state, 'pharm-4', 'verified', admin);
    expect(state.pharmacies.find((p) => p.id === 'pharm-4')!.verification_status).toBe('verified');
  });

  it('persists first-time customer name and allergy issues and resets onboarding cleanly', () => {
    let state = loadState();
    const initialOnboarding = loadOnboardingState();
    expect(initialOnboarding.customerOnboarded).toBe(false);
    expect(initialOnboarding.pharmacyOnboarded).toBe(false);

    const { state: updated, user } = saveCustomerOnboardingProfile(state, {
      existingUserId: 'usr-cust-1',
      fullName: 'Priya Nair',
      allergyIssues: 'Penicillin, Ibuprofen',
      hasNoAllergies: false,
    });
    state = updated;
    expect(user.full_name).toBe('Priya Nair');
    expect(user.allergy_issues).toBe('Penicillin, Ibuprofen');

    saveOnboardingState({
      customerOnboarded: true,
      activeCustomerId: user.id,
      pharmacyOnboarded: true,
      activePharmacyUserId: 'usr-pharm-1',
    });
    expect(loadOnboardingState().customerOnboarded).toBe(true);
    expect(loadOnboardingState().pharmacyOnboarded).toBe(true);

    resetDemoState();
    expect(loadOnboardingState().customerOnboarded).toBe(false);
    expect(loadOnboardingState().pharmacyOnboarded).toBe(false);
  });
});
