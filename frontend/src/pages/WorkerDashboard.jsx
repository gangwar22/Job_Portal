import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  MapPin,
  Mic,
  Navigation,
  User,
  ClipboardList,
  AlertTriangle,
  Sparkles,
} from 'lucide-react';
import { api, getApiErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useLocationContext } from '../context/LocationContext';
import { JOB_CATEGORIES, MANUAL_AREAS } from '../utils/constants';
import { JobCard } from '../components/JobCard';
import { RatingBadge } from '../components/StarRating';
import { t } from '../utils/i18n';

export function WorkerDashboard() {
  const { user, language } = useAuth();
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
  const [jobs, setJobs] = useState([]);
  const [appSummary, setAppSummary] = useState({
    total: 0,
    applied: 0,
    shortlisted: 0,
    hired: 0,
    completed: 0,
  });
  const [loadingJobs, setLoadingJobs] = useState(true);
  const [applyingId, setApplyingId] = useState(null);
  const [feedback, setFeedback] = useState('');

  const loadData = useCallback(async () => {
    setLoadingJobs(true);
    try {
      const [jobsRes, appsRes] = await Promise.all([
        api.get('/jobs/nearby', {
          params: {
            lat: coords.lat,
            lng: coords.lng,
            radius: radiusKm,
            category: category === 'All' ? undefined : category,
          },
        }),
        api.get('/applications/my-applications'),
      ]);
      setJobs(jobsRes.data.jobs || []);
      if (appsRes.data.summary) setAppSummary(appsRes.data.summary);
    } catch (err) {
      setFeedback(getApiErrorMessage(err));
    } finally {
      setLoadingJobs(false);
    }
  }, [coords.lat, coords.lng, radiusKm, category]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleApply = async (jobId) => {
    setApplyingId(jobId);
    setFeedback('');
    try {
      await api.post(`/applications/${jobId}/apply`);
      setFeedback('Application submitted successfully!');
      await loadData();
    } catch (err) {
      setFeedback(getApiErrorMessage(err));
    } finally {
      setApplyingId(null);
    }
  };

  return (
    <div className="space-y-6 pb-20 md:pb-8">
      {/* 1. Welcome + 6. Rating + 7. Ask Rozgar + 8. Profile Shortcuts */}
      <section className="rounded-3xl bg-gradient-to-r from-slate-900 to-slate-800 p-6 text-white shadow-lg">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-5">
          <div className="space-y-2">
            <p className="text-xs font-bold uppercase tracking-wider text-amber-300">
              Worker Dashboard
            </p>
            <h1 className="text-2xl sm:text-3xl font-extrabold">
              {t(language, 'welcomeBack')}, {user?.name}!
            </h1>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <span className="text-xs text-slate-300">Your Rating:</span>
              <RatingBadge
                averageRating={user?.averageRating}
                ratingCount={user?.ratingCount}
                size="lg"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              to="/assistant"
              className="inline-flex items-center gap-2 rounded-2xl bg-amber-500 px-5 py-3.5 text-sm font-extrabold text-slate-950 shadow hover:bg-amber-400"
            >
              <Mic className="h-5 w-5" />
              Ask Rozgar AI
              <Sparkles className="h-4 w-4" />
            </Link>
            <Link
              to="/worker/profile"
              className="inline-flex items-center gap-2 rounded-2xl bg-white/10 border border-white/20 px-4 py-3.5 text-sm font-bold text-white hover:bg-white/20"
            >
              <User className="h-4 w-4" />
              My Profile
            </Link>
          </div>
        </div>
      </section>

      {/* 5. Application Summary */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Link
          to="/worker/applications"
          className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm hover:border-amber-300"
        >
          <div className="text-xs font-semibold text-slate-500">Total Applied</div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1">{appSummary.total}</div>
        </Link>
        <Link
          to="/worker/applications"
          className="rounded-2xl border border-amber-200 bg-amber-50 p-4 shadow-sm"
        >
          <div className="text-xs font-semibold text-amber-800">Shortlisted</div>
          <div className="text-2xl font-extrabold text-amber-900 mt-1">{appSummary.shortlisted}</div>
        </Link>
        <Link
          to="/worker/applications"
          className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 shadow-sm"
        >
          <div className="text-xs font-semibold text-emerald-800">Hired</div>
          <div className="text-2xl font-extrabold text-emerald-900 mt-1">{appSummary.hired}</div>
        </Link>
        <Link
          to="/worker/applications"
          className="rounded-2xl border border-blue-200 bg-blue-50 p-4 shadow-sm"
        >
          <div className="text-xs font-semibold text-blue-800">Completed</div>
          <div className="text-2xl font-extrabold text-blue-900 mt-1">{appSummary.completed}</div>
        </Link>
      </section>

      {/* 2. Current Location & Radius Control */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <MapPin className="h-5 w-5 text-amber-600 mt-0.5 shrink-0" />
            <div>
              <div className="text-sm font-bold text-slate-900">
                Current Search Location: {coords.label}
              </div>
              <div className="text-xs text-slate-500">
                Showing open jobs within {radiusKm} km sorted by nearest distance
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={detectGpsLocation}
            disabled={locating}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-slate-800 cursor-pointer"
          >
            <Navigation className="h-4 w-4" />
            {locating ? 'Detecting GPS...' : t(language, 'detectLocation')}
          </button>
        </div>

        {locationError && (
          <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-medium text-amber-900">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-700" />
            <span>{locationError}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              {t(language, 'manualArea')}
            </label>
            <select
              value={MANUAL_AREAS.some((a) => a.label === coords.label) ? coords.label : ''}
              onChange={(e) => {
                const found = MANUAL_AREAS.find((a) => a.label === e.target.value);
                if (found) selectManualArea(found);
              }}
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm font-medium"
            >
              <option value="">Select locality fallback...</option>
              {MANUAL_AREAS.map((area) => (
                <option key={area.label} value={area.label}>
                  {area.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              {t(language, 'radiusLabel')} ({radiusKm} km, max 10 km)
            </label>
            <div className="flex gap-2">
              {[3, 5, 10].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRadiusKm(r)}
                  className={`flex-1 rounded-xl border py-2 text-sm font-bold cursor-pointer ${
                    radiusKm === r
                      ? 'border-amber-500 bg-amber-100 text-amber-950'
                      : 'border-slate-200 bg-slate-50 text-slate-700'
                  }`}
                >
                  {r} km
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 4. Job Categories */}
      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-extrabold text-slate-900">Job Categories</h2>
          <Link to="/jobs" className="text-xs font-bold text-amber-700 hover:underline">
            Explore All Nearby →
          </Link>
        </div>
        <div className="flex gap-2 overflow-x-auto pb-2">
          {JOB_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`shrink-0 rounded-full px-4 py-2 text-xs font-bold border transition cursor-pointer ${
                category === cat
                  ? 'border-amber-500 bg-amber-500 text-slate-950'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </section>

      {feedback && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm font-semibold text-emerald-800">
          {feedback}
        </div>
      )}

      {/* 3. Nearby Available Jobs */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-extrabold text-slate-900">
            Nearby Open Jobs ({jobs.length})
          </h2>
          <Link
            to="/worker/applications"
            className="inline-flex items-center gap-1 text-xs font-bold text-slate-600 hover:text-slate-900"
          >
            <ClipboardList className="h-4 w-4" /> My Applications
          </Link>
        </div>

        {loadingJobs ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[1, 2].map((n) => (
              <div key={n} className="h-48 animate-pulse rounded-2xl bg-slate-200" />
            ))}
          </div>
        ) : jobs.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center space-y-2">
            <p className="font-bold text-slate-800">
              No open jobs found within {radiusKm} km for {category}.
            </p>
            <p className="text-sm text-slate-500">
              Try increasing the radius to 10 km, selecting All categories, or choosing another area.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {jobs.map((job) => (
              <JobCard
                key={job._id}
                job={job}
                onApply={handleApply}
                applyingId={applyingId}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
