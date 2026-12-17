import { useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Clock,
  Eye,
  Lock,
  Pill,
  Send,
  ShieldAlert,
} from 'lucide-react';
import {
  DOSAGE_FORM_LABELS,
  RELEASE_TYPE_LABELS,
  formatVerificationDate,
  getBrandsForPreference,
} from '../lib/catalogueEngine';
import type {
  AvailabilityStatus,
  EnrichedMedicine,
  HydratedAvailabilityRequest,
  MedicineBrand,
  Pharmacy,
  UserProfile,
} from '../types/mediping';
import {
  AvailabilityBadge,
  BrandPreferenceBadge,
  PharmacyStatusBadge,
  VerificationBadge,
} from './StatusBadges';

interface PharmacistDashboardProps {
  currentUser: UserProfile;
  pharmacies: Pharmacy[];
  medicines: EnrichedMedicine[];
  requests: HydratedAvailabilityRequest[];
  onRevealComposition: (targetId: string) => Promise<void>;
  onSubmitReply: (input: {
    request: HydratedAvailabilityRequest;
    targetId: string;
    availabilityStatus: AvailabilityStatus;
    matchedBrand?: MedicineBrand | null;
    priceEstimate?: number | null;
    stockQuantity?: number | null;
    pharmacyNotes?: string;
  }) => Promise<void>;
}

export function PharmacistDashboard({
  currentUser,
  pharmacies,
  medicines,
  requests,
  onRevealComposition,
  onSubmitReply,
}: PharmacistDashboardProps) {
  const myPharmacies = pharmacies.filter((p) => p.owner_id === currentUser.id);
  const [selectedPharmacyId, setSelectedPharmacyId] = useState<string>(
    () => myPharmacies[0]?.id ?? ''
  );

  // Per-target local draft form state
  const [replyDrafts, setReplyDrafts] = useState<
    Record<
      string,
      {
        status: AvailabilityStatus;
        brandId: string;
        price: string;
        stock: string;
        notes: string;
      }
    >
  >({});
  const [replyErrors, setReplyErrors] = useState<Record<string, string>>({});
  const [submittingId, setSubmittingId] = useState<string | null>(null);

  const activePharmacy =
    myPharmacies.find((p) => p.id === selectedPharmacyId) ?? myPharmacies[0] ?? null;

  const incomingItems = activePharmacy
    ? requests
        .map((req) => {
          const target = req.targets.find((t) => t.pharmacy_id === activePharmacy.id);
          return target ? { req, target } : null;
        })
        .filter((x): x is NonNullable<typeof x> => x !== null)
    : [];

  if (myPharmacies.length === 0) {
    return (
      <div className="card">
        <div className="banner banner-warning">
          <ShieldAlert size={18} />
          <div>
            <strong>No pharmacy profile linked to this account.</strong> Register a pharmacy using the Register button to submit your drug license for Admin verification.
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Pharmacy Header & Verification State */}
      <section className="card">
        <div className="card-header" style={{ marginBottom: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <Building2 size={22} color="var(--brand-primary)" />
            <div>
              <h2 style={{ margin: 0, fontSize: 18 }}>
                {activePharmacy?.name}
              </h2>
              <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                License: <span className="mono">{activePharmacy?.license_number}</span> •{' '}
                {activePharmacy?.address}, {activePharmacy?.city}
              </div>
            </div>
            {activePharmacy && <PharmacyStatusBadge status={activePharmacy.verification_status} />}
          </div>

          {myPharmacies.length > 1 && (
            <select
              className="select-field"
              style={{ width: 'auto', minWidth: 220 }}
              value={activePharmacy?.id}
              onChange={(e) => setSelectedPharmacyId(e.target.value)}
            >
              {myPharmacies.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.verification_status})
                </option>
              ))}
            </select>
          )}
        </div>

        {activePharmacy?.verification_status !== 'verified' ? (
          <div className="banner banner-warning">
            <Clock size={17} style={{ flexShrink: 0, marginTop: 2 }} />
            <div>
              <strong>Verification Pending:</strong> Only verified pharmacies receive customer availability requests. An Administrator must approve license{' '}
              <span className="mono">{activePharmacy?.license_number}</span> before requests arrive here.
            </div>
          </div>
        ) : (
          <div className="banner banner-info">
            <Lock size={17} style={{ flexShrink: 0, marginTop: 2 }} />
            <div>
              <strong>Verified Pharmacy Inbox & Privacy Guard:</strong> You see only direct availability requests sent to your pharmacy. Customer private search histories are never visible to pharmacies.
            </div>
          </div>
        )}
      </section>

      {/* Incoming Availability Requests */}
      <section style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <h3 style={{ margin: 0, fontSize: 17 }}>
          Incoming Availability Requests ({incomingItems.length})
        </h3>

        {incomingItems.length === 0 ? (
          <div className="card">
            <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: 14 }}>
              No availability requests have been targeted to {activePharmacy?.name} yet.
            </p>
          </div>
        ) : (
          incomingItems.map(({ req, target }) => {
            const allowedBrands = req.selected_brand
              ? getBrandsForPreference(req.medicine, req.selected_brand, medicines, req.brand_preference)
              : req.medicine.brands;

            const draft = replyDrafts[target.id] ?? {
              status: target.reply?.availability_status ?? 'in_stock',
              brandId:
                target.reply?.matched_brand_id ??
                req.selected_brand?.id ??
                allowedBrands[0]?.id ??
                '',
              price: target.reply?.price_estimate != null ? String(target.reply.price_estimate) : '',
              stock: target.reply?.stock_quantity != null ? String(target.reply.stock_quantity) : '',
              notes: target.reply?.pharmacy_notes ?? '',
            };

            const setDraft = (patch: Partial<typeof draft>) => {
              setReplyDrafts((prev) => ({
                ...prev,
                [target.id]: { ...draft, ...patch },
              }));
            };

            const handleReplySubmit = async (e: React.FormEvent) => {
              e.preventDefault();
              setReplyErrors((prev) => ({ ...prev, [target.id]: '' }));
              setSubmittingId(target.id);
              try {
                const chosenBrand =
                  draft.status === 'out_of_stock'
                    ? null
                    : allowedBrands.find((b) => b.id === draft.brandId) ?? null;

                await onSubmitReply({
                  request: req,
                  targetId: target.id,
                  availabilityStatus: draft.status,
                  matchedBrand: chosenBrand,
                  priceEstimate: draft.price ? Number(draft.price) : null,
                  stockQuantity: draft.stock ? Number(draft.stock) : null,
                  pharmacyNotes: draft.notes,
                });
              } catch (err) {
                setReplyErrors((prev) => ({
                  ...prev,
                  [target.id]: err instanceof Error ? err.message : 'Failed to send reply.',
                }));
              } finally {
                setSubmittingId(null);
              }
            };

            return (
              <div key={target.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {/* Required Pharmacist View Fields (Section D) */}
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    gap: 12,
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span className="mono badge badge-neutral">Request ID: {req.request_code}</span>
                      <strong style={{ fontSize: 16.5 }}>{req.requested_medicine_name}</strong>
                      <BrandPreferenceBadge preference={req.brand_preference} />
                      {target.reply && <AvailabilityBadge status={target.reply.availability_status} />}
                    </div>

                    <div className="grid-3" style={{ gap: 10, marginTop: 4, fontSize: 13.5 }}>
                      <div>
                        <span style={{ color: 'var(--text-muted)' }}>Strength:</span>{' '}
                        <strong>{req.strength_display}</strong>
                      </div>
                      <div>
                        <span style={{ color: 'var(--text-muted)' }}>Dosage Form:</span>{' '}
                        <strong>{DOSAGE_FORM_LABELS[req.dosage_form]}</strong>
                      </div>
                      <div>
                        <span style={{ color: 'var(--text-muted)' }}>Release Type:</span>{' '}
                        <strong>{RELEASE_TYPE_LABELS[req.release_type]}</strong>
                      </div>
                    </div>

                    <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                      Customer: <strong>{req.customer_name}</strong> • Quantity Requested:{' '}
                      <strong>{req.quantity_requested}</strong> • Request Timestamp:{' '}
                      <strong>{new Date(req.created_at).toLocaleString()}</strong>
                    </div>

                    {req.customer_notes && (
                      <div style={{ fontSize: 13, color: 'var(--text-secondary)', fontStyle: 'italic' }}>
                        Customer note: “{req.customer_notes}”
                      </div>
                    )}
                  </div>

                  {/* Separate View Composition Button — Composition hidden until clicked! */}
                  <div>
                    {!target.composition_revealed ? (
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => onRevealComposition(target.id)}
                      >
                        <Eye size={15} />
                        View Composition
                      </button>
                    ) : (
                      <span className="badge badge-verified">
                        <CheckCircle2 size={13} />
                        Composition Viewed
                      </span>
                    )}
                  </div>
                </div>

                {/* Composition Panel — ONLY rendered after clicking View Composition */}
                {target.composition_revealed && (
                  <div
                    style={{
                      background: '#f8fafc',
                      border: '1px solid #cbd5e1',
                      borderRadius: 10,
                      padding: 14,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 8,
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: 8,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 700, fontSize: 13.5 }}>
                        <Pill size={15} color="var(--brand-primary)" />
                        Verified Active Composition ({req.medicine.catalogue_code} • Generic: {req.medicine.generic_name})
                      </div>
                      <VerificationBadge status={req.medicine.verification_status} />
                    </div>

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                      {req.medicine.ingredients.map((ing) => (
                        <span key={ing.id} className="badge badge-neutral" style={{ fontSize: 12.5 }}>
                          {ing.active_ingredient}
                          {ing.salt_form ? ` (${ing.salt_form})` : ''}:{' '}
                          <strong>
                            {ing.strength_value} {ing.strength_unit}
                          </strong>
                        </span>
                      ))}
                    </div>

                    {req.medicine.is_combination && req.medicine.combination_ingredients_summary && (
                      <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                        Combination Formulation: <strong>{req.medicine.combination_ingredients_summary}</strong>
                      </div>
                    )}

                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      Data Source: {req.medicine.data_source.source_name} • Last Verified:{' '}
                      {formatVerificationDate(req.medicine.last_verified_at)}
                    </div>
                  </div>
                )}

                {/* Pharmacist Reply Form */}
                <form
                  onSubmit={handleReplySubmit}
                  style={{
                    borderTop: '1px solid var(--border)',
                    paddingTop: 14,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                  }}
                >
                  <div className="grid-3" style={{ gap: 10 }}>
                    <div>
                      <label style={{ fontSize: 12, fontWeight: 600 }}>Availability Status</label>
                      <select
                        className="select-field"
                        value={draft.status}
                        onChange={(e) => setDraft({ status: e.target.value as AvailabilityStatus })}
                      >
                        <option value="in_stock">In Stock</option>
                        <option value="limited_stock">Limited Stock</option>
                        <option value="order_available">Available on Order</option>
                        <option value="out_of_stock">Out of Stock</option>
                      </select>
                    </div>

                    <div>
                      <label style={{ fontSize: 12, fontWeight: 600 }}>
                        Confirmed Brand{' '}
                        {req.brand_preference === 'exact_brand_only' ? '(Locked: Exact Brand Only)' : ''}
                      </label>
                      <select
                        className="select-field"
                        value={draft.brandId}
                        disabled={
                          draft.status === 'out_of_stock' ||
                          req.brand_preference === 'exact_brand_only'
                        }
                        onChange={(e) => setDraft({ brandId: e.target.value })}
                      >
                        {allowedBrands.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.brand_name} ({b.manufacturer})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="grid-2" style={{ gap: 8 }}>
                      <div>
                        <label style={{ fontSize: 12, fontWeight: 600 }}>Est. Price (₹)</label>
                        <input
                          type="number"
                          min={0}
                          step="0.5"
                          className="input-field"
                          value={draft.price}
                          onChange={(e) => setDraft({ price: e.target.value })}
                          placeholder="e.g., 95"
                        />
                      </div>
                      <div>
                        <label style={{ fontSize: 12, fontWeight: 600 }}>Qty Available</label>
                        <input
                          type="number"
                          min={0}
                          className="input-field"
                          value={draft.stock}
                          onChange={(e) => setDraft({ stock: e.target.value })}
                          placeholder="e.g., 5"
                        />
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                    <input
                      className="input-field"
                      style={{ flex: '1 1 280px' }}
                      value={draft.notes}
                      onChange={(e) => setDraft({ notes: e.target.value })}
                      placeholder="Optional pharmacy note (counter pickup window, pack size, etc.)..."
                    />
                    <button
                      type="submit"
                      className="btn btn-primary"
                      disabled={
                        submittingId === target.id ||
                        activePharmacy?.verification_status !== 'verified'
                      }
                    >
                      <Send size={14} />
                      {target.reply ? 'Update Reply' : 'Send Availability Reply'}
                    </button>
                  </div>

                  {replyErrors[target.id] && (
                    <div className="banner banner-danger">{replyErrors[target.id]}</div>
                  )}
                </form>
              </div>
            );
          })
        )}
      </section>
    </div>
  );
}
