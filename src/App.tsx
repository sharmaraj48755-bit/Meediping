import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  Building2,
  Database,
  Map,
  Pill,
  RefreshCw,
  Search,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { AdminPortal } from './components/AdminPortal';
import { AuthModal } from './components/AuthModal';
import { CustomerActivityPage } from './components/CustomerActivityPage';
import { CustomerOnboardingGate } from './components/CustomerOnboardingGate';
import { CustomerSearchPortal } from './components/CustomerSearchPortal';
import { PharmacyMapView } from './components/PharmacyMapView';
import { PharmacyPortalGate } from './components/PharmacyPortalGate';
import { PharmacistDashboard } from './components/PharmacistDashboard';
import { isSupabaseConfigured } from './lib/supabaseClient';
import {
  adminPublishMedicineToCatalogue,
  adminRejectMissingReport,
  adminUpdatePharmacyStatus,
  clearCustomerSearchActivity,
  hydrateRequests,
  loadOnboardingState,
  loadState,
  logCustomerSearch,
  registerUserAccount,
  resetDemoState,
  revealTargetComposition,
  saveCustomerOnboardingProfile,
  saveOnboardingState,
  submitAvailabilityRequest,
  submitMissingMedicineReport,
  submitPharmacyReply,
  syncFromSupabaseIfConfigured,
  type MediPingLocalState,
  type OnboardingSessionState,
} from './services/medipingService';
import type { UserProfile } from './types/mediping';

type CustomerPage = 'home' | 'activity';
type StaffTab = 'pharmacist' | 'admin' | 'pharmacies';

export function App() {
  const [state, setState] = useState<MediPingLocalState>(() => loadState());
  const [onboarding, setOnboarding] = useState<OnboardingSessionState>(() => loadOnboardingState());
  const [portalMode, setPortalMode] = useState<'customer' | 'staff'>('customer');
  const [customerPage, setCustomerPage] = useState<CustomerPage>('home');
  const [staffTab, setStaffTab] = useState<StaffTab>('pharmacist');

  const [customerUserId, setCustomerUserId] = useState<string>(
    () =>
      loadOnboardingState().activeCustomerId ??
      loadState().profiles.find((p) => p.role === 'customer')?.id ??
      'usr-cust-1'
  );
  const [staffUserId, setStaffUserId] = useState<string>(
    () =>
      loadOnboardingState().activePharmacyUserId ??
      loadState().profiles.find((p) => p.role === 'pharmacist')?.id ??
      'usr-pharm-1'
  );

  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [showEditProfileModal, setShowEditProfileModal] = useState(false);

  useEffect(() => {
    void syncFromSupabaseIfConfigured().then((synced) => {
      setState(synced);
    });
  }, []);

  const customerUser: UserProfile = useMemo(
    () =>
      state.profiles.find((p) => p.id === customerUserId && p.role === 'customer') ??
      state.profiles.find((p) => p.role === 'customer') ??
      state.profiles[0],
    [state.profiles, customerUserId]
  );

  const staffProfiles = useMemo(
    () => state.profiles.filter((p) => p.role === 'pharmacist' || p.role === 'admin'),
    [state.profiles]
  );

  const staffUser: UserProfile = useMemo(
    () =>
      staffProfiles.find((p) => p.id === staffUserId) ??
      staffProfiles[0] ??
      state.profiles[0],
    [staffProfiles, staffUserId, state.profiles]
  );

  const hydratedRequests = useMemo(() => hydrateRequests(state), [state]);

  const updateOnboarding = (next: OnboardingSessionState) => {
    setOnboarding(next);
    saveOnboardingState(next);
  };

  const handleOpenStaffPortal = (preferredRole?: 'pharmacist' | 'admin') => {
    if (preferredRole) {
      if (preferredRole === 'pharmacist' && onboarding.activePharmacyUserId) {
        setStaffUserId(onboarding.activePharmacyUserId);
      } else {
        const match = staffProfiles.find((p) => p.role === preferredRole);
        if (match) setStaffUserId(match.id);
      }
      setStaffTab(preferredRole === 'admin' ? 'admin' : 'pharmacist');
    } else {
      setStaffTab(staffUser.role === 'admin' ? 'admin' : 'pharmacist');
    }
    setPortalMode('staff');
  };

  const handleStaffAccountChange = (userId: string) => {
    setStaffUserId(userId);
    const next = staffProfiles.find((p) => p.id === userId);
    if (next?.role === 'admin') setStaffTab('admin');
    if (next?.role === 'pharmacist') {
      setStaffTab('pharmacist');
      updateOnboarding({
        ...onboarding,
        pharmacyOnboarded: true,
        activePharmacyUserId: next.id,
      });
    }
  };

  const handleCustomerOnboardingComplete = (input: {
    fullName: string;
    allergyIssues: string;
    hasNoAllergies: boolean;
  }) => {
    const { state: nextState, user } = saveCustomerOnboardingProfile(state, {
      existingUserId: onboarding.activeCustomerId ?? customerUser.id,
      ...input,
    });
    setState(nextState);
    setCustomerUserId(user.id);
    updateOnboarding({
      ...onboarding,
      customerOnboarded: true,
      activeCustomerId: user.id,
    });
    setShowEditProfileModal(false);
  };

  const handleResetDemo = () => {
    const fresh = resetDemoState();
    setState(fresh);
    setOnboarding(loadOnboardingState());
    setCustomerUserId(fresh.profiles.find((p) => p.role === 'customer')?.id ?? fresh.profiles[0].id);
    setStaffUserId(fresh.profiles.find((p) => p.role === 'pharmacist')?.id ?? fresh.profiles[0].id);
  };

  const showFirstTimeCustomerGate = portalMode === 'customer' && !onboarding.customerOnboarded;
  const showFirstTimePharmacyGate =
    portalMode === 'staff' && staffTab === 'pharmacist' && !onboarding.pharmacyOnboarded;

  if (showFirstTimeCustomerGate) {
    return (
      <CustomerOnboardingGate
        mode="gate"
        onComplete={handleCustomerOnboardingComplete}
        onOpenStaffPortal={(role) => handleOpenStaffPortal(role)}
      />
    );
  }

  return (
    <div className="app-shell">
      {portalMode === 'customer' ? (
        <>
          {/* Minimal Customer Header */}
          <header className="top-header">
            <div className="header-inner">
              <button
                type="button"
                className="brand-mark"
                onClick={() => setCustomerPage('home')}
              >
                <div className="brand-icon">
                  <Pill size={20} />
                </div>
                <div>
                  <strong style={{ fontSize: 17, letterSpacing: '-0.02em' }}>MediPing Local</strong>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    Find medicines at verified local pharmacies
                  </div>
                </div>
              </button>

              <nav className="nav-tabs">
                <button
                  type="button"
                  className={`nav-tab ${customerPage === 'home' ? 'active' : ''}`}
                  onClick={() => setCustomerPage('home')}
                >
                  <Search size={15} />
                  Find Medicine
                </button>
                <button
                  type="button"
                  className={`nav-tab ${customerPage === 'activity' ? 'active' : ''}`}
                  onClick={() => setCustomerPage('activity')}
                >
                  <Activity size={15} />
                  My Activity
                </button>
              </nav>
            </div>
          </header>

          {/* Clean Customer Container */}
          <main className="customer-container">
            {customerPage === 'home' ? (
              <CustomerSearchPortal
                customerName={customerUser.full_name}
                customerAllergies={customerUser.allergy_issues}
                customerHasNoAllergies={customerUser.has_no_allergies}
                onEditProfile={() => setShowEditProfileModal(true)}
                medicines={state.medicines}
                pharmacies={state.pharmacies}
                requests={hydratedRequests}
                onLogSearch={async (input) => {
                  const next = await logCustomerSearch(state, {
                    customerId: customerUser.id,
                    ...input,
                  });
                  setState(next);
                }}
                onSendAvailabilityRequest={async (input) => {
                  const { state: next, request } = await submitAvailabilityRequest(state, {
                    customer: customerUser,
                    ...input,
                  });
                  setState(next);
                  return request.request_code;
                }}
                onReportMissingMedicine={async (input) => {
                  const { state: next } = await submitMissingMedicineReport(state, {
                    customer: customerUser,
                    ...input,
                  });
                  setState(next);
                }}
              />
            ) : (
              <CustomerActivityPage
                currentUser={customerUser}
                searchLogs={state.searchLogs}
                requests={hydratedRequests}
                reports={state.reports}
                onClearSearchActivity={async () => {
                  const next = await clearCustomerSearchActivity(state, customerUser.id);
                  setState(next);
                }}
              />
            )}
          </main>

          {/* Discreet Footer Separation for Pharmacy & Admin Portal */}
          <footer className="footer-bar">
            <div
              style={{
                maxWidth: 1140,
                margin: '0 auto',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 12,
              }}
            >
              <span>MediPing Local • Verified pharmacy availability network</span>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => handleOpenStaffPortal('pharmacist')}
                >
                  <Building2 size={14} />
                  Pharmacy Portal
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => handleOpenStaffPortal('admin')}
                >
                  <Database size={14} />
                  Admin Portal
                </button>
              </div>
            </div>
          </footer>
        </>
      ) : (
        <>
          {/* Separate Pharmacy & Admin Workspace Header */}
          <header className="top-header">
            <div className="header-inner" style={{ maxWidth: 1240 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setPortalMode('customer')}
                >
                  <ArrowLeft size={14} />
                  Customer Site
                </button>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <strong style={{ fontSize: 16 }}>MediPing Staff Portal</strong>
                    <span className={`badge ${isSupabaseConfigured ? 'badge-verified' : 'badge-demo'}`}>
                      {isSupabaseConfigured ? 'Supabase Live' : 'Local Demo'}
                    </span>
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    Pharmacy Availability Inbox, Verification & Master Catalogue
                  </div>
                </div>
              </div>

              <nav className="nav-tabs">
                {staffUser.role === 'pharmacist' && (
                  <button
                    type="button"
                    className={`nav-tab ${staffTab === 'pharmacist' ? 'active' : ''}`}
                    onClick={() => setStaffTab('pharmacist')}
                  >
                    <Building2 size={15} />
                    Pharmacy Inbox
                  </button>
                )}
                {staffUser.role === 'admin' && (
                  <button
                    type="button"
                    className={`nav-tab ${staffTab === 'admin' ? 'active' : ''}`}
                    onClick={() => setStaffTab('admin')}
                  >
                    <Database size={15} />
                    Catalogue & Review
                  </button>
                )}
                <button
                  type="button"
                  className={`nav-tab ${staffTab === 'pharmacies' ? 'active' : ''}`}
                  onClick={() => setStaffTab('pharmacies')}
                >
                  <Map size={15} />
                  Pharmacy Map
                </button>
              </nav>

              <div className="staff-controls">
                {!showFirstTimePharmacyGate && (
                  <select
                    aria-label="Staff Account"
                    className="select-field staff-account-select"
                    value={staffUser.id}
                    onChange={(e) => handleStaffAccountChange(e.target.value)}
                  >
                    {staffProfiles.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.role.toUpperCase()}: {u.full_name}
                      </option>
                    ))}
                  </select>
                )}
                {staffTab === 'pharmacist' && onboarding.pharmacyOnboarded && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() =>
                      updateOnboarding({
                        ...onboarding,
                        pharmacyOnboarded: false,
                        activePharmacyUserId: null,
                      })
                    }
                  >
                    Switch Pharmacy
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setShowRegisterModal(true)}
                >
                  <UserPlus size={14} />
                  Register
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  title="Reset Demo Data"
                  onClick={handleResetDemo}
                >
                  <RefreshCw size={14} />
                </button>
              </div>
            </div>
          </header>

          <main className="staff-container">
            {showFirstTimePharmacyGate ? (
              <PharmacyPortalGate
                existingPharmacists={staffProfiles.filter((u) => u.role === 'pharmacist')}
                pharmacies={state.pharmacies}
                onRegisterPharmacy={async (input) => {
                  const { state: next, user } = await registerUserAccount(state, {
                    fullName: input.fullName,
                    email: input.email,
                    phone: input.phone,
                    role: 'pharmacist',
                    pharmacyDetails: input.pharmacyDetails,
                  });
                  setState(next);
                  setStaffUserId(user.id);
                  setStaffTab('pharmacist');
                  updateOnboarding({
                    ...onboarding,
                    pharmacyOnboarded: true,
                    activePharmacyUserId: user.id,
                  });
                }}
                onSelectExistingPharmacist={(userId) => {
                  setStaffUserId(userId);
                  setStaffTab('pharmacist');
                  updateOnboarding({
                    ...onboarding,
                    pharmacyOnboarded: true,
                    activePharmacyUserId: userId,
                  });
                }}
              />
            ) : (
              staffTab === 'pharmacist' &&
              staffUser.role === 'pharmacist' && (
                <PharmacistDashboard
                  currentUser={staffUser}
                  pharmacies={state.pharmacies}
                  medicines={state.medicines}
                  requests={hydratedRequests}
                  onRevealComposition={async (targetId) => {
                    const next = await revealTargetComposition(state, targetId);
                    setState(next);
                  }}
                  onSubmitReply={async (input) => {
                    const target = state.targets.find((t) => t.id === input.targetId);
                    if (!target) throw new Error('Target record not found.');
                    const next = await submitPharmacyReply(state, {
                      request: input.request,
                      target,
                      responder: staffUser,
                      availabilityStatus: input.availabilityStatus,
                      matchedBrand: input.matchedBrand,
                      priceEstimate: input.priceEstimate,
                      stockQuantity: input.stockQuantity,
                      pharmacyNotes: input.pharmacyNotes,
                    });
                    setState(next);
                  }}
                />
              )
            )}

            {staffTab === 'admin' && staffUser.role === 'admin' && (
              <AdminPortal
                currentUser={staffUser}
                medicines={state.medicines}
                dataSources={state.dataSources}
                reports={state.reports}
                pharmacies={state.pharmacies}
                onVerifyPharmacy={async (pharmacyId, status) => {
                  const next = await adminUpdatePharmacyStatus(state, pharmacyId, status, staffUser);
                  setState(next);
                }}
                onPublishMedicine={async (input) => {
                  const { state: next } = await adminPublishMedicineToCatalogue(state, staffUser, input);
                  setState(next);
                }}
                onRejectReport={async (reportId, note) => {
                  const next = await adminRejectMissingReport(state, reportId, staffUser, note);
                  setState(next);
                }}
              />
            )}

            {staffTab === 'pharmacies' && (
              <section className="card">
                <div className="card-header">
                  <div>
                    <h2 style={{ margin: 0, fontSize: 18 }}>Verified Pharmacy Network</h2>
                    <p style={{ margin: '4px 0 0', fontSize: 13.5, color: 'var(--text-secondary)' }}>
                      Verified pharmacies eligible to receive customer availability requests.
                    </p>
                  </div>
                  <span className="badge badge-verified">
                    <ShieldCheck size={13} />
                    {state.pharmacies.filter((p) => p.verification_status === 'verified').length} Verified
                  </span>
                </div>
                <PharmacyMapView
                  pharmacies={state.pharmacies}
                  userLat={19.0596}
                  userLng={72.8295}
                  selectedPharmacyIds={[]}
                  selectable={false}
                />
              </section>
            )}
          </main>
        </>
      )}

      {showEditProfileModal && (
        <CustomerOnboardingGate
          mode="modal"
          initialName={customerUser.full_name}
          initialAllergies={customerUser.allergy_issues ?? ''}
          initialNoAllergies={Boolean(customerUser.has_no_allergies)}
          onComplete={handleCustomerOnboardingComplete}
          onClose={() => setShowEditProfileModal(false)}
        />
      )}

      {showRegisterModal && (
        <AuthModal
          onClose={() => setShowRegisterModal(false)}
          onRegister={async (input) => {
            const { state: next, user } = await registerUserAccount(state, input);
            setState(next);
            if (user.role === 'customer') {
              setCustomerUserId(user.id);
              setPortalMode('customer');
              setCustomerPage('home');
              updateOnboarding({
                ...onboarding,
                customerOnboarded: true,
                activeCustomerId: user.id,
              });
            } else {
              setStaffUserId(user.id);
              setPortalMode('staff');
              setStaffTab(user.role === 'admin' ? 'admin' : 'pharmacist');
              if (user.role === 'pharmacist') {
                updateOnboarding({
                  ...onboarding,
                  pharmacyOnboarded: true,
                  activePharmacyUserId: user.id,
                });
              }
            }
          }}
        />
      )}
    </div>
  );
}

export default App;
