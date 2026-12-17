import {
  AlertCircle,
  Clock,
  ExternalLink,
  MapPin,
  Navigation,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import {
  computeSafeDistanceKm,
  evaluateOpeningStatus,
  evaluateReplyAvailability,
  formatFieldOrNA,
  formatLastConfirmedTime,
  formatPharmacyLocality,
  getDialHref,
  getGoogleMapsDirectionsUrl,
} from '../lib/pharmacyUtils';
import type { AvailabilityReply, Pharmacy } from '../types/mediping';

interface InStockPharmacyCardProps {
  pharmacy: Pharmacy;
  reply: AvailabilityReply;
  userLat?: number | null;
  userLng?: number | null;
  onViewProfile: (pharmacy: Pharmacy) => void;
}

export function InStockPharmacyCard({
  pharmacy,
  reply,
  userLat,
  userLng,
  onViewProfile,
}: InStockPharmacyCardProps) {
  const availability = evaluateReplyAvailability(reply);
  const opening = evaluateOpeningStatus(pharmacy.opening_hours);
  const distanceKm = computeSafeDistanceKm(userLat, userLng, pharmacy.latitude, pharmacy.longitude);
  const directionsUrl = getGoogleMapsDirectionsUrl(pharmacy.latitude, pharmacy.longitude);
  const dialHref = getDialHref(pharmacy.phone);
  const localityText = formatPharmacyLocality(pharmacy);
  const addressText = formatFieldOrNA(pharmacy.address);
  const phoneText = formatFieldOrNA(pharmacy.phone);
  const confirmedTime = formatLastConfirmedTime(reply.replied_at);

  return (
    <article
      className="card"
      style={{
        padding: 22,
        borderColor: availability.isCurrentInStock ? 'var(--verified-border)' : 'var(--pending-border)',
        display: 'flex',
        flexDirection: 'column',
        gap: 16,
      }}
    >
      {/* 1. Pharmacy Name + MediPing Verified Badge + 6. Availability & Last-Confirmed Time */}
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
            <h3 style={{ margin: 0, fontSize: 18 }}>{pharmacy.name}</h3>
            {pharmacy.verification_status === 'verified' && (
              <span className="badge badge-verified">
                <ShieldCheck size={13} />
                MediPing Verified
              </span>
            )}
          </div>

          {/* 3. Locality and Distance */}
          <div style={{ fontSize: 14, color: 'var(--text-secondary)' }}>
            <span>{localityText}</span>
            {' • '}
            <strong>{distanceKm !== null ? `${distanceKm} km away` : 'Distance: Not available'}</strong>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 5 }}>
          <span className={availability.badgeClass} style={{ fontSize: 13, padding: '5px 12px' }}>
            {availability.statusText}
          </span>
          <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
            Last confirmed: {confirmedTime}
          </span>
          {reply.price_estimate != null && availability.isCurrentInStock && (
            <span style={{ fontSize: 15, fontWeight: 700, color: 'var(--brand-primary)' }}>
              ₹{reply.price_estimate}
              {reply.matched_brand_name ? ` • ${reply.matched_brand_name}` : ''}
            </span>
          )}
        </div>
      </div>

      {/* 2. Full Address, 4. Public Contact Number, 5. Opening Hours & Open/Closed Status */}
      <div
        style={{
          background: 'var(--bg-subtle)',
          borderRadius: 12,
          padding: 14,
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
          gap: 12,
          fontSize: 13.5,
        }}
      >
        <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
          <MapPin size={16} color="var(--brand-primary)" style={{ marginTop: 2, flexShrink: 0 }} />
          <div>
            <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-muted)' }}>ADDRESS</div>
            <div style={{ color: 'var(--text-primary)' }}>{addressText}</div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
          <Phone size={16} color="var(--brand-primary)" style={{ marginTop: 2, flexShrink: 0 }} />
          <div>
            <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-muted)' }}>CONTACT</div>
            <div style={{ color: 'var(--text-primary)' }}>{phoneText}</div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
          <Clock size={16} color="var(--brand-primary)" style={{ marginTop: 2, flexShrink: 0 }} />
          <div>
            <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-muted)' }}>OPENING HOURS</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <span style={{ color: 'var(--text-primary)' }}>{opening.hoursDisplay}</span>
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
      </div>

      {reply.pharmacy_notes && (
        <div style={{ fontSize: 13.5, color: 'var(--text-primary)' }}>
          Pharmacy note: “{reply.pharmacy_notes}”
        </div>
      )}

      {/* Reconfirmation reminder */}
      <div
        className={`banner ${availability.isExpired ? 'banner-warning' : 'banner-info'}`}
        style={{ padding: '10px 13px', fontSize: 13 }}
      >
        <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
        <span>
          {availability.isExpired
            ? 'This In Stock confirmation has expired. Please call the pharmacy to reconfirm availability before travelling.'
            : 'Stock can change quickly — please call the pharmacy to reconfirm before travelling.'}
        </span>
      </div>

      {/* 7. Get Directions, 8. Call Pharmacy, 9. View Pharmacy Profile */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', flex: '1 1 280px' }}>
          {directionsUrl ? (
            <a
              href={directionsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-primary"
              style={{ flex: '1 1 170px', textDecoration: 'none' }}
            >
              <Navigation size={16} />
              Get Directions
              <ExternalLink size={14} />
            </a>
          ) : (
            <button type="button" className="btn btn-secondary" disabled style={{ flex: '1 1 170px' }}>
              <Navigation size={16} />
              Directions Not Available
            </button>
          )}

          {dialHref ? (
            <a
              href={dialHref}
              className="btn btn-secondary"
              style={{ flex: '1 1 150px', textDecoration: 'none' }}
            >
              <Phone size={16} />
              Call Pharmacy
            </a>
          ) : (
            <button type="button" className="btn btn-secondary" disabled style={{ flex: '1 1 150px' }}>
              <Phone size={16} />
              Phone Not Available
            </button>
          )}
        </div>

        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => onViewProfile(pharmacy)}
          style={{
            background: 'transparent',
            borderColor: 'transparent',
            color: 'var(--brand-primary)',
            textDecoration: 'underline',
            padding: '8px 6px',
          }}
        >
          View Pharmacy Profile
        </button>
      </div>
    </article>
  );
}
