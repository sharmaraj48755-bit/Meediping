import { useState } from 'react';
import { Building2, CheckCircle2, LogIn, ShieldCheck } from 'lucide-react';
import type { Pharmacy, UserProfile } from '../types/mediping';
import { PharmacyStatusBadge } from './StatusBadges';

interface PharmacyPortalGateProps {
  existingPharmacists: UserProfile[];
  pharmacies: Pharmacy[];
  onRegisterPharmacy: (input: {
    fullName: string;
    email: string;
    phone: string;
    pharmacyDetails: {
      name: string;
      licenseNumber: string;
      address: string;
      locality?: string;
      city: string;
      latitude: number;
      longitude: number;
      phone: string;
      openingHours: string;
    };
  }) => Promise<void>;
  onSelectExistingPharmacist: (userId: string) => void;
}

export function PharmacyPortalGate({
  existingPharmacists,
  pharmacies,
  onRegisterPharmacy,
  onSelectExistingPharmacist,
}: PharmacyPortalGateProps) {
  const [tab, setTab] = useState<'signup' | 'existing'>('signup');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');

  const [pharmacyName, setPharmacyName] = useState('');
  const [licenseNumber, setLicenseNumber] = useState('');
  const [address, setAddress] = useState('');
  const [locality, setLocality] = useState('');
  const [city, setCity] = useState('Mumbai');
  const [latitude, setLatitude] = useState('19.0625');
  const [longitude, setLongitude] = useState('72.8330');
  const [openingHours, setOpeningHours] = useState('08:30 AM - 10:30 PM');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!fullName.trim() || !email.trim()) {
      setError('Pharmacist full name and email are required.');
      return;
    }
    if (!pharmacyName.trim() || !licenseNumber.trim() || !address.trim()) {
      setError('Pharmacy name, drug license number, and street address are required.');
      return;
    }

    setSubmitting(true);
    try {
      await onRegisterPharmacy({
        fullName,
        email,
        phone,
        pharmacyDetails: {
          name: pharmacyName,
          licenseNumber,
          address,
          locality,
          city,
          latitude: Number(latitude) || 19.0625,
          longitude: Number(longitude) || 72.833,
          phone,
          openingHours,
        },
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to register pharmacy.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="pharmacy-gate-wrap">
      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div className="brand-icon" style={{ width: 42, height: 42, flexShrink: 0 }}>
            <Building2 size={20} />
          </div>
          <div>
            <h1 style={{ margin: 0, fontSize: 21, letterSpacing: '-0.02em' }}>
              Pharmacy Portal Sign-Up
            </h1>
            <p style={{ margin: '3px 0 0', fontSize: 13.5, color: 'var(--text-secondary)' }}>
              First-time setup — register your pharmacy to receive and reply to local medicine availability requests.
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            className={`btn ${tab === 'signup' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ flex: 1 }}
            onClick={() => setTab('signup')}
          >
            <Building2 size={15} />
            New Pharmacy Sign-Up
          </button>
          <button
            type="button"
            className={`btn ${tab === 'existing' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ flex: 1 }}
            onClick={() => setTab('existing')}
          >
            <LogIn size={15} />
            Existing / Demo Pharmacy
          </button>
        </div>

        {tab === 'signup' ? (
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="grid-2">
              <div>
                <label style={{ fontSize: 12.5, fontWeight: 600 }}>Pharmacist Full Name *</label>
                <input
                  className="input-field"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g., Dr. Kavita Rao (RPh)"
                  required
                />
              </div>
              <div>
                <label style={{ fontSize: 12.5, fontWeight: 600 }}>Email *</label>
                <input
                  type="email"
                  className="input-field"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="pharmacy@example.com"
                  required
                />
              </div>
            </div>

            <div className="grid-2">
              <div>
                <label style={{ fontSize: 12.5, fontWeight: 600 }}>Phone</label>
                <input
                  className="input-field"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98xxx xxxxx"
                />
              </div>
              <div>
                <label style={{ fontSize: 12.5, fontWeight: 600 }}>Opening Hours</label>
                <input
                  className="input-field"
                  value={openingHours}
                  onChange={(e) => setOpeningHours(e.target.value)}
                />
              </div>
            </div>

            <div
              style={{
                background: 'var(--bg-subtle)',
                border: '1px solid var(--border)',
                borderRadius: 12,
                padding: 16,
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
              }}
            >
              <strong style={{ fontSize: 14 }}>Pharmacy & Drug License Details</strong>

              <div className="grid-2">
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600 }}>Pharmacy Name *</label>
                  <input
                    className="input-field"
                    value={pharmacyName}
                    onChange={(e) => setPharmacyName(e.target.value)}
                    placeholder="City Care Pharmacy"
                    required
                  />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600 }}>Drug License Number *</label>
                  <input
                    className="input-field"
                    value={licenseNumber}
                    onChange={(e) => setLicenseNumber(e.target.value)}
                    placeholder="MH-MZ4-550120"
                    required
                  />
                </div>
              </div>

              <div className="grid-2">
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600 }}>Street Address *</label>
                  <input
                    className="input-field"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="24, Pali Hill Road, Bandra West"
                    required
                  />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600 }}>Locality / Neighborhood</label>
                  <input
                    className="input-field"
                    value={locality}
                    onChange={(e) => setLocality(e.target.value)}
                    placeholder="Bandra West"
                  />
                </div>
              </div>

              <div className="grid-3">
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600 }}>City</label>
                  <input
                    className="input-field"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                  />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600 }}>Latitude</label>
                  <input
                    className="input-field"
                    value={latitude}
                    onChange={(e) => setLatitude(e.target.value)}
                  />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600 }}>Longitude</label>
                  <input
                    className="input-field"
                    value={longitude}
                    onChange={(e) => setLongitude(e.target.value)}
                  />
                </div>
              </div>

              <div className="banner banner-info" style={{ fontSize: 12.5 }}>
                <ShieldCheck size={16} style={{ flexShrink: 0, marginTop: 1 }} />
                <span>
                  New pharmacies start in <strong>Pending Verification</strong> until an Admin validates the drug license. You won’t be asked to sign up again on this device.
                </span>
              </div>
            </div>

            {error && <div className="banner banner-danger">{error}</div>}

            <button type="submit" className="btn btn-primary btn-lg" disabled={submitting}>
              <CheckCircle2 size={17} />
              {submitting ? 'Registering Pharmacy...' : 'Complete Pharmacy Sign-Up'}
            </button>
          </form>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text-secondary)' }}>
              Select an existing or demo pharmacy account to open its Pharmacy Inbox:
            </p>
            {existingPharmacists.map((user) => {
              const owned = pharmacies.find((p) => p.owner_id === user.id);
              return (
                <div
                  key={user.id}
                  className="card-compact"
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 12,
                    flexWrap: 'wrap',
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: 15 }}>
                        {owned ? owned.name : user.full_name}
                      </strong>
                      {owned && <PharmacyStatusBadge status={owned.verification_status} />}
                    </div>
                    <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>
                      {user.full_name} • {user.email}
                    </div>
                    {owned?.address && (
                      <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 2 }}>
                        {owned.address}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => onSelectExistingPharmacist(user.id)}
                  >
                    <LogIn size={14} />
                    Open Inbox
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
