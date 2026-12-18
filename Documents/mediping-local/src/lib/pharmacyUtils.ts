import { haversineDistanceKm } from './catalogueEngine';
import type { AvailabilityReply, Pharmacy } from '../types/mediping';

export const DEFAULT_IN_STOCK_VALIDITY_MS = 6 * 60 * 60 * 1000; // 6 hours

export function formatFieldOrNA(value?: string | null): string {
  const trimmed = value?.trim();
  return trimmed ? trimmed : 'Not available';
}

export function hasValidCoordinates(lat?: number | null, lng?: number | null): boolean {
  if (typeof lat !== 'number' || typeof lng !== 'number') return false;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return false;
  if (lat === 0 && lng === 0) return false;
  return true;
}

export function computeSafeDistanceKm(
  userLat?: number | null,
  userLng?: number | null,
  pharmLat?: number | null,
  pharmLng?: number | null
): number | null {
  if (!hasValidCoordinates(userLat, userLng) || !hasValidCoordinates(pharmLat, pharmLng)) {
    return null;
  }
  return haversineDistanceKm(userLat!, userLng!, pharmLat!, pharmLng!);
}

/**
 * Generates a Google Maps directions URL using the pharmacy's exact saved
 * latitude and longitude as the destination. Returns null if coordinates are missing.
 */
export function getGoogleMapsDirectionsUrl(
  lat?: number | null,
  lng?: number | null
): string | null {
  if (!hasValidCoordinates(lat, lng)) return null;
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${lat},${lng}`)}`;
}

export function getDialHref(phone?: string | null): string | null {
  const trimmed = phone?.trim();
  if (!trimmed) return null;
  const sanitized = trimmed.replace(/[^+\d]/g, '');
  return sanitized ? `tel:${sanitized}` : null;
}

function parseTimeToMinutes(raw: string): number | null {
  const match = raw.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
  if (!match) return null;
  let hours = Number(match[1]);
  const minutes = Number(match[2]);
  const meridiem = match[3]?.toUpperCase();

  if (minutes < 0 || minutes > 59) return null;
  if (meridiem) {
    if (hours < 1 || hours > 12) return null;
    if (meridiem === 'PM' && hours !== 12) hours += 12;
    if (meridiem === 'AM' && hours === 12) hours = 0;
  } else if (hours < 0 || hours > 23) {
    return null;
  }

  return hours * 60 + minutes;
}

export interface OpeningStatusResult {
  hoursDisplay: string;
  statusLabel: 'Open now' | 'Closed now' | 'Hours unavailable';
  isOpen: boolean | null;
}

export function evaluateOpeningStatus(
  openingHours?: string | null,
  now: Date = new Date()
): OpeningStatusResult {
  const trimmed = openingHours?.trim();
  if (!trimmed) {
    return {
      hoursDisplay: 'Not available',
      statusLabel: 'Hours unavailable',
      isOpen: null,
    };
  }

  if (/24\s*hours|24x7/i.test(trimmed)) {
    return {
      hoursDisplay: trimmed,
      statusLabel: 'Open now',
      isOpen: true,
    };
  }

  const parts = trimmed.split(/\s*[-–—to]+\s*/i);
  if (parts.length === 2) {
    const startMins = parseTimeToMinutes(parts[0]);
    const endMins = parseTimeToMinutes(parts[1]);
    if (startMins !== null && endMins !== null) {
      const currentMins = now.getHours() * 60 + now.getMinutes();
      const isOpen =
        endMins >= startMins
          ? currentMins >= startMins && currentMins <= endMins
          : currentMins >= startMins || currentMins <= endMins;
      return {
        hoursDisplay: trimmed,
        statusLabel: isOpen ? 'Open now' : 'Closed now',
        isOpen,
      };
    }
  }

  return {
    hoursDisplay: trimmed,
    statusLabel: 'Hours unavailable',
    isOpen: null,
  };
}

export interface ReplyAvailabilityDisplay {
  isCurrentInStock: boolean;
  isExpired: boolean;
  statusText: string;
  badgeClass: string;
}

/**
 * Only shows "In Stock" as current availability while the response is valid and not expired.
 */
export function evaluateReplyAvailability(
  reply?: AvailabilityReply | null,
  now: Date = new Date()
): ReplyAvailabilityDisplay {
  if (!reply) {
    return {
      isCurrentInStock: false,
      isExpired: false,
      statusText: 'Waiting for reply',
      badgeClass: 'badge badge-neutral',
    };
  }

  if (reply.availability_status === 'in_stock') {
    const repliedMs = Date.parse(reply.replied_at);
    const expiresMs = reply.expires_at
      ? Date.parse(reply.expires_at)
      : Number.isNaN(repliedMs)
        ? NaN
        : repliedMs + DEFAULT_IN_STOCK_VALIDITY_MS;

    if (Number.isNaN(expiresMs) || now.getTime() > expiresMs) {
      return {
        isCurrentInStock: false,
        isExpired: true,
        statusText: 'Availability expired — please reconfirm',
        badgeClass: 'badge badge-pending',
      };
    }

    return {
      isCurrentInStock: true,
      isExpired: false,
      statusText: 'In Stock',
      badgeClass: 'badge badge-verified',
    };
  }

  switch (reply.availability_status) {
    case 'limited_stock':
      return {
        isCurrentInStock: false,
        isExpired: false,
        statusText: 'Limited stock',
        badgeClass: 'badge badge-pending',
      };
    case 'order_available':
      return {
        isCurrentInStock: false,
        isExpired: false,
        statusText: 'Can arrange on order',
        badgeClass: 'badge badge-demo',
      };
    case 'out_of_stock':
      return {
        isCurrentInStock: false,
        isExpired: false,
        statusText: 'Out of stock',
        badgeClass: 'badge badge-danger',
      };
  }
}

export function formatLastConfirmedTime(isoString?: string | null): string {
  if (!isoString) return 'Not available';
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) return 'Not available';
  return parsed.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatPharmacyLocality(pharmacy: Pharmacy): string {
  const locality = pharmacy.locality?.trim();
  const city = pharmacy.city?.trim();
  if (locality && city && !locality.toLowerCase().includes(city.toLowerCase())) {
    return `${locality}, ${city}`;
  }
  if (locality) return locality;
  if (city) return city;
  return 'Not available';
}
