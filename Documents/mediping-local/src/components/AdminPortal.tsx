import { useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Database,
  FileCheck2,
  Plus,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import {
  DOSAGE_FORM_LABELS,
  RELEASE_TYPE_LABELS,
  formatVerificationDate,
} from '../lib/catalogueEngine';
import type {
  DosageForm,
  EnrichedMedicine,
  MedicineDataSource,
  MissingMedicineReport,
  Pharmacy,
  ReleaseType,
  UserProfile,
  VerificationStatus,
} from '../types/mediping';
import { PharmacyStatusBadge, VerificationBadge } from './StatusBadges';

interface AdminPortalProps {
  currentUser: UserProfile;
  medicines: EnrichedMedicine[];
  dataSources: MedicineDataSource[];
  reports: MissingMedicineReport[];
  pharmacies: Pharmacy[];
  onVerifyPharmacy: (pharmacyId: string, status: 'verified' | 'rejected') => Promise<void>;
  onPublishMedicine: (input: {
    genericName: string;
    brandName: string;
    manufacturer: string;
    packSize?: string;
    dosageForm: DosageForm;
    releaseType: ReleaseType;
    ingredients: Array<{ activeIngredient: string; strengthValue: number; strengthUnit: string; saltForm?: string }>;
    dataSourceId: string;
    sourceRecordRef?: string;
    verificationStatus: VerificationStatus;
    linkedReportId?: string;
    reviewSourceNote?: string;
  }) => Promise<void>;
  onRejectReport: (reportId: string, note: string) => Promise<void>;
}

export function AdminPortal({
  medicines,
  dataSources,
  reports,
  pharmacies,
  onVerifyPharmacy,
  onPublishMedicine,
  onRejectReport,
}: AdminPortalProps) {
  const [subTab, setSubTab] = useState<'catalogue' | 'reports' | 'pharmacies'>('catalogue');
  const [catalogueFilter, setCatalogueFilter] = useState<'all' | VerificationStatus>('all');
  const [showAddForm, setShowAddForm] = useState(false);

  // Add / Validate Medicine Form State
  const [linkedReportId, setLinkedReportId] = useState<string | undefined>(undefined);
  const [genericName, setGenericName] = useState('');
  const [brandName, setBrandName] = useState('');
  const [manufacturer, setManufacturer] = useState('');
  const [packSize, setPackSize] = useState('10 Tablets');
  const [dosageForm, setDosageForm] = useState<DosageForm>('tablet');
  const [releaseType, setReleaseType] = useState<ReleaseType>('immediate_release');
  const [dataSourceId, setDataSourceId] = useState<string>(dataSources[0]?.id ?? '');
  const [sourceRecordRef, setSourceRecordRef] = useState('');
  const [verificationStatus, setVerificationStatus] = useState<VerificationStatus>('verified');
  const [ingredients, setIngredients] = useState<
    Array<{ activeIngredient: string; strengthValue: string; strengthUnit: string; saltForm: string }>
  >([{ activeIngredient: '', strengthValue: '', strengthUnit: 'mg', saltForm: '' }]);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  const filteredMedicines = medicines.filter((m) =>
    catalogueFilter === 'all' ? true : m.verification_status === catalogueFilter
  );

  const pendingReports = reports.filter((r) => r.status === 'pending_review');
  const pendingPharmacies = pharmacies.filter((p) => p.verification_status === 'pending');

  const openApproveReportForm = (rep: MissingMedicineReport) => {
    setLinkedReportId(rep.id);
    setGenericName(rep.entered_generic_name || rep.entered_name);
    setBrandName(rep.entered_brand_name || rep.entered_name);
    setManufacturer(rep.entered_manufacturer || '');
    setDosageForm('tablet');
    setReleaseType('immediate_release');
    setDataSourceId(
      dataSources.find((s) => s.source_type === 'admin_reviewed')?.id ?? dataSources[0]?.id ?? ''
    );
    setVerificationStatus('verified');
    setIngredients([{ activeIngredient: '', strengthValue: '', strengthUnit: 'mg', saltForm: '' }]);
    setFormError(null);
    setFormSuccess(null);
    setSubTab('catalogue');
    setShowAddForm(true);
  };

  const handlePublishSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    const parsedIngredients = ingredients
      .filter((i) => i.activeIngredient.trim() && Number(i.strengthValue) > 0)
      .map((i) => ({
        activeIngredient: i.activeIngredient.trim(),
        strengthValue: Number(i.strengthValue),
        strengthUnit: i.strengthUnit.trim() || 'mg',
        saltForm: i.saltForm.trim() || undefined,
      }));

    if (parsedIngredients.length === 0) {
      setFormError('Enter at least one active ingredient with a positive strength value.');
      return;
    }

    try {
      await onPublishMedicine({
        genericName,
        brandName,
        manufacturer,
        packSize,
        dosageForm,
        releaseType,
        ingredients: parsedIngredients,
        dataSourceId,
        sourceRecordRef,
        verificationStatus,
        linkedReportId,
        reviewSourceNote: linkedReportId ? `Validated against ${sourceRecordRef || 'authorized source'}` : undefined,
      });
      setShowAddForm(false);
      setLinkedReportId(undefined);
      setFormSuccess(`Added "${brandName}" (${genericName}) to Medicine Master Catalogue.`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to add medicine.');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Policy Guard Banner */}
      <div className="banner banner-info">
        <ShieldAlert size={18} style={{ flexShrink: 0, marginTop: 2 }} />
        <div>
          <strong>Clinical Data Governance:</strong> Verified catalogue records may come <strong>only</strong> from authorized medicine APIs, licensed providers, manufacturer product monographs, or admin-reviewed records. AI-generated ingredient data is strictly prohibited from verification.
        </div>
      </div>

      {/* Sub-navigation */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button
          type="button"
          className={`btn ${subTab === 'catalogue' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setSubTab('catalogue')}
        >
          <Database size={15} />
          Medicine Master Catalogue ({medicines.length})
        </button>
        <button
          type="button"
          className={`btn ${subTab === 'reports' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setSubTab('reports')}
        >
          <FileCheck2 size={15} />
          Missing Medicine Reports ({pendingReports.length} Pending)
        </button>
        <button
          type="button"
          className={`btn ${subTab === 'pharmacies' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setSubTab('pharmacies')}
        >
          <Building2 size={15} />
          Pharmacy Verification ({pendingPharmacies.length} Pending)
        </button>
      </div>

      {formSuccess && <div className="banner banner-success">{formSuccess}</div>}

      {/* SUBTAB 1: Medicine Master Catalogue */}
      {subTab === 'catalogue' && (
        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card-header" style={{ marginBottom: 0 }}>
            <div>
              <h2 style={{ margin: 0, fontSize: 18 }}>Medicine Master Catalogue</h2>
              <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-secondary)' }}>
                Centralized records with unique medicine ID, itemized ingredient strengths, dosage form, release type, manufacturer, source, and verification date.
              </p>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <select
                className="select-field"
                style={{ width: 'auto' }}
                value={catalogueFilter}
                onChange={(e) => setCatalogueFilter(e.target.value as 'all' | VerificationStatus)}
              >
                <option value="all">All Statuses</option>
                <option value="verified">Verified Only</option>
                <option value="pending_review">Pending Review</option>
                <option value="demo">Demo Records</option>
              </select>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  setLinkedReportId(undefined);
                  setShowAddForm((v) => !v);
                }}
              >
                <Plus size={14} />
                Add Validated Record
              </button>
            </div>
          </div>

          {showAddForm && (
            <form
              onSubmit={handlePublishSubmit}
              style={{
                background: 'var(--bg-subtle)',
                border: '1px solid var(--border-strong)',
                borderRadius: 12,
                padding: 16,
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
              }}
            >
              <strong style={{ fontSize: 15 }}>
                {linkedReportId
                  ? 'Validate & Promote Missing Medicine Report'
                  : 'Add New Medicine Record (Authoritative Source Required)'}
              </strong>

              <div className="grid-3">
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600 }}>Brand Name *</label>
                  <input
                    className="input-field"
                    value={brandName}
                    onChange={(e) => setBrandName(e.target.value)}
                    placeholder="e.g., Montair LC"
                    required
                  />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600 }}>Generic Name *</label>
                  <input
                    className="input-field"
                    value={genericName}
                    onChange={(e) => setGenericName(e.target.value)}
                    placeholder="e.g., Montelukast + Levocetirizine"
                    required
                  />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600 }}>Manufacturer *</label>
                  <input
                    className="input-field"
                    value={manufacturer}
                    onChange={(e) => setManufacturer(e.target.value)}
                    placeholder="e.g., Cipla Ltd"
                    required
                  />
                </div>
              </div>

              <div className="grid-3">
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600 }}>Dosage Form *</label>
                  <select
                    className="select-field"
                    value={dosageForm}
                    onChange={(e) => setDosageForm(e.target.value as DosageForm)}
                  >
                    {Object.entries(DOSAGE_FORM_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600 }}>Release Type *</label>
                  <select
                    className="select-field"
                    value={releaseType}
                    onChange={(e) => setReleaseType(e.target.value as ReleaseType)}
                  >
                    {Object.entries(RELEASE_TYPE_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600 }}>Pack Size</label>
                  <input
                    className="input-field"
                    value={packSize}
                    onChange={(e) => setPackSize(e.target.value)}
                  />
                </div>
              </div>

              {/* Active Ingredients & Individual Strengths */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <label style={{ fontSize: 12.5, fontWeight: 700 }}>
                    Active Ingredients & Individual Strengths *
                  </label>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() =>
                      setIngredients((prev) => [
                        ...prev,
                        { activeIngredient: '', strengthValue: '', strengthUnit: 'mg', saltForm: '' },
                      ])
                    }
                  >
                    + Add Combination Ingredient
                  </button>
                </div>
                {ingredients.map((ing, idx) => (
                  <div key={idx} className="grid-3" style={{ gap: 8 }}>
                    <input
                      className="input-field"
                      placeholder="Active Ingredient (e.g., Montelukast)"
                      value={ing.activeIngredient}
                      onChange={(e) =>
                        setIngredients((prev) =>
                          prev.map((row, i) => (i === idx ? { ...row, activeIngredient: e.target.value } : row))
                        )
                      }
                      required
                    />
                    <div style={{ display: 'flex', gap: 6 }}>
                      <input
                        type="number"
                        step="0.01"
                        className="input-field"
                        placeholder="Strength"
                        value={ing.strengthValue}
                        onChange={(e) =>
                          setIngredients((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, strengthValue: e.target.value } : row))
                          )
                        }
                        required
                      />
                      <input
                        className="input-field"
                        style={{ width: 'min(95px, 36%)', flexShrink: 0 }}
                        placeholder="Unit"
                        value={ing.strengthUnit}
                        onChange={(e) =>
                          setIngredients((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, strengthUnit: e.target.value } : row))
                          )
                        }
                        required
                      />
                    </div>
                    <input
                      className="input-field"
                      placeholder="Salt Form (optional, e.g., Sodium)"
                      value={ing.saltForm}
                      onChange={(e) =>
                        setIngredients((prev) =>
                          prev.map((row, i) => (i === idx ? { ...row, saltForm: e.target.value } : row))
                        )
                      }
                    />
                  </div>
                ))}
              </div>

              <div className="grid-3">
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600 }}>Data Source *</label>
                  <select
                    className="select-field"
                    value={dataSourceId}
                    onChange={(e) => setDataSourceId(e.target.value)}
                  >
                    {dataSources.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.source_name} ({s.source_type})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600 }}>Source Reference ID</label>
                  <input
                    className="input-field"
                    value={sourceRecordRef}
                    onChange={(e) => setSourceRecordRef(e.target.value)}
                    placeholder="e.g., CDSCO-MON-10-5"
                  />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600 }}>Verification Status *</label>
                  <select
                    className="select-field"
                    value={verificationStatus}
                    onChange={(e) => setVerificationStatus(e.target.value as VerificationStatus)}
                  >
                    <option value="verified">Verified</option>
                    <option value="pending_review">Pending Review</option>
                    <option value="demo">Demo Record</option>
                  </select>
                </div>
              </div>

              {formError && <div className="banner banner-danger">{formError}</div>}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setShowAddForm(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary btn-sm">
                  Publish to Master Catalogue
                </button>
              </div>
            </form>
          )}

          <div className="table-wrap admin-desktop-table">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Medicine ID</th>
                  <th>Brand(s) & Manufacturer</th>
                  <th>Generic Name</th>
                  <th>Active Ingredients & Strengths</th>
                  <th>Form & Release</th>
                  <th>Source & Last Verified</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {filteredMedicines.map((m) => (
                  <tr key={m.id}>
                    <td className="mono" style={{ fontWeight: 600 }}>
                      {m.catalogue_code}
                    </td>
                    <td>
                      {m.brands.map((b) => (
                        <div key={b.id} style={{ marginBottom: 4 }}>
                          <strong>{b.brand_name}</strong>
                          <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                            {b.manufacturer} {b.pack_size ? `• ${b.pack_size}` : ''}
                          </div>
                        </div>
                      ))}
                    </td>
                    <td>
                      <strong>{m.generic_name}</strong>
                      {m.is_combination && (
                        <div style={{ fontSize: 11.5, color: 'var(--brand-primary)', fontWeight: 600 }}>
                          Combination Product
                        </div>
                      )}
                    </td>
                    <td>
                      {m.ingredients.map((ing) => (
                        <div key={ing.id} style={{ fontSize: 12.5 }}>
                          {ing.active_ingredient}
                          {ing.salt_form ? ` (${ing.salt_form})` : ''}:{' '}
                          <strong>
                            {ing.strength_value} {ing.strength_unit}
                          </strong>
                        </div>
                      ))}
                    </td>
                    <td>
                      <div>{DOSAGE_FORM_LABELS[m.dosage_form]}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                        {RELEASE_TYPE_LABELS[m.release_type]}
                      </div>
                    </td>
                    <td>
                      <div style={{ fontSize: 12.5, fontWeight: 600 }}>{m.data_source.source_name}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                        {formatVerificationDate(m.last_verified_at)}
                      </div>
                    </td>
                    <td>
                      <VerificationBadge status={m.verification_status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="admin-mobile-cards">
            {filteredMedicines.map((m) => (
              <div key={m.id} className="card-compact" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span className="mono badge badge-neutral">{m.catalogue_code}</span>
                  <VerificationBadge status={m.verification_status} />
                </div>
                <div>
                  <strong style={{ fontSize: 15 }}>{m.generic_name}</strong>
                  <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 2 }}>
                    {DOSAGE_FORM_LABELS[m.dosage_form]} • {RELEASE_TYPE_LABELS[m.release_type]}
                  </div>
                </div>
                <div style={{ fontSize: 13 }}>
                  <span style={{ color: 'var(--text-muted)' }}>Brands: </span>
                  {m.brands.map((b) => `${b.brand_name} (${b.manufacturer})`).join(', ')}
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                  {m.ingredients.map((ing) => `${ing.active_ingredient} ${ing.strength_value}${ing.strength_unit}`).join(' + ')}
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  {m.data_source.source_name} • Verified {formatVerificationDate(m.last_verified_at)}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* SUBTAB 2: Missing Medicine Reports Queue */}
      {subTab === 'reports' && (
        <section className="card">
          <div className="card-header">
            <div>
              <h2 style={{ margin: 0, fontSize: 18 }}>Missing Medicine Admin Review Queue</h2>
              <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-secondary)' }}>
                Validate customer-reported medicines using authorized sources before promoting them to the verified catalogue.
              </p>
            </div>
          </div>

          {reports.length === 0 ? (
            <p style={{ margin: 0, color: 'var(--text-muted)' }}>No missing medicine reports yet.</p>
          ) : (
            <>
              <div className="table-wrap admin-desktop-table">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Reported Medicine</th>
                      <th>Customer Details</th>
                      <th>Notes</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reports.map((rep) => (
                      <tr key={rep.id}>
                        <td>
                          <strong>{rep.entered_name}</strong>
                          <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                            {[
                              rep.entered_generic_name,
                              rep.entered_strength,
                              rep.entered_dosage_form,
                              rep.entered_release_type,
                              rep.entered_manufacturer,
                            ]
                              .filter(Boolean)
                              .join(' • ') || 'No extra fields provided'}
                          </div>
                        </td>
                        <td>
                          <div>{rep.customer_name}</div>
                          <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                            {new Date(rep.created_at).toLocaleString()}
                          </div>
                        </td>
                        <td style={{ maxWidth: 260 }}>{rep.additional_notes ?? '—'}</td>
                        <td>
                          <span
                            className={`badge ${
                              rep.status === 'approved_added'
                                ? 'badge-verified'
                                : rep.status === 'rejected'
                                  ? 'badge-danger'
                                  : 'badge-pending'
                            }`}
                          >
                            {rep.status.replace('_', ' ')}
                          </span>
                        </td>
                        <td>
                          {rep.status === 'pending_review' ? (
                            <div style={{ display: 'flex', gap: 6 }}>
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                onClick={() => openApproveReportForm(rep)}
                              >
                                <CheckCircle2 size={13} />
                                Validate & Add
                              </button>
                              <button
                                type="button"
                                className="btn btn-danger btn-sm"
                                onClick={() =>
                                  onRejectReport(rep.id, 'Could not verify against authorized formulary.')
                                }
                              >
                                <XCircle size={13} />
                                Reject
                              </button>
                            </div>
                          ) : (
                            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                              {rep.review_source_note ?? 'Reviewed'}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="admin-mobile-cards">
                {reports.map((rep) => (
                  <div key={rep.id} className="card-compact" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: 15 }}>{rep.entered_name}</strong>
                      <span
                        className={`badge ${
                          rep.status === 'approved_added'
                            ? 'badge-verified'
                            : rep.status === 'rejected'
                              ? 'badge-danger'
                              : 'badge-pending'
                        }`}
                      >
                        {rep.status.replace('_', ' ')}
                      </span>
                    </div>
                    <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                      {[
                        rep.entered_generic_name,
                        rep.entered_strength,
                        rep.entered_dosage_form,
                        rep.entered_release_type,
                        rep.entered_manufacturer,
                      ]
                        .filter(Boolean)
                        .join(' • ') || 'No extra fields provided'}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      Reported by {rep.customer_name} • {new Date(rep.created_at).toLocaleString()}
                    </div>
                    {rep.additional_notes && (
                      <div style={{ fontSize: 13 }}>{rep.additional_notes}</div>
                    )}
                    {rep.status === 'pending_review' ? (
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => openApproveReportForm(rep)}
                        >
                          <CheckCircle2 size={13} />
                          Validate & Add
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() =>
                            onRejectReport(rep.id, 'Could not verify against authorized formulary.')
                          }
                        >
                          <XCircle size={13} />
                          Reject
                        </button>
                      </div>
                    ) : (
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        {rep.review_source_note ?? 'Reviewed'}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}
        </section>
      )}

      {/* SUBTAB 3: Pharmacy Verification Queue */}
      {subTab === 'pharmacies' && (
        <section className="card">
          <div className="card-header">
            <div>
              <h2 style={{ margin: 0, fontSize: 18 }}>Pharmacy License Verification</h2>
              <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-secondary)' }}>
                Verify registered pharmacies before they appear on Google Maps discovery or receive customer requests.
              </p>
            </div>
          </div>

          <div className="table-wrap admin-desktop-table">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Pharmacy</th>
                  <th>Drug License</th>
                  <th>Location</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {pharmacies.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <strong>{p.name}</strong>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{p.phone}</div>
                    </td>
                    <td className="mono">{p.license_number}</td>
                    <td>
                      <div>{p.address || 'Not available'}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                        {p.city || 'Not available'}{' '}
                        {typeof p.latitude === 'number' && typeof p.longitude === 'number'
                          ? `(${p.latitude.toFixed(4)}, ${p.longitude.toFixed(4)})`
                          : '(Coordinates not available)'}
                      </div>
                    </td>
                    <td>
                      <PharmacyStatusBadge status={p.verification_status} />
                    </td>
                    <td>
                      {p.verification_status !== 'verified' ? (
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => onVerifyPharmacy(p.id, 'verified')}
                          >
                            Verify Pharmacy
                          </button>
                          {p.verification_status !== 'rejected' && (
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              onClick={() => onVerifyPharmacy(p.id, 'rejected')}
                            >
                              Reject
                            </button>
                          )}
                        </div>
                      ) : (
                        <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                          Verified {formatVerificationDate(p.verified_at)}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="admin-mobile-cards">
            {pharmacies.map((p) => (
              <div key={p.id} className="card-compact" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <strong style={{ fontSize: 15 }}>{p.name}</strong>
                  <PharmacyStatusBadge status={p.verification_status} />
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                  License: <span className="mono">{p.license_number}</span> • {p.phone}
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                  {p.address || 'Not available'}, {p.city || 'Not available'}
                </div>
                {p.verification_status !== 'verified' ? (
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => onVerifyPharmacy(p.id, 'verified')}
                    >
                      Verify Pharmacy
                    </button>
                    {p.verification_status !== 'rejected' && (
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => onVerifyPharmacy(p.id, 'rejected')}
                      >
                        Reject
                      </button>
                    )}
                  </div>
                ) : (
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    Verified {formatVerificationDate(p.verified_at)}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
