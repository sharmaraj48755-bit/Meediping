import { Clock, ExternalLink, MapPin, Phone, ShieldCheck, X } from 'lucide-react';
import {
  computeSafeDistanceKm,
  evaluateOpeningStatus,
  formatFieldOrNA,
  formatPharmacyLocality,
  getDialHref,
  getGoogleMapsDirectionsUrl,
  hasValidCoordinates,
} from '../lib/pharmacyUtils';
import { formatVerificationDate } from '../lib/catalogueEngine';
import type { Pharmacy } from '../types/mediping';

interface PharmacyProfileModalProps {
  pharmacy: Pharmacy;
  userLat?: number | null;
  userLng?: number | null;
  onClose: () => void;
}

export function PharmacyProfileModal({
  pharmacy,
  userLat,
  userLng,
  onClose,
}: PharmacyProfileModalProps) {
  const directionsUrl = getGoogleMapsDirectionsUrl(pharmacy.latitude, pharmacy.longitude);
  const dialHref = getDialHref(pharmacy.phone);
  const distanceKm = computeSafeDistanceKm(userLat, userLng, pharmacy.latitude, pharmacy.longitude);
  const opening = evaluateOpeningStatus(pharmacy.opening_hours);
  const hasCoords = hasValidCoordinates(pharmacy.latitude, pharmacy.longitude);

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={pharmacy.name}>
      <div className="modal-card" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div className="card-header" style={{ marginBottom: 0 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <h2 style={{ margin: 0, fontSize: 20 }}>{pharmacy.name}</h2>
              {pharmacy.verification_status === 'verified' && (
                <span className="badge badge-verified">
                  <ShieldCheck size={13} />
                  MediPing Verified
                </span>
              )}
            </div>
            <div style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>
              Locality: <strong>{formatPharmacyLocality(pharmacy)}</strong>
              {distanceKm !== null ? ` • ${distanceKm} km away` : ' • Distance: Not available'}
            </div>
          </div>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            aria-label="Close pharmacy profile"
            onClick={onClose}
          >
            <X size={16} />
          </button>
        </div>

        <div
          style={{
            background: 'var(--bg-subtle)',
            borderRadius: 12,
            padding: 16,
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
            fontSize: 14,
          }}
        >
          <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
            <MapPin size={17} color="var(--brand-primary)" style={{ marginTop: 2, flexShrink: 0 }} />
            <div>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>FULL ADDRESS</div>
              <div>{formatFieldOrNA(pharmacy.address)}</div>
              <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 2 }}>
                Coordinates:{' '}
                {hasCoords
                  ? `${pharmacy.latitude!.toFixed(5)}, ${pharmacy.longitude!.toFixed(5)}`
                  : 'Not available'}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
            <Phone size={17} color="var(--brand-primary)" style={{ marginTop: 2, flexShrink: 0 }} />
            <div>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>PUBLIC CONTACT NUMBER</div>
              <div>{formatFieldOrNA(pharmacy.phone)}</div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
            <Clock size={17} color="var(--brand-primary)" style={{ marginTop: 2, flexShrink: 0 }} />
            <div>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>OPENING HOURS</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span>{opening.hoursDisplay}</span>
                <span
                  className={`badge ${
                    opening.isOpen === true
                      ? 'badge-verified'
                      : opening.isOpen === false
                        ? 'badge-danger'
                        : 'badge-neutral'
                  }`}
                >
                  {opening.statusLabel}
                </span>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
            <ShieldCheck size={17} color="var(--brand-primary)" style={{ marginTop: 2, flexShrink: 0 }} />
            <div>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>VERIFICATION DETAILS</div>
              <div>
                License: <span className="mono">{formatFieldOrNA(pharmacy.license_number)}</span>
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                Verified on: {formatVerificationDate(pharmacy.verified_at)}
              </div>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {directionsUrl ? (
            <a
              href={directionsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-primary"
              style={{ flex: '1 1 180px', textDecoration: 'none' }}
            >
              <MapPin size={16} />
              Get Directions
              <ExternalLink size={14} />
            </a>
          ) : (
            <button type="button" className="btn btn-secondary" disabled style={{ flex: '1 1 180px' }}>
              Directions Not Available
            </button>
          )}

          {dialHref ? (
            <a
              href={dialHref}
              className="btn btn-secondary"
              style={{ flex: '1 1 160px', textDecoration: 'none' }}
            >
              <Phone size={16} />
              Call Pharmacy
            </a>
          ) : (
            <button type="button" className="btn btn-secondary" disabled style={{ flex: '1 1 160px' }}>
              Phone Not Available
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
