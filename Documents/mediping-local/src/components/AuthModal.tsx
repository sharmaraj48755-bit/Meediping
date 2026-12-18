import { useState } from 'react';
import { Building2, UserPlus, X } from 'lucide-react';
import type { UserRole } from '../types/mediping';

interface AuthModalProps {
  onClose: () => void;
  onRegister: (input: {
    fullName: string;
    email: string;
    phone: string;
    role: UserRole;
    pharmacyDetails?: {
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
}

export function AuthModal({ onClose, onRegister }: AuthModalProps) {
  const [role, setRole] = useState<UserRole>('customer');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');

  // Pharmacy registration fields (preserved existing MediPing Local registration flow)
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
      setError('Full name and email are required.');
      return;
    }
    if (role === 'pharmacist' && (!pharmacyName.trim() || !licenseNumber.trim() || !address.trim())) {
      setError('Pharmacy name, drug license number, and address are required for pharmacist registration.');
      return;
    }

    setSubmitting(true);
    try {
      await onRegister({
        fullName,
        email,
        phone,
        role,
        pharmacyDetails:
          role === 'pharmacist'
            ? {
                name: pharmacyName,
                licenseNumber,
                address,
                locality,
                city,
                latitude: Number(latitude) || 19.0625,
                longitude: Number(longitude) || 72.833,
                phone,
                openingHours,
              }
            : undefined,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to register account.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop">
      <div className="modal-card">
        <div className="card-header" style={{ marginBottom: 12 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 18 }}>Register MediPing Local Account</h2>
            <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-secondary)' }}>
              Create a Customer account or register a Pharmacy for Admin verification.
            </p>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>
            <X size={15} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className={`btn ${role === 'customer' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ flex: 1 }}
              onClick={() => setRole('customer')}
            >
              <UserPlus size={15} />
              Customer
            </button>
            <button
              type="button"
              className={`btn ${role === 'pharmacist' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ flex: 1 }}
              onClick={() => setRole('pharmacist')}
            >
              <Building2 size={15} />
              Pharmacy / Pharmacist
            </button>
          </div>

          <div className="grid-2">
            <div>
              <label style={{ fontSize: 12.5, fontWeight: 600 }}>Full Name *</label>
              <input
                className="input-field"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g., Priya Nair"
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
                placeholder="name@example.com"
                required
              />
            </div>
          </div>

          <div>
            <label style={{ fontSize: 12.5, fontWeight: 600 }}>Phone</label>
            <input
              className="input-field"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98xxx xxxxx"
            />
          </div>

          {role === 'pharmacist' && (
            <div
              style={{
                background: 'var(--bg-subtle)',
                border: '1px solid var(--border)',
                borderRadius: 10,
                padding: 14,
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }}
            >
              <strong style={{ fontSize: 13.5 }}>Pharmacy Verification Details</strong>
              <div className="grid-2">
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600 }}>Pharmacy Name *</label>
                  <input
                    className="input-field"
                    value={pharmacyName}
                    onChange={(e) => setPharmacyName(e.target.value)}
                    placeholder="City Care Pharmacy"
                  />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600 }}>Drug License Number *</label>
                  <input
                    className="input-field"
                    value={licenseNumber}
                    onChange={(e) => setLicenseNumber(e.target.value)}
                    placeholder="MH-MZ4-550120"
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
              <div>
                <label style={{ fontSize: 12, fontWeight: 600 }}>Opening Hours</label>
                <input
                  className="input-field"
                  value={openingHours}
                  onChange={(e) => setOpeningHours(e.target.value)}
                />
              </div>
              <div className="banner banner-info" style={{ fontSize: 12 }}>
                Newly registered pharmacies enter <strong>Pending Verification</strong> until an Admin validates the drug license.
              </div>
            </div>
          )}

          {error && <div className="banner banner-danger">{error}</div>}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Creating...' : 'Create Account'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
