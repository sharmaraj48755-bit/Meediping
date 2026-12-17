import { AlertTriangle, CheckCircle2, Clock, FlaskConical, ShieldCheck } from 'lucide-react';
import { BRAND_PREFERENCE_LABELS } from '../lib/catalogueEngine';
import type {
  AvailabilityStatus,
  BrandPreference,
  PharmacyVerificationStatus,
  VerificationStatus,
} from '../types/mediping';

export function VerificationBadge({ status }: { status: VerificationStatus }) {
  if (status === 'verified') {
    return (
      <span className="badge badge-verified">
        <ShieldCheck size={13} />
        Verified
      </span>
    );
  }
  if (status === 'pending_review') {
    return (
      <span className="badge badge-pending">
        <Clock size={13} />
        Pending Review
      </span>
    );
  }
  return (
    <span className="badge badge-demo">
      <FlaskConical size={13} />
      Demo Record
    </span>
  );
}

export function PharmacyStatusBadge({ status }: { status: PharmacyVerificationStatus }) {
  if (status === 'verified') {
    return (
      <span className="badge badge-verified">
        <CheckCircle2 size={13} />
        Verified Pharmacy
      </span>
    );
  }
  if (status === 'pending') {
    return (
      <span className="badge badge-pending">
        <Clock size={13} />
        Pending Verification
      </span>
    );
  }
  return (
    <span className="badge badge-danger">
      <AlertTriangle size={13} />
      Rejected
    </span>
  );
}

export function BrandPreferenceBadge({ preference }: { preference: BrandPreference }) {
  const cls =
    preference === 'exact_brand_only'
      ? 'badge badge-danger'
      : preference === 'any_brand_acceptable'
        ? 'badge badge-verified'
        : 'badge badge-demo';

  return <span className={cls}>{BRAND_PREFERENCE_LABELS[preference].title}</span>;
}

export function AvailabilityBadge({ status }: { status: AvailabilityStatus }) {
  switch (status) {
    case 'in_stock':
      return <span className="badge badge-verified">In Stock</span>;
    case 'limited_stock':
      return <span className="badge badge-pending">Limited Stock</span>;
    case 'order_available':
      return <span className="badge badge-demo">Available on Order</span>;
    case 'out_of_stock':
      return <span className="badge badge-danger">Out of Stock</span>;
  }
}
