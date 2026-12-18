import { describe, expect, it } from 'vitest';
import {
  computeSafeDistanceKm,
  evaluateOpeningStatus,
  evaluateReplyAvailability,
  formatFieldOrNA,
  getGoogleMapsDirectionsUrl,
} from './pharmacyUtils';
import type { AvailabilityReply } from '../types/mediping';

describe('Pharmacy Availability & Information Helpers', () => {
  it('builds Google Maps directions URL from real coordinates and returns null when missing', () => {
    expect(getGoogleMapsDirectionsUrl(19.0607, 72.8362)).toBe(
      'https://www.google.com/maps/dir/?api=1&destination=19.0607%2C72.8362'
    );
    expect(getGoogleMapsDirectionsUrl(null, 72.8362)).toBeNull();
    expect(getGoogleMapsDirectionsUrl(undefined, undefined)).toBeNull();
    expect(getGoogleMapsDirectionsUrl(0, 0)).toBeNull();
  });

  it('never invents missing text or distances', () => {
    expect(formatFieldOrNA('')).toBe('Not available');
    expect(formatFieldOrNA(null)).toBe('Not available');
    expect(formatFieldOrNA('14 Linking Road')).toBe('14 Linking Road');
    expect(computeSafeDistanceKm(19.0596, 72.8295, null, null)).toBeNull();
    expect(computeSafeDistanceKm(19.0596, 72.8295, 19.0607, 72.8362)).toBeGreaterThan(0);
  });

  it('evaluates opening hours and current open/closed status accurately', () => {
    const afternoon = new Date(2026, 11, 17, 15, 30, 0); // 3:30 PM
    const lateNight = new Date(2026, 11, 17, 23, 45, 0); // 11:45 PM

    expect(evaluateOpeningStatus('08:00 AM - 11:00 PM', afternoon).statusLabel).toBe('Open now');
    expect(evaluateOpeningStatus('08:00 AM - 11:00 PM', lateNight).statusLabel).toBe('Closed now');
    expect(evaluateOpeningStatus('Open 24 Hours', lateNight).statusLabel).toBe('Open now');
    expect(evaluateOpeningStatus(null, afternoon)).toEqual({
      hoursDisplay: 'Not available',
      statusLabel: 'Hours unavailable',
      isOpen: null,
    });
  });

  it('shows In Stock only when reply is valid and not expired', () => {
    const baseReply: AvailabilityReply = {
      id: 'r-1',
      request_id: 'req-1',
      target_id: 't-1',
      pharmacy_id: 'p-1',
      responder_user_id: 'u-1',
      availability_status: 'in_stock',
      replied_at: '2026-12-17T08:00:00Z',
      expires_at: '2026-12-17T14:00:00Z',
    };

    const beforeExpiry = new Date('2026-12-17T10:00:00Z');
    const afterExpiry = new Date('2026-12-17T14:05:00Z');

    const validRes = evaluateReplyAvailability(baseReply, beforeExpiry);
    expect(validRes.isCurrentInStock).toBe(true);
    expect(validRes.isExpired).toBe(false);
    expect(validRes.statusText).toBe('In Stock');

    const expiredRes = evaluateReplyAvailability(baseReply, afterExpiry);
    expect(expiredRes.isCurrentInStock).toBe(false);
    expect(expiredRes.isExpired).toBe(true);
    expect(expiredRes.statusText).toContain('expired');
  });
});
