import mongoose from 'mongoose';

export const INDIAN_PHONE_REGEX = /^[6-9]\d{9}$/;

export function normalizeIndianPhone(raw) {
  if (typeof raw !== 'string' && typeof raw !== 'number') return '';
  let digits = String(raw).replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    digits = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith('0')) {
    digits = digits.slice(1);
  }
  return digits;
}

export function isValidIndianPhone(phone) {
  return INDIAN_PHONE_REGEX.test(phone);
}

export function isValidObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

export function sanitizeText(value, maxLength = 500) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLength);
}

export function parseLocationCoordinates(input) {
  if (!input) return null;
  // Accepts { type: 'Point', coordinates: [lng, lat] } or { lat, lng } or { latitude, longitude }
  let lng;
  let lat;

  if (Array.isArray(input.coordinates) && input.coordinates.length === 2) {
    lng = Number(input.coordinates[0]);
    lat = Number(input.coordinates[1]);
  } else if (input.lng !== undefined && input.lat !== undefined) {
    lng = Number(input.lng);
    lat = Number(input.lat);
  } else if (input.longitude !== undefined && input.latitude !== undefined) {
    lng = Number(input.longitude);
    lat = Number(input.latitude);
  }

  if (
    !Number.isFinite(lng) ||
    !Number.isFinite(lat) ||
    lng < -180 ||
    lng > 180 ||
    lat < -90 ||
    lat > 90
  ) {
    return null;
  }

  return {
    type: 'Point',
    coordinates: [lng, lat],
  };
}
