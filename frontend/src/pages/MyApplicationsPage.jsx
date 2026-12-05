import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { IndianRupee, MapPin, Star, CheckCircle2 } from 'lucide-react';
import { api, getApiErrorMessage } from '../services/api';
import { STATUS_COLORS } from '../utils/constants';
import { RatingBadge } from '../components/StarRating';
import { RatingModal } from '../components/RatingModal';

export function MyApplicationsPage() {
  const [applications, setApplications] = useState([]);
  const [summary, setSummary] = useState({ total: 0, shortlisted: 0, hired: 0, completed: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [ratingTarget, setRatingTarget] = useState(null);

  const loadApplications = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/applications/my-applications');
      setApplications(res.data.applications || []);
      if (res.data.summary) setSummary(res.data.summary);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadApplications();
  }, [loadApplications]);

  return (
    <div className="space-y-6 pb-20 md:pb-8">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">My Applications</h1>
        <p className="text-sm text-slate-600">
          Track your job application progress and rate recruiters after completing work.
        </p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-semibold text-slate-500">Total</div>
          <div className="text-2xl font-extrabold mt-1">{summary.total}</div>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <div className="text-xs font-semibold text-amber-800">Shortlisted</div>
          <div className="text-2xl font-extrabold text-amber-900 mt-1">{summary.shortlisted}</div>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
          <div className="text-xs font-semibold text-emerald-800">Hired</div>
          <div className="text-2xl font-extrabold text-emerald-900 mt-1">{summary.hired}</div>
        </div>
        <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4">
          <div className="text-xs font-semibold text-blue-800">Completed</div>
          <div className="text-2xl font-extrabold text-blue-900 mt-1">{summary.completed}</div>
        </div>
      </div>

      {error && <div className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-32 animate-pulse rounded-2xl bg-slate-200" />
          ))}
        </div>
      ) : applications.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center space-y-3">
          <p className="font-bold text-slate-800">You have not applied to any jobs yet.</p>
          <Link
            to="/jobs"
            className="inline-block rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950"
          >
            Find Nearby Jobs
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {applications.map((app) => {
            const job = app.job;
            if (!job) return null;
            const recruiterName =
              job.recruiter?.profile?.businessName || job.recruiter?.name || 'Local Recruiter';
            const canRate =
              job.status === 'Completed' &&
              (app.status === 'Completed' || app.status === 'Hired') &&
              !app.hasRated;

            return (
              <div
                key={app._id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full border px-3 py-0.5 text-xs font-bold ${
                        STATUS_COLORS[app.status]
                      }`}
                    >
                      {app.status}
                    </span>
                    <span className="text-xs text-slate-500">
                      Applied on {new Date(app.appliedAt).toLocaleDateString()}
                    </span>
                  </div>
                  <Link
                    to={`/jobs/${job._id}`}
                    className="block text-lg font-bold text-slate-900 hover:text-amber-700"
                  >
                    {job.title}
                  </Link>
                  <div className="flex flex-wrap items-center gap-3 text-sm text-slate-600">
                    <span>{recruiterName}</span>
                    {job.recruiter && (
                      <RatingBadge
                        averageRating={job.recruiter.averageRating}
                        ratingCount={job.recruiter.ratingCount}
                      />
                    )}
                    <span className="inline-flex items-center font-bold text-emerald-700">
                      <IndianRupee className="h-3.5 w-3.5" />
                      {job.wageAmount} {job.wageType}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" /> {job.address}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Link
                    to={`/jobs/${job._id}`}
                    className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    Details
                  </Link>

                  {canRate && job.recruiter && (
                    <button
                      type="button"
                      onClick={() =>
                        setRatingTarget({
                          jobId: job._id,
                          toUserId: job.recruiter._id,
                          targetName: recruiterName,
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 cursor-pointer"
                    >
                      <Star className="h-3.5 w-3.5 fill-slate-950" />
                      Rate Recruiter
                    </button>
                  )}

                  {app.hasRated && (
                    <span className="inline-flex items-center gap-1 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Rated
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {ratingTarget && (
        <RatingModal
          jobId={ratingTarget.jobId}
          toUserId={ratingTarget.toUserId}
          targetName={ratingTarget.targetName}
          onClose={() => setRatingTarget(null)}
          onSuccess={loadApplications}
        />
      )}
    </div>
  );
}
