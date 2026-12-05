import { useCallback, useEffect, useState } from 'react';
import { MapPin, Navigation, Search, AlertTriangle } from 'lucide-react';
import { api, getApiErrorMessage } from '../services/api';
import { useLocationContext } from '../context/LocationContext';
import { JOB_CATEGORIES, MANUAL_AREAS } from '../utils/constants';
import { JobCard } from '../components/JobCard';

export function NearbyJobsPage() {
  const {
    coords,
    radiusKm,
    setRadiusKm,
    locating,
    locationError,
    detectGpsLocation,
    selectManualArea,
  } = useLocationContext();

  const [category, setCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [applyingId, setApplyingId] = useState(null);
  const [message, setMessage] = useState('');

  const fetchNearbyJobs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/jobs/nearby', {
        params: {
          lat: coords.lat,
          lng: coords.lng,
          radius: radiusKm,
          category: category === 'All' ? undefined : category,
          search: search.trim() || undefined,
        },
      });
      setJobs(res.data.jobs || []);
    } catch (err) {
      setMessage(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [coords.lat, coords.lng, radiusKm, category, search]);

  useEffect(() => {
    fetchNearbyJobs();
  }, [fetchNearbyJobs]);

  const handleApply = async (jobId) => {
    setApplyingId(jobId);
    setMessage('');
    try {
      await api.post(`/applications/${jobId}/apply`);
      setMessage('Applied successfully! Track status in My Applications.');
      await fetchNearbyJobs();
    } catch (err) {
      setMessage(getApiErrorMessage(err));
    } finally {
      setApplyingId(null);
    }
  };

  return (
    <div className="space-y-6 pb-20 md:pb-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Nearby Open Jobs</h1>
          <p className="text-sm text-slate-600 flex items-center gap-1.5 mt-0.5">
            <MapPin className="h-4 w-4 text-amber-600" />
            {coords.label} · Within {radiusKm} km
          </p>
        </div>

        <button
          type="button"
          onClick={detectGpsLocation}
          disabled={locating}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-slate-800 cursor-pointer"
        >
          <Navigation className="h-4 w-4" />
          {locating ? 'Locating...' : 'Refresh GPS Location'}
        </button>
      </div>

      {locationError && (
        <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-medium text-amber-900">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{locationError}</span>
        </div>
      )}

      {/* Filters */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search job title or area..."
              className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2.5 text-sm focus:border-amber-500 focus:outline-none"
            />
          </div>

          <select
            value={MANUAL_AREAS.some((a) => a.label === coords.label) ? coords.label : ''}
            onChange={(e) => {
              const found = MANUAL_AREAS.find((a) => a.label === e.target.value);
              if (found) selectManualArea(found);
            }}
            className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm"
          >
            <option value="">Manual area fallback...</option>
            {MANUAL_AREAS.map((a) => (
              <option key={a.label} value={a.label}>
                {a.label}
              </option>
            ))}
          </select>

          <select
            value={radiusKm}
            onChange={(e) => setRadiusKm(Number(e.target.value))}
            className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm font-semibold"
          >
            <option value={2}>Within 2 km</option>
            <option value={5}>Within 5 km (Default)</option>
            <option value={10}>Within 10 km (Max)</option>
          </select>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1">
          {JOB_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold border cursor-pointer ${
                category === cat
                  ? 'border-amber-500 bg-amber-500 text-slate-950'
                  : 'border-slate-200 bg-slate-50 text-slate-700'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {message && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm font-semibold text-emerald-800">
          {message}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-48 animate-pulse rounded-2xl bg-slate-200" />
          ))}
        </div>
      ) : jobs.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="font-bold text-slate-800">No open jobs matched your filters within {radiusKm} km.</p>
          <p className="text-sm text-slate-500 mt-1">
            Try expanding radius to 10 km or choosing Connaught Place / Karol Bagh.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {jobs.map((job) => (
            <JobCard key={job._id} job={job} onApply={handleApply} applyingId={applyingId} />
          ))}
        </div>
      )}
    </div>
  );
}
