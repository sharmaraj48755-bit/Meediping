import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, MapPin, Navigation, Phone, ShieldCheck } from 'lucide-react';
import { haversineDistanceKm } from '../lib/catalogueEngine';
import type { Pharmacy } from '../types/mediping';

interface PharmacyMapViewProps {
  pharmacies: Pharmacy[];
  userLat: number;
  userLng: number;
  selectedPharmacyIds: string[];
  onTogglePharmacy?: (pharmacyId: string) => void;
  selectable?: boolean;
}

declare global {
  interface Window {
    google?: {
      maps?: {
        Map: new (el: HTMLElement, opts: Record<string, unknown>) => unknown;
        Marker: new (opts: Record<string, unknown>) => {
          addListener: (event: string, cb: () => void) => void;
        };
      };
    };
  }
}

export function PharmacyMapView({
  pharmacies,
  userLat,
  userLng,
  selectedPharmacyIds,
  onTogglePharmacy,
  selectable = true,
}: PharmacyMapViewProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const googleMapsKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;
  const hasGoogleKey = Boolean(
    googleMapsKey && !googleMapsKey.includes('your-google-maps-javascript-api-key')
  );
  const [googleMapReady, setGoogleMapReady] = useState(false);

  const verifiedPharmacies = useMemo(
    () =>
      pharmacies
        .filter((p) => p.verification_status === 'verified' && typeof p.latitude === 'number' && typeof p.longitude === 'number')
        .map((p) => ({
          ...p,
          latitude: p.latitude as number,
          longitude: p.longitude as number,
          distanceKm: haversineDistanceKm(userLat, userLng, p.latitude as number, p.longitude as number),
        }))
        .sort((a, b) => a.distanceKm - b.distanceKm),
    [pharmacies, userLat, userLng]
  );

  useEffect(() => {
    if (!hasGoogleKey || !mapContainerRef.current) return;

    const initGoogleMap = () => {
      if (!window.google?.maps || !mapContainerRef.current) return;
      const map = new window.google.maps.Map(mapContainerRef.current, {
        center: { lat: userLat, lng: userLng },
        zoom: 14,
      });

      new window.google.maps.Marker({
        position: { lat: userLat, lng: userLng },
        map,
        title: 'Your Location',
      });

      for (const p of verifiedPharmacies) {
        const marker = new window.google.maps.Marker({
          position: { lat: p.latitude, lng: p.longitude },
          map,
          title: `${p.name} (${p.license_number})`,
        });
        if (onTogglePharmacy && selectable) {
          marker.addListener('click', () => onTogglePharmacy(p.id));
        }
      }
      setGoogleMapReady(true);
    };

    if (window.google?.maps) {
      initGoogleMap();
      return;
    }

    const existing = document.querySelector('script[data-mediping-gmaps="true"]');
    if (!existing) {
      const script = document.createElement('script');
      script.src = `https://maps.googleapis.com/maps/api/js?key=${googleMapsKey}`;
      script.async = true;
      script.dataset.medipingGmaps = 'true';
      script.onload = initGoogleMap;
      document.head.appendChild(script);
    }
  }, [hasGoogleKey, googleMapsKey, userLat, userLng, verifiedPharmacies, onTogglePharmacy, selectable]);

  // Compute relative coordinates for the interactive fallback map
  const allLats = [userLat, ...verifiedPharmacies.map((p) => p.latitude)];
  const allLngs = [userLng, ...verifiedPharmacies.map((p) => p.longitude)];
  const minLat = Math.min(...allLats) - 0.004;
  const maxLat = Math.max(...allLats) + 0.004;
  const minLng = Math.min(...allLngs) - 0.004;
  const maxLng = Math.max(...allLngs) + 0.004;

  const projectPoint = (lat: number, lng: number) => {
    const x = ((lng - minLng) / Math.max(0.001, maxLng - minLng)) * 84 + 8;
    const y = (1 - (lat - minLat) / Math.max(0.001, maxLat - minLat)) * 78 + 11;
    return { x, y };
  };

  const userPoint = projectPoint(userLat, userLng);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div
        style={{
          border: '1px solid var(--border)',
          borderRadius: 12,
          overflow: 'hidden',
          background: '#eef6f8',
          position: 'relative',
          height: 'clamp(220px, 38vw, 280px)',
        }}
      >
        {hasGoogleKey ? (
          <div ref={mapContainerRef} style={{ width: '100%', height: '100%' }} />
        ) : null}

        {(!hasGoogleKey || !googleMapReady) && (
          <div style={{ position: 'relative', width: '100%', height: '100%' }}>
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              style={{ width: '100%', height: '100%', display: 'block', background: '#e6eff4' }}
            >
              {/* Subtle local street grid */}
              {[15, 30, 50, 70, 85].map((pos) => (
                <g key={pos}>
                  <line x1={pos} y1="0" x2={pos} y2="100" stroke="#ffffff" strokeWidth="0.9" />
                  <line x1="0" y1={pos} x2="100" y2={pos} stroke="#ffffff" strokeWidth="0.9" />
                </g>
              ))}
              <path
                d="M 5 72 Q 40 50 95 25"
                fill="none"
                stroke="#cbd5e1"
                strokeWidth="2.2"
              />
              <circle
                cx={userPoint.x}
                cy={userPoint.y}
                r="16"
                fill="rgba(15, 118, 110, 0.08)"
                stroke="rgba(15, 118, 110, 0.3)"
                strokeDasharray="1.5 1.5"
                strokeWidth="0.5"
              />
            </svg>

            {/* User center pin */}
            <div
              title="Search Location"
              style={{
                position: 'absolute',
                left: `${userPoint.x}%`,
                top: `${userPoint.y}%`,
                transform: 'translate(-50%, -50%)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                pointerEvents: 'none',
              }}
            >
              <div
                style={{
                  width: 16,
                  height: 16,
                  borderRadius: '50%',
                  background: '#0284c7',
                  border: '3px solid #ffffff',
                  boxShadow: '0 2px 6px rgba(2, 132, 199, 0.45)',
                }}
              />
              <span
                style={{
                  fontSize: 10,
                  fontWeight: 700,
                  background: '#0f172a',
                  color: '#fff',
                  padding: '1px 6px',
                  borderRadius: 4,
                  marginTop: 2,
                }}
              >
                You
              </span>
            </div>

            {/* Verified pharmacy markers */}
            {verifiedPharmacies.map((p) => {
              const pt = projectPoint(p.latitude, p.longitude);
              const isSelected = selectedPharmacyIds.includes(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => selectable && onTogglePharmacy?.(p.id)}
                  title={`${p.name} • ${p.distanceKm} km`}
                  style={{
                    position: 'absolute',
                    left: `${pt.x}%`,
                    top: `${pt.y}%`,
                    transform: 'translate(-50%, -100%)',
                    background: isSelected ? '#0f766e' : '#ffffff',
                    color: isSelected ? '#ffffff' : '#0f172a',
                    border: `2px solid ${isSelected ? '#0f766e' : '#0f766e'}`,
                    borderRadius: 8,
                    padding: '3px 8px',
                    fontSize: 11,
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    boxShadow: '0 4px 10px rgba(15, 23, 42, 0.14)',
                  }}
                >
                  <MapPin size={12} />
                  {p.name.split(' ')[0]} ({p.distanceKm} km)
                </button>
              );
            })}

            <div
              style={{
                position: 'absolute',
                bottom: 8,
                left: 10,
                right: 10,
                maxWidth: 'fit-content',
                background: 'rgba(255,255,255,0.92)',
                border: '1px solid var(--border)',
                borderRadius: 6,
                padding: '4px 9px',
                fontSize: 11,
                lineHeight: 1.35,
                color: 'var(--text-secondary)',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <Navigation size={12} style={{ flexShrink: 0 }} />
              <span>
                Google Maps ready ({hasGoogleKey ? 'Connected' : 'Interactive Local Map Preview — set VITE_GOOGLE_MAPS_API_KEY for live tiles'})
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Verified Pharmacy Discovery List */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {verifiedPharmacies.map((pharmacy) => {
          const isSelected = selectedPharmacyIds.includes(pharmacy.id);
          return (
            <div
              key={pharmacy.id}
              onClick={() => selectable && onTogglePharmacy?.(pharmacy.id)}
              style={{
                border: `1.5px solid ${isSelected ? 'var(--brand-primary)' : 'var(--border)'}`,
                background: isSelected ? 'var(--brand-light)' : '#ffffff',
                borderRadius: 10,
                padding: '12px 14px',
                cursor: selectable ? 'pointer' : 'default',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                gap: 12,
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <strong style={{ fontSize: 14 }}>{pharmacy.name}</strong>
                  <span className="badge badge-verified">
                    <ShieldCheck size={12} />
                    Verified
                  </span>
                  <span className="badge badge-neutral">{pharmacy.distanceKm} km away</span>
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                  {pharmacy.address}, {pharmacy.city} • License:{' '}
                  <span className="mono">{pharmacy.license_number}</span>
                </div>
                <div
                  style={{
                    fontSize: 12,
                    color: 'var(--text-muted)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px 10px',
                    flexWrap: 'wrap',
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <Phone size={12} /> {pharmacy.phone}
                  </span>
                  <span>Hours: {pharmacy.opening_hours}</span>
                </div>
              </div>

              {selectable && (
                <div
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: 6,
                    border: `2px solid ${isSelected ? 'var(--brand-primary)' : 'var(--border-strong)'}`,
                    background: isSelected ? 'var(--brand-primary)' : '#ffffff',
                    color: '#ffffff',
                    display: 'grid',
                    placeItems: 'center',
                    flexShrink: 0,
                    marginTop: 2,
                  }}
                >
                  {isSelected && <Check size={15} />}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
