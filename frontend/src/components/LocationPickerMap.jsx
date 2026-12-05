import { useState } from 'react';
import { MapPin, Navigation } from 'lucide-react';
import { MANUAL_AREAS } from '../utils/constants';

export function LocationPickerMap({ lat, lng, onChange }) {
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState('');

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      setGeoError('Browser geolocation is unavailable. Choose an area or enter coordinates.');
      return;
    }
    setLocating(true);
    setGeoError('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        onChange({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        });
      },
      () => {
        setLocating(false);
        setGeoError('Location permission denied. Please choose an area from the list or adjust coordinates.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const bboxDelta = 0.015;
  const osmUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${lng - bboxDelta},${lat - bboxDelta},${lng + bboxDelta},${lat + bboxDelta}&layer=mapnik&marker=${lat},${lng}`;

  return (
    <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
          <MapPin className="h-4 w-4 text-amber-600" />
          <span>Job Location on Map</span>
        </div>
        <button
          type="button"
          onClick={handleUseCurrentLocation}
          disabled={locating}
          className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
        >
          <Navigation className="h-3.5 w-3.5" />
          {locating ? 'Detecting...' : 'Use My GPS'}
        </button>
      </div>

      {geoError && (
        <p className="text-xs font-medium text-rose-600">{geoError}</p>
      )}

      <div>
        <label className="block text-xs font-semibold text-slate-600 mb-1">
          Quick Select Locality
        </label>
        <select
          value=""
          onChange={(e) => {
            const area = MANUAL_AREAS.find((a) => a.label === e.target.value);
            if (area) onChange({ lat: area.lat, lng: area.lng, areaLabel: area.label });
          }}
          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">-- Choose preset Indian locality --</option>
          {MANUAL_AREAS.map((area) => (
            <option key={area.label} value={area.label}>
              {area.label}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            Latitude
          </label>
          <input
            type="number"
            step="any"
            value={lat}
            onChange={(e) => onChange({ lat: Number(e.target.value), lng })}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            required
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            Longitude
          </label>
          <input
            type="number"
            step="any"
            value={lng}
            onChange={(e) => onChange({ lat, lng: Number(e.target.value) })}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            required
          />
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white h-48">
        <iframe
          title="Job Location Map Preview"
          src={osmUrl}
          className="h-full w-full border-0"
          loading="lazy"
        />
      </div>
    </div>
  );
}
