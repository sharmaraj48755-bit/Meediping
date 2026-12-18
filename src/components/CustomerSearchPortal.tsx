import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  LocateFixed,
  MapPin,
  Phone,
  Search,
  ShieldCheck,
  User,
} from 'lucide-react';
import {
  BRAND_PREFERENCE_LABELS,
  DOSAGE_FORM_LABELS,
  RELEASE_TYPE_LABELS,
  searchCatalogue,
} from '../lib/catalogueEngine';
import {
  computeSafeDistanceKm,
  evaluateOpeningStatus,
  evaluateReplyAvailability,
  formatFieldOrNA,
  formatLastConfirmedTime,
  formatPharmacyLocality,
} from '../lib/pharmacyUtils';
import type {
  BrandPreference,
  EnrichedMedicine,
  HydratedAvailabilityRequest,
  MedicineBrand,
  Pharmacy,
  SearchMatch,
} from '../types/mediping';
import { InStockPharmacyCard } from './InStockPharmacyCard';
import { PharmacyMapView } from './PharmacyMapView';
import { PharmacyProfileModal } from './PharmacyProfileModal';
import { VerificationBadge } from './StatusBadges';

interface CustomerSearchPortalProps {
  customerName?: string;
  customerAllergies?: string;
  customerHasNoAllergies?: boolean;
  onEditProfile?: () => void;
  medicines: EnrichedMedicine[];
  pharmacies: Pharmacy[];
  requests: HydratedAvailabilityRequest[];
  onLogSearch: (input: {
    query: string;
    matchedCount: number;
    selectedMedicineId?: string | null;
    selectedBrandId?: string | null;
    selectedLabel?: string | null;
  }) => Promise<void>;
  onSendAvailabilityRequest: (input: {
    medicine: EnrichedMedicine;
    selectedBrand: MedicineBrand;
    brandPreference: BrandPreference;
    quantityRequested: number;
    customerNotes?: string;
    targetPharmacyIds: string[];
    searchLat: number;
    searchLng: number;
  }) => Promise<string>;
  onReportMissingMedicine: (input: {
    enteredName: string;
    enteredStrength?: string;
    additionalNotes?: string;
  }) => Promise<void>;
}

const DEFAULT_LAT = 19.0596;
const DEFAULT_LNG = 72.8295;

const SIMPLE_PREF_OPTIONS: Array<{ value: BrandPreference; label: string }> = [
  { value: 'exact_brand_only', label: 'Exact brand only' },
  { value: 'any_brand_acceptable', label: 'Any brand is acceptable' },
  { value: 'preferred_brand_others_shown', label: 'Preferred brand, others also shown' },
];

export function CustomerSearchPortal({
  customerName,
  customerAllergies,
  customerHasNoAllergies,
  onEditProfile,
  medicines,
  pharmacies,
  requests,
  onLogSearch,
  onSendAvailabilityRequest,
  onReportMissingMedicine,
}: CustomerSearchPortalProps) {
  const [queryInput, setQueryInput] = useState('');
  const [selectedMatch, setSelectedMatch] = useState<SearchMatch | null>(null);
  const [brandPreference, setBrandPreference] = useState<BrandPreference>('exact_brand_only');
  const [locationText, setLocationText] = useState('Bandra West, Mumbai');
  const [coords, setCoords] = useState<{ lat: number; lng: number }>({
    lat: DEFAULT_LAT,
    lng: DEFAULT_LNG,
  });
  const [locating, setLocating] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeRequestCode, setActiveRequestCode] = useState<string | null>(null);
  const [showMapOnResults, setShowMapOnResults] = useState(false);
  const [profilePharmacy, setProfilePharmacy] = useState<Pharmacy | null>(null);

  // Simple missing medicine modal
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportName, setReportName] = useState('');
  const [reportStrength, setReportStrength] = useState('');
  const [reportNotes, setReportNotes] = useState('');
  const [reportSubmitted, setReportSubmitted] = useState(false);

  const trimmedQuery = queryInput.trim();

  const matches = useMemo(() => {
    if (!trimmedQuery) return [];
    return searchCatalogue(trimmedQuery, medicines, {
      includeDemo: true,
      includePendingReview: true,
    });
  }, [trimmedQuery, medicines]);

  const verifiedMatches = useMemo(
    () => matches.filter((m) => m.medicine.verification_status === 'verified'),
    [matches]
  );

  const verifiedNearbyPharmacies = useMemo(() => {
    return pharmacies
      .filter((p) => p.verification_status === 'verified')
      .map((p) => ({
        ...p,
        distanceKm: computeSafeDistanceKm(coords.lat, coords.lng, p.latitude, p.longitude),
      }))
      .sort((a, b) => (a.distanceKm ?? Number.MAX_SAFE_INTEGER) - (b.distanceKm ?? Number.MAX_SAFE_INTEGER));
  }, [pharmacies, coords]);

  const activeRequest = useMemo(
    () => requests.find((r) => r.request_code === activeRequestCode) ?? null,
    [requests, activeRequestCode]
  );

  const previewMatch = selectedMatch ?? (matches.length === 1 ? matches[0] : null);

  const matchedAllergyTerms = useMemo(() => {
    if (!previewMatch || !customerAllergies || customerHasNoAllergies) return [];
    const tokens = customerAllergies
      .split(/[,;\n]+/)
      .map((t) => t.trim().toLowerCase())
      .filter((t) => t.length >= 3);
    if (tokens.length === 0) return [];

    const haystack = [
      previewMatch.medicine.generic_name,
      previewMatch.matchedBrand.brand_name,
      ...previewMatch.medicine.ingredients.map((i) => i.active_ingredient),
    ]
      .join(' ')
      .toLowerCase();

    return tokens.filter((tok) => {
      if (haystack.includes(tok)) return true;
      const words = tok.split(/\s+/).filter((w) => w.length >= 4);
      return words.some((w) => haystack.includes(w));
    });
  }, [previewMatch, customerAllergies, customerHasNoAllergies]);

  const handleUseCurrentLocation = () => {
    setErrorMsg(null);
    if (!navigator.geolocation) {
      setLocationText('Current location (Bandra West, Mumbai)');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocationText('Current location detected');
        setLocating(false);
      },
      () => {
        setCoords({ lat: DEFAULT_LAT, lng: DEFAULT_LNG });
        setLocationText('Bandra West, Mumbai (default area)');
        setLocating(false);
      },
      { timeout: 5000 }
    );
  };

  const handleSelectMatch = (match: SearchMatch) => {
    setSelectedMatch(match);
    setErrorMsg(null);
  };

  const handleFindMedicine = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setReportSubmitted(false);

    if (!trimmedQuery) {
      setErrorMsg('Please enter a medicine name.');
      return;
    }

    // Auto-select if there is only one verified match and user hasn't picked yet
    let chosen = selectedMatch;
    if (!chosen && verifiedMatches.length === 1 && matches.length === 1) {
      chosen = verifiedMatches[0];
      setSelectedMatch(chosen);
    }

    if (!chosen) {
      await onLogSearch({
        query: trimmedQuery,
        matchedCount: matches.length,
      });

      if (verifiedMatches.length === 0) {
        setErrorMsg(
          'No verified match was found in our catalogue. You can report this medicine below for review.'
        );
      } else {
        setErrorMsg('Please tap the exact medicine from the list below before continuing.');
      }
      return;
    }

    if (chosen.medicine.verification_status !== 'verified') {
      setErrorMsg(
        'This is only a demo sample record and cannot be sent to pharmacies. Please select a verified medicine or report the missing one.'
      );
      return;
    }

    if (verifiedNearbyPharmacies.length === 0) {
      setErrorMsg('No verified pharmacies are available in your area right now.');
      return;
    }

    setSubmitting(true);
    try {
      await onLogSearch({
        query: trimmedQuery,
        matchedCount: matches.length,
        selectedMedicineId: chosen.medicine.id,
        selectedBrandId: chosen.matchedBrand.id,
        selectedLabel: `${chosen.matchedBrand.brand_name} (${chosen.medicine.strength_display})`,
      });

      const code = await onSendAvailabilityRequest({
        medicine: chosen.medicine,
        selectedBrand: chosen.matchedBrand,
        brandPreference,
        quantityRequested: 1,
        customerNotes: locationText ? `Area: ${locationText}` : undefined,
        targetPharmacyIds: verifiedNearbyPharmacies.map((p) => p.id),
        searchLat: coords.lat,
        searchLng: coords.lng,
      });

      setActiveRequestCode(code);
      setShowMapOnResults(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitMissingReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportName.trim()) return;
    await onReportMissingMedicine({
      enteredName: reportName,
      enteredStrength: reportStrength,
      additionalNotes: reportNotes,
    });
    setShowReportModal(false);
    setReportSubmitted(true);
    setErrorMsg(null);
  };

  // ============================================================================
  // VIEW 2: Clean, Easy-to-Understand Results Page
  // ============================================================================
  if (activeRequest) {
    const sortedTargets = [...activeRequest.targets].sort((a, b) => {
      const rank = (t: typeof a) => {
        if (!t.reply) return 3;
        if (t.reply.availability_status === 'in_stock') return 0;
        if (t.reply.availability_status === 'limited_stock') return 1;
        if (t.reply.availability_status === 'order_available') return 2;
        return 4;
      };
      return rank(a) - rank(b);
    });

    const repliedCount = activeRequest.targets.filter((t) => Boolean(t.reply)).length;

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        <div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              setActiveRequestCode(null);
              setSelectedMatch(null);
              setQueryInput('');
            }}
          >
            <ArrowLeft size={15} />
            Search another medicine
          </button>
        </div>

        <div className="desktop-results-layout">
          <div className="sticky-aside" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* Summary Header Card */}
            <section className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--brand-primary)', marginBottom: 4 }}>
                    Request sent to {activeRequest.targets.length} nearby verified pharmacies
                  </div>
                  <h1 style={{ margin: 0, fontSize: 22, letterSpacing: '-0.02em' }}>
                    {activeRequest.requested_medicine_name}
                  </h1>
                  <p style={{ margin: '6px 0 0', fontSize: 14, color: 'var(--text-secondary)' }}>
                    {activeRequest.medicine.generic_name} • {activeRequest.strength_display} •{' '}
                    {DOSAGE_FORM_LABELS[activeRequest.dosage_form]} •{' '}
                    {RELEASE_TYPE_LABELS[activeRequest.release_type]}
                  </p>
                  <p style={{ margin: '6px 0 0', fontSize: 13.5, color: 'var(--text-muted)' }}>
                    Brand preference: <strong>{BRAND_PREFERENCE_LABELS[activeRequest.brand_preference].title}</strong>
                  </p>
                </div>

                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setShowMapOnResults((v) => !v)}
                >
                  <MapPin size={15} />
                  {showMapOnResults ? 'Hide map' : 'Show on map'}
                </button>
              </div>
            </section>

            {showMapOnResults && (
              <section className="card">
                <PharmacyMapView
                  pharmacies={pharmacies}
                  userLat={coords.lat}
                  userLng={coords.lng}
                  selectedPharmacyIds={activeRequest.targets.map((t) => t.pharmacy_id)}
                  selectable={false}
                />
              </section>
            )}
          </div>

          {/* Pharmacy Responses */}
          <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 4px' }}>
              <h2 style={{ margin: 0, fontSize: 17 }}>
                Pharmacy Responses ({repliedCount} of {activeRequest.targets.length} replied)
              </h2>
            </div>

          {sortedTargets.map((target) => {
            const reply = target.reply;
            if (reply && reply.availability_status === 'in_stock') {
              return (
                <InStockPharmacyCard
                  key={target.id}
                  pharmacy={target.pharmacy}
                  reply={reply}
                  userLat={coords.lat}
                  userLng={coords.lng}
                  onViewProfile={(pharm) => setProfilePharmacy(pharm)}
                />
              );
            }

            const dist = computeSafeDistanceKm(
              coords.lat,
              coords.lng,
              target.pharmacy.latitude,
              target.pharmacy.longitude
            );
            const availability = evaluateReplyAvailability(reply);
            const opening = evaluateOpeningStatus(target.pharmacy.opening_hours);

            return (
              <div
                key={target.id}
                className="card-compact"
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  gap: 16,
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <strong style={{ fontSize: 16 }}>{target.pharmacy.name}</strong>
                    {target.pharmacy.verification_status === 'verified' && (
                      <span className="badge badge-verified">
                        <ShieldCheck size={12} />
                        MediPing Verified
                      </span>
                    )}
                    <span className="badge badge-neutral">
                      {dist !== null ? `${dist} km away` : 'Distance: Not available'}
                    </span>
                  </div>
                  <div style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>
                    {formatPharmacyLocality(target.pharmacy)} • {formatFieldOrNA(target.pharmacy.address)}
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--text-muted)', display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <Phone size={13} /> {formatFieldOrNA(target.pharmacy.phone)}
                    </span>
                    <span>
                      {opening.hoursDisplay} ({opening.statusLabel})
                    </span>
                  </div>

                  {reply?.pharmacy_notes && (
                    <div style={{ fontSize: 13.5, color: 'var(--text-primary)', marginTop: 4 }}>
                      “{reply.pharmacy_notes}”
                    </div>
                  )}

                  <div>
                    <button
                      type="button"
                      onClick={() => setProfilePharmacy(target.pharmacy)}
                      style={{
                        background: 'transparent',
                        border: 'none',
                        padding: 0,
                        color: 'var(--brand-primary)',
                        fontSize: 13,
                        fontWeight: 600,
                        textDecoration: 'underline',
                      }}
                    >
                      View Pharmacy Profile
                    </button>
                  </div>
                </div>

                <div className="in-stock-status">
                  {reply ? (
                    <>
                      <span className={availability.badgeClass}>{availability.statusText}</span>
                      <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        Updated: {formatLastConfirmedTime(reply.replied_at)}
                      </span>
                      {reply.matched_brand_name && (
                        <div style={{ fontSize: 13.5, fontWeight: 600 }}>
                          {reply.matched_brand_name}
                        </div>
                      )}
                      {reply.price_estimate != null && (
                        <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--brand-primary)' }}>
                          ₹{reply.price_estimate}
                        </div>
                      )}
                    </>
                  ) : (
                    <span className="badge badge-neutral">
                      <Clock size={12} />
                      Waiting for reply
                    </span>
                  )}
                </div>
              </div>
            );
          })}
          </section>
        </div>

        {profilePharmacy && (
          <PharmacyProfileModal
            pharmacy={profilePharmacy}
            userLat={coords.lat}
            userLng={coords.lng}
            onClose={() => setProfilePharmacy(null)}
          />
        )}
      </div>
    );
  }

  // ============================================================================
  // VIEW 1: Minimal, Friendly Customer Homepage
  // ============================================================================
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <div style={{ textAlign: 'center', paddingTop: 8 }}>
        <h1 className="hero-title">
          Find your medicine nearby
        </h1>
        <p className="hero-subtitle">
          Search a medicine, enter your area, and check real-time availability across nearby verified pharmacies.
        </p>
      </div>

      {customerName && (
        <div
          className="card-compact"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            flexWrap: 'wrap',
            padding: '12px 16px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', fontSize: 13.5 }}>
            <User size={16} color="var(--brand-primary)" />
            <span>
              Hi, <strong>{customerName}</strong>
            </span>
            <span style={{ color: 'var(--border-strong)' }}>•</span>
            {customerAllergies && !customerHasNoAllergies ? (
              <span className="badge badge-pending">
                <AlertTriangle size={12} />
                Allergies: {customerAllergies}
              </span>
            ) : (
              <span className="badge badge-verified">
                No known allergies
              </span>
            )}
          </div>
          {onEditProfile && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={onEditProfile}
            >
              Edit Name / Allergies
            </button>
          )}
        </div>
      )}

      <div className="desktop-search-layout">
        <form onSubmit={handleFindMedicine} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        {/* 1. Medicine Search Bar */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <label htmlFor="medicine-search" style={{ fontSize: 14, fontWeight: 700 }}>
            1. Medicine name
          </label>
          <div style={{ position: 'relative' }}>
            <Search
              size={18}
              style={{
                position: 'absolute',
                left: 14,
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--text-muted)',
              }}
            />
            <input
              id="medicine-search"
              className="input-field"
              style={{ paddingLeft: 42, fontSize: 16 }}
              value={queryInput}
              onChange={(e) => {
                setQueryInput(e.target.value);
                setSelectedMatch(null);
                setErrorMsg(null);
                setReportSubmitted(false);
              }}
              placeholder="e.g., Dolo 650, Glycomet, Augmentin, or Paracetamol"
            />
          </div>

          {/* Matching catalogue options when typing */}
          {trimmedQuery && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 4 }}>
              {matches.length === 0 ? (
                <div className="banner banner-warning" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
                  <span>
                    No verified match found for <strong>“{trimmedQuery}”</strong>.
                  </span>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      setReportName(trimmedQuery);
                      setReportStrength('');
                      setReportNotes('');
                      setShowReportModal(true);
                    }}
                  >
                    Report missing medicine
                  </button>
                </div>
              ) : (
                <>
                  {matches.length > 1 && !selectedMatch && (
                    <div style={{ fontSize: 13, color: 'var(--text-secondary)', fontWeight: 600 }}>
                      Select the exact medicine you need:
                    </div>
                  )}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {matches.map((match) => {
                      const isSelected =
                        selectedMatch?.medicine.id === match.medicine.id &&
                        selectedMatch?.matchedBrand.id === match.matchedBrand.id;

                      return (
                        <button
                          key={`${match.medicine.id}-${match.matchedBrand.id}`}
                          type="button"
                          onClick={() => handleSelectMatch(match)}
                          style={{
                            textAlign: 'left',
                            padding: '12px 14px',
                            borderRadius: 10,
                            border: `1.5px solid ${isSelected ? 'var(--brand-primary)' : 'var(--border)'}`,
                            background: isSelected ? 'var(--brand-light)' : '#ffffff',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: 12,
                          }}
                        >
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                              <strong style={{ fontSize: 15, color: 'var(--text-primary)' }}>
                                {match.matchedBrand.brand_name}
                              </strong>
                              <VerificationBadge status={match.medicine.verification_status} />
                            </div>
                            <div style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginTop: 2 }}>
                              {match.medicine.generic_name} • {match.medicine.strength_display} •{' '}
                              {DOSAGE_FORM_LABELS[match.medicine.dosage_form]} •{' '}
                              {RELEASE_TYPE_LABELS[match.medicine.release_type]}
                            </div>
                          </div>
                          {isSelected && <CheckCircle2 size={19} color="var(--brand-primary)" />}
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        {/* 2. Location Input + Optional Current Location */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <label htmlFor="location-input" style={{ fontSize: 14, fontWeight: 700 }}>
            2. Your location
          </label>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <div style={{ position: 'relative', flex: '1 1 260px' }}>
              <MapPin
                size={17}
                style={{
                  position: 'absolute',
                  left: 14,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--text-muted)',
                }}
              />
              <input
                id="location-input"
                className="input-field"
                style={{ paddingLeft: 40 }}
                value={locationText}
                onChange={(e) => setLocationText(e.target.value)}
                placeholder="Neighborhood, city, or pincode"
              />
            </div>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleUseCurrentLocation}
              disabled={locating}
            >
              <LocateFixed size={16} />
              {locating ? 'Locating...' : 'Use current location'}
            </button>
          </div>
        </div>

        {/* 3. Simple Brand Preference */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <label style={{ fontSize: 14, fontWeight: 700 }}>3. Brand preference</label>
          <div className="grid-3" style={{ gap: 10 }}>
            {SIMPLE_PREF_OPTIONS.map((opt) => {
              const active = brandPreference === opt.value;
              return (
                <label
                  key={opt.value}
                  style={{
                    border: `1.5px solid ${active ? 'var(--brand-primary)' : 'var(--border)'}`,
                    background: active ? 'var(--brand-light)' : '#ffffff',
                    borderRadius: 10,
                    padding: '11px 12px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    cursor: 'pointer',
                    fontSize: 13.5,
                    fontWeight: active ? 700 : 500,
                  }}
                >
                  <input
                    type="radio"
                    name="simpleBrandPref"
                    checked={active}
                    onChange={() => setBrandPreference(opt.value)}
                  />
                  <span>{opt.label}</span>
                </label>
              );
            })}
          </div>
        </div>

        {matchedAllergyTerms.length > 0 && (
          <div className="banner banner-danger">
            <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
            <div>
              <strong>Allergy Reminder:</strong> You listed{' '}
              <strong>{matchedAllergyTerms.join(', ')}</strong> in your allergy profile, which matches{' '}
              <strong>{previewMatch?.medicine.generic_name}</strong>. Please confirm with a pharmacist or doctor before requesting or taking this medicine.
            </div>
          </div>
        )}

        {errorMsg && <div className="banner banner-warning">{errorMsg}</div>}

        {reportSubmitted && (
          <div className="banner banner-success">
            <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>
              Thank you — we’ve sent this medicine to our review team so it can be verified and added.
            </span>
          </div>
        )}

        {/* 4. One Find Medicine Button */}
        <button
          type="submit"
          className="btn btn-primary btn-lg"
          disabled={submitting}
          style={{ width: '100%' }}
        >
          <Search size={18} />
          {submitting ? 'Checking nearby pharmacies...' : 'Find Medicine'}
        </button>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            fontSize: 12.5,
            color: 'var(--text-muted)',
          }}
        >
          <ShieldCheck size={14} color="var(--brand-primary)" />
          <span>
            Automatically checks {verifiedNearbyPharmacies.length} nearby MediPing-verified pharmacies.
          </span>
        </div>
      </form>

        {/* Nearby Verified Pharmacies Sidebar (2nd column on desktop, stacked below on mobile/tablet) */}
        <aside className="card sticky-aside" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <h2 style={{ margin: 0, fontSize: 17 }}>Nearby Verified Pharmacies</h2>
            <span className="badge badge-verified">
              <ShieldCheck size={12} />
              {verifiedNearbyPharmacies.length} Active
            </span>
          </div>
          <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text-secondary)' }}>
            Only drug-license verified pharmacies near <strong>{locationText || 'your area'}</strong> receive your availability request.
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {verifiedNearbyPharmacies.map((p) => {
              const opening = evaluateOpeningStatus(p.opening_hours);
              return (
                <div
                  key={p.id}
                  className="card-compact"
                  style={{ padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 4 }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <strong style={{ fontSize: 14 }}>{p.name}</strong>
                    <span className="badge badge-neutral">
                      {p.distanceKm !== null ? `${p.distanceKm} km` : 'Nearby'}
                    </span>
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                    {formatPharmacyLocality(p)} • {opening.statusLabel}
                  </div>
                </div>
              );
            })}
          </div>
        </aside>
      </div>

      {/* Simple Missing Medicine Modal */}
      {showReportModal && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <h2 style={{ margin: '0 0 6px', fontSize: 19 }}>Report a missing medicine</h2>
            <p style={{ margin: '0 0 16px', fontSize: 14, color: 'var(--text-secondary)' }}>
              Tell us what you are looking for. Our team verifies it from official sources before adding it.
            </p>
            <form onSubmit={handleSubmitMissingReport} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label style={{ fontSize: 13, fontWeight: 600 }}>Medicine name *</label>
                <input
                  className="input-field"
                  value={reportName}
                  onChange={(e) => setReportName(e.target.value)}
                  required
                />
              </div>
              <div>
                <label style={{ fontSize: 13, fontWeight: 600 }}>Strength or form (if known)</label>
                <input
                  className="input-field"
                  value={reportStrength}
                  onChange={(e) => setReportStrength(e.target.value)}
                  placeholder="e.g., 10 mg tablet"
                />
              </div>
              <div>
                <label style={{ fontSize: 13, fontWeight: 600 }}>Notes (optional)</label>
                <textarea
                  className="textarea-field"
                  rows={2}
                  value={reportNotes}
                  onChange={(e) => setReportNotes(e.target.value)}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowReportModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Submit for review
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
