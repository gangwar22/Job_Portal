import { createContext, useCallback, useContext, useState } from 'react';
import { MANUAL_AREAS } from '../utils/constants';

const LocationContext = createContext(null);

export function LocationProvider({ children }) {
  const [coords, setCoords] = useState(() => {
    const saved = localStorage.getItem('rozgar_location');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        // Ignore parse error
      }
    }
    // Default fallback to Karol Bagh, New Delhi until GPS or manual pick
    return {
      lat: MANUAL_AREAS[1].lat,
      lng: MANUAL_AREAS[1].lng,
      label: MANUAL_AREAS[1].label,
      source: 'default',
    };
  });

  const [radiusKm, setRadiusKm] = useState(5);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState('');

  const selectManualArea = useCallback((area) => {
    const next = {
      lat: area.lat,
      lng: area.lng,
      label: area.label,
      source: 'manual',
    };
    setCoords(next);
    setLocationError('');
    localStorage.setItem('rozgar_location', JSON.stringify(next));
  }, []);

  const detectGpsLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setPermissionDenied(true);
      setLocationError('Geolocation is not supported by your browser. Please select your area manually.');
      return;
    }

    setLocating(true);
    setLocationError('');
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const next = {
          lat: Number(position.coords.latitude.toFixed(6)),
          lng: Number(position.coords.longitude.toFixed(6)),
          label: `GPS (${position.coords.latitude.toFixed(3)}, ${position.coords.longitude.toFixed(3)})`,
          source: 'gps',
        };
        setCoords(next);
        setPermissionDenied(false);
        setLocating(false);
        localStorage.setItem('rozgar_location', JSON.stringify(next));
      },
      (err) => {
        setLocating(false);
        if (err.code === err.PERMISSION_DENIED) {
          setPermissionDenied(true);
          setLocationError(
            'Location permission was denied. Please enable location access in your browser or choose your area manually below.'
          );
        } else {
          setLocationError(
            'Could not detect GPS location right now. Please select your area manually.'
          );
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  }, []);

  return (
    <LocationContext.Provider
      value={{
        coords,
        radiusKm,
        setRadiusKm: (r) => setRadiusKm(Math.min(Math.max(Number(r) || 5, 1), 10)),
        permissionDenied,
        locating,
        locationError,
        detectGpsLocation,
        selectManualArea,
      }}
    >
      {children}
    </LocationContext.Provider>
  );
}

export function useLocationContext() {
  const ctx = useContext(LocationContext);
  if (!ctx) throw new Error('useLocationContext must be used inside LocationProvider');
  return ctx;
}
