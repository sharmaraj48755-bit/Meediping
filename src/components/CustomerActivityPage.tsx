import { useState } from 'react';
import { Clock, Lock, Search, Trash2 } from 'lucide-react';
import { BRAND_PREFERENCE_LABELS, DOSAGE_FORM_LABELS, RELEASE_TYPE_LABELS } from '../lib/catalogueEngine';
import { evaluateReplyAvailability } from '../lib/pharmacyUtils';
import type {
  CustomerSearchLog,
  HydratedAvailabilityRequest,
  MissingMedicineReport,
  Pharmacy,
  UserProfile,
} from '../types/mediping';
import { InStockPharmacyCard } from './InStockPharmacyCard';
import { PharmacyProfileModal } from './PharmacyProfileModal';

interface CustomerActivityPageProps {
  currentUser: UserProfile;
  searchLogs: CustomerSearchLog[];
  requests: HydratedAvailabilityRequest[];
  reports: MissingMedicineReport[];
  onClearSearchActivity: () => Promise<void>;
}

export function CustomerActivityPage({
  currentUser,
  searchLogs,
  requests,
  reports,
  onClearSearchActivity,
}: CustomerActivityPageProps) {
  const [confirmClear, setConfirmClear] = useState(false);
  const [profileTarget, setProfileTarget] = useState<{
    pharmacy: Pharmacy;
    lat?: number;
    lng?: number;
  } | null>(null);

  const mySearchLogs = searchLogs.filter((l) => l.customer_id === currentUser.id);
  const myRequests = requests.filter((r) => r.customer_id === currentUser.id);
  const myReports = reports.filter((rep) => rep.reported_by === currentUser.id);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 26, letterSpacing: '-0.02em' }}>My Activity</h1>
          <p style={{ margin: '4px 0 0', fontSize: 14, color: 'var(--text-secondary)' }}>
            <Lock size={13} style={{ verticalAlign: 'middle', marginRight: 5 }} />
            Private to you — pharmacies cannot see your search history.
          </p>
        </div>

        {mySearchLogs.length > 0 && (
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            {confirmClear ? (
              <>
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  onClick={async () => {
                    await onClearSearchActivity();
                    setConfirmClear(false);
                  }}
                >
                  Confirm clear
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setConfirmClear(false)}
                >
                  Cancel
                </button>
              </>
            ) : (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setConfirmClear(true)}
              >
                <Trash2 size={14} />
                Clear Activity
              </button>
            )}
          </div>
        )}
      </div>

      <div className="desktop-activity-layout">
        {/* Submitted Requests & Pharmacy Responses */}
        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <h2 style={{ margin: 0, fontSize: 17 }}>Medicine Requests & Responses</h2>

          {myRequests.length === 0 ? (
            <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: 14 }}>
              You haven’t checked any pharmacies yet.
            </p>
          ) : (
            myRequests.map((req) => (
              <div
                key={req.id}
                style={{
                  border: '1px solid var(--border)',
                  borderRadius: 12,
                  padding: 16,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                  <div>
                    <strong style={{ fontSize: 16 }}>{req.requested_medicine_name}</strong>
                    <div style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginTop: 2 }}>
                      {req.medicine.generic_name} • {req.strength_display} •{' '}
                      {DOSAGE_FORM_LABELS[req.dosage_form]} • {RELEASE_TYPE_LABELS[req.release_type]}
                    </div>
                    <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 2 }}>
                      {BRAND_PREFERENCE_LABELS[req.brand_preference].title}
                    </div>
                  </div>
                  <div className="responsive-meta-align">
                  <span
                    className={`badge ${
                      req.status === 'completed'
                        ? 'badge-verified'
                        : req.status === 'partially_responded'
                          ? 'badge-demo'
                          : 'badge-pending'
                    }`}
                  >
                    {req.status === 'completed'
                      ? 'All replied'
                      : req.status === 'partially_responded'
                        ? 'Replies received'
                        : 'Waiting for replies'}
                  </span>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                    {new Date(req.created_at).toLocaleString()}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, paddingTop: 6, borderTop: '1px solid var(--border)' }}>
                {req.targets.map((t) => {
                  if (t.reply && t.reply.availability_status === 'in_stock') {
                    return (
                      <InStockPharmacyCard
                        key={t.id}
                        pharmacy={t.pharmacy}
                        reply={t.reply}
                        userLat={req.search_latitude}
                        userLng={req.search_longitude}
                        onViewProfile={(pharm) =>
                          setProfileTarget({
                            pharmacy: pharm,
                            lat: req.search_latitude,
                            lng: req.search_longitude,
                          })
                        }
                      />
                    );
                  }

                  const statusInfo = t.reply ? evaluateReplyAvailability(t.reply) : null;
                  return (
                    <div
                      key={t.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: 8,
                        fontSize: 13.5,
                      }}
                    >
                      <div>
                        <strong>{t.pharmacy.name}</strong>
                        {t.reply?.pharmacy_notes && (
                          <span style={{ color: 'var(--text-secondary)' }}> — {t.reply.pharmacy_notes}</span>
                        )}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        {t.reply?.price_estimate != null && (
                          <strong style={{ color: 'var(--brand-primary)' }}>
                            ₹{t.reply.price_estimate}
                          </strong>
                        )}
                        {statusInfo ? (
                          <span className={statusInfo.badgeClass}>{statusInfo.statusText}</span>
                        ) : (
                          <span className="badge badge-neutral">
                            <Clock size={12} /> Waiting
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))
        )}
        </section>

        <div className="sticky-aside" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Recent Searches */}
          <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <h2 style={{ margin: 0, fontSize: 17 }}>Recent Searches</h2>
            {mySearchLogs.length === 0 ? (
              <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: 14 }}>
                No recent searches.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {mySearchLogs.map((log) => (
                  <div
                    key={log.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: 8,
                      padding: '10px 12px',
                      border: '1px solid var(--border)',
                      borderRadius: 10,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <Search size={14} color="var(--text-muted)" />
                      <strong>{log.search_query}</strong>
                      {log.selected_label && (
                        <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                          → {log.selected_label}
                        </span>
                      )}
                    </div>
                    <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                      {new Date(log.searched_at).toLocaleDateString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Missing Medicine Reports */}
          {myReports.length > 0 && (
            <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <h2 style={{ margin: 0, fontSize: 17 }}>Reported Missing Medicines</h2>
              {myReports.map((rep) => (
                <div
                  key={rep.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 8,
                    padding: '10px 12px',
                    border: '1px solid var(--border)',
                    borderRadius: 10,
                  }}
                >
                  <div>
                    <strong>{rep.entered_name}</strong>
                    {rep.entered_strength && (
                      <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                        {' '}• {rep.entered_strength}
                      </span>
                    )}
                  </div>
                  <span
                    className={`badge ${
                      rep.status === 'approved_added'
                        ? 'badge-verified'
                        : rep.status === 'rejected'
                          ? 'badge-danger'
                          : 'badge-pending'
                    }`}
                  >
                    {rep.status === 'approved_added'
                      ? 'Added to catalogue'
                      : rep.status === 'rejected'
                        ? 'Not verified'
                        : 'Under review'}
                  </span>
                </div>
              ))}
            </section>
          )}
        </div>
      </div>

      {profileTarget && (
        <PharmacyProfileModal
          pharmacy={profileTarget.pharmacy}
          userLat={profileTarget.lat}
          userLng={profileTarget.lng}
          onClose={() => setProfileTarget(null)}
        />
      )}
    </div>
  );
}
