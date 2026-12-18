import { useState } from 'react';
import { AlertTriangle, Building2, CheckCircle2, Database, Pill, ShieldCheck, User, X } from 'lucide-react';

const COMMON_ALLERGIES = [
  'Penicillin',
  'Amoxicillin',
  'Sulfa drugs',
  'Ibuprofen',
  'Aspirin',
  'Paracetamol',
  'Cephalosporins',
];

interface CustomerOnboardingGateProps {
  mode?: 'gate' | 'modal';
  initialName?: string;
  initialAllergies?: string;
  initialNoAllergies?: boolean;
  onComplete: (input: {
    fullName: string;
    allergyIssues: string;
    hasNoAllergies: boolean;
  }) => void;
  onClose?: () => void;
  onOpenStaffPortal?: (role: 'pharmacist' | 'admin') => void;
}

export function CustomerOnboardingGate({
  mode = 'gate',
  initialName = '',
  initialAllergies = '',
  initialNoAllergies = false,
  onComplete,
  onClose,
  onOpenStaffPortal,
}: CustomerOnboardingGateProps) {
  const [fullName, setFullName] = useState(initialName);
  const [allergyIssues, setAllergyIssues] = useState(initialAllergies);
  const [hasNoAllergies, setHasNoAllergies] = useState(initialNoAllergies);
  const [error, setError] = useState<string | null>(null);

  const selectedItems = allergyIssues
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

  const toggleQuickAllergy = (label: string) => {
    setHasNoAllergies(false);
    setError(null);
    const exists = selectedItems.some((item) => item.toLowerCase() === label.toLowerCase());
    if (exists) {
      const next = selectedItems.filter((item) => item.toLowerCase() !== label.toLowerCase());
      setAllergyIssues(next.join(', '));
    } else {
      const next = [...selectedItems, label];
      setAllergyIssues(next.join(', '));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!fullName.trim()) {
      setError('Please enter your name before continuing.');
      return;
    }

    if (!hasNoAllergies && !allergyIssues.trim()) {
      setError('Please enter any medicine allergies, or check "I have no known medicine allergies".');
      return;
    }

    onComplete({
      fullName: fullName.trim(),
      allergyIssues: hasNoAllergies ? '' : allergyIssues.trim(),
      hasNoAllergies,
    });
  };

  const formContent = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div className="brand-icon" style={{ width: 44, height: 44, flexShrink: 0 }}>
            <Pill size={22} />
          </div>
          <div>
            <h1 style={{ margin: 0, fontSize: mode === 'gate' ? 22 : 19, letterSpacing: '-0.02em' }}>
              {mode === 'gate' ? 'Welcome to MediPing Local' : 'Update Your Name & Allergies'}
            </h1>
            <p style={{ margin: '4px 0 0', fontSize: 13.5, color: 'var(--text-secondary)' }}>
              {mode === 'gate'
                ? 'Quick first-time setup — tell us your name and any medicine allergies before searching.'
                : 'Keep your name and allergy notes up to date for safer medicine searches.'}
            </p>
          </div>
        </div>
        {mode === 'modal' && onClose && (
          <button type="button" className="btn btn-secondary btn-sm" onClick={onClose} aria-label="Close">
            <X size={15} />
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div>
          <label
            htmlFor="onboarding-name"
            style={{ display: 'block', fontSize: 13.5, fontWeight: 600, marginBottom: 6 }}
          >
            <User size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
            Your Name *
          </label>
          <input
            id="onboarding-name"
            className="input-field"
            value={fullName}
            onChange={(e) => {
              setFullName(e.target.value);
              setError(null);
            }}
            placeholder="e.g., Priya Nair"
            autoFocus
            required
          />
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
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <label
              htmlFor="onboarding-allergies"
              style={{ fontSize: 13.5, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6 }}
            >
              <AlertTriangle size={15} color="#b45309" />
              Allergy Issues *
            </label>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              Saved locally for safety reminders
            </span>
          </div>

          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '10px 12px',
              borderRadius: 10,
              background: hasNoAllergies ? 'var(--verified-bg)' : '#ffffff',
              border: `1px solid ${hasNoAllergies ? 'var(--verified-border)' : 'var(--border-strong)'}`,
              cursor: 'pointer',
              fontSize: 14,
              fontWeight: 600,
              color: hasNoAllergies ? 'var(--verified-text)' : 'var(--text-primary)',
            }}
          >
            <input
              type="checkbox"
              checked={hasNoAllergies}
              onChange={(e) => {
                setHasNoAllergies(e.target.checked);
                setError(null);
              }}
              style={{ width: 16, height: 16, accentColor: '#0f766e' }}
            />
            <CheckCircle2 size={16} />
            I have no known medicine allergies
          </label>

          <div>
            <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginBottom: 8 }}>
              Or select / type any allergies you have:
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7, marginBottom: 10 }}>
              {COMMON_ALLERGIES.map((item) => {
                const active =
                  !hasNoAllergies &&
                  selectedItems.some((s) => s.toLowerCase() === item.toLowerCase());
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => toggleQuickAllergy(item)}
                    className="btn btn-sm"
                    style={{
                      borderRadius: 999,
                      padding: '5px 12px',
                      fontSize: 12.5,
                      background: active ? '#fef3c7' : '#ffffff',
                      color: active ? '#92400e' : 'var(--text-secondary)',
                      borderColor: active ? '#f59e0b' : 'var(--border-strong)',
                    }}
                  >
                    {active ? `✓ ${item}` : `+ ${item}`}
                  </button>
                );
              })}
            </div>
            <textarea
              id="onboarding-allergies"
              className="textarea-field"
              rows={2}
              value={hasNoAllergies ? '' : allergyIssues}
              disabled={hasNoAllergies}
              onChange={(e) => {
                setHasNoAllergies(false);
                setAllergyIssues(e.target.value);
                setError(null);
              }}
              placeholder={
                hasNoAllergies
                  ? 'Marked as no known medicine allergies'
                  : 'e.g., Penicillin, Ibuprofen, Sulfa drugs, Lactose...'
              }
              style={{
                opacity: hasNoAllergies ? 0.6 : 1,
                resize: 'vertical',
              }}
            />
          </div>
        </div>

        {error && <div className="banner banner-danger">{error}</div>}

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
          {mode === 'modal' && onClose && (
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
          )}
          <button
            type="submit"
            className={`btn btn-primary ${mode === 'gate' ? 'btn-lg' : ''}`}
            style={mode === 'gate' ? { width: '100%' } : undefined}
          >
            <ShieldCheck size={17} />
            {mode === 'gate' ? 'Continue to MediPing Local' : 'Save Details'}
          </button>
        </div>
      </form>
    </div>
  );

  if (mode === 'modal') {
    return (
      <div className="modal-backdrop">
        <div className="modal-card">{formContent}</div>
      </div>
    );
  }

  return (
    <div className="app-shell" style={{ justifyContent: 'space-between' }}>
      <main
        style={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px 16px',
        }}
      >
        <div className="onboarding-split">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div className="brand-icon" style={{ width: 46, height: 46 }}>
                <Pill size={23} />
              </div>
              <div>
                <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--brand-primary)' }}>
                  VERIFIED PHARMACY NETWORK
                </div>
                <h2 style={{ margin: 0, fontSize: 22, letterSpacing: '-0.02em' }}>MediPing Local</h2>
              </div>
            </div>
            <p style={{ margin: 0, fontSize: 15, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
              Search verified medicines, check live stock at nearby licensed pharmacies, and get automatic allergy reminders tailored to your profile.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13.5, color: 'var(--text-secondary)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <CheckCircle2 size={16} color="var(--brand-primary)" style={{ flexShrink: 0 }} />
                <span>Verified active ingredients & brand preferences</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <AlertTriangle size={16} color="#b45309" style={{ flexShrink: 0 }} />
                <span>Saved allergy reminders before you request</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <ShieldCheck size={16} color="var(--brand-primary)" style={{ flexShrink: 0 }} />
                <span>Private search activity — never shared with pharmacies</span>
              </div>
            </div>
          </div>

          <section className="card" style={{ width: '100%' }}>
            {formContent}
          </section>
        </div>
      </main>

      {onOpenStaffPortal && (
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
                onClick={() => onOpenStaffPortal('pharmacist')}
              >
                <Building2 size={14} />
                Pharmacy Portal
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => onOpenStaffPortal('admin')}
              >
                <Database size={14} />
                Admin Portal
              </button>
            </div>
          </div>
        </footer>
      )}
    </div>
  );
}
