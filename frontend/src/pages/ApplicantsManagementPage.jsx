import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowUpDown,
  CheckCircle2,
  Star,
  UserCheck,
  UserX,
  Briefcase,
} from 'lucide-react';
import { api, getApiErrorMessage } from '../services/api';
import { STATUS_COLORS } from '../utils/constants';
import { RatingBadge } from '../components/StarRating';
import { RatingModal } from '../components/RatingModal';

export function ApplicantsManagementPage() {
  const { id: jobId } = useParams();
  const [job, setJob] = useState(null);
  const [applicants, setApplicants] = useState([]);
  const [sortBy, setSortBy] = useState('recent');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [ratingTarget, setRatingTarget] = useState(null);

  const loadApplicants = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get(`/applications/job/${jobId}`, {
        params: sortBy === 'rating' ? { sortBy: 'rating' } : undefined,
      });
      setJob(res.data.job);
      setApplicants(res.data.applicants || []);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [jobId, sortBy]);

  useEffect(() => {
    loadApplicants();
  }, [loadApplicants]);

  const handleStatusUpdate = async (applicationId, status) => {
    setError('');
    try {
      await api.patch(`/applications/${applicationId}/status`, { status });
      await loadApplicants();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  const handleCompleteJob = async () => {
    setError('');
    try {
      await api.patch(`/jobs/${jobId}/status`, { status: 'Completed' });
      await loadApplicants();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6 pb-20 md:pb-8">
      <Link
        to="/recruiter/dashboard"
        className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Dashboard
      </Link>

      {job && (
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span
                className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${
                  STATUS_COLORS[job.status]
                }`}
              >
                {job.status}
              </span>
              <span className="text-xs font-semibold text-slate-500">
                Rs {job.wageAmount} {job.wageType}
              </span>
            </div>
            <h1 className="text-2xl font-extrabold text-slate-900">
              Applicants for {job.title}
            </h1>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSortBy((s) => (s === 'rating' ? 'recent' : 'rating'))}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2.5 text-xs font-bold cursor-pointer ${
                sortBy === 'rating'
                  ? 'border-amber-500 bg-amber-100 text-amber-950'
                  : 'border-slate-300 bg-white text-slate-700'
              }`}
            >
              <ArrowUpDown className="h-4 w-4" />
              {sortBy === 'rating' ? 'Sorted by Highest Rating' : 'Sort by Rating'}
            </button>

            {(job.status === 'Open' || job.status === 'In Progress') && (
              <button
                type="button"
                onClick={handleCompleteJob}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-blue-500 cursor-pointer"
              >
                <CheckCircle2 className="h-4 w-4" />
                Mark Job Completed
              </button>
            )}
          </div>
        </div>
      )}

      {error && <div className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}

      {loading ? (
        <div className="space-y-3">
          {[1, 2].map((n) => (
            <div key={n} className="h-36 animate-pulse rounded-2xl bg-slate-200" />
          ))}
        </div>
      ) : applicants.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="font-bold text-slate-800">No workers have applied to this job yet.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {applicants.map((app) => {
            const w = app.worker;
            if (!w) return null;
            const canRate =
              job?.status === 'Completed' &&
              (app.status === 'Completed' || app.status === 'Hired') &&
              !app.ratingGiven;

            return (
              <div
                key={app._id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        to={`/users/${w._id}`}
                        className="text-lg font-bold text-slate-900 hover:text-amber-700"
                      >
                        {w.name}
                      </Link>
                      <RatingBadge
                        averageRating={w.averageRating}
                        ratingCount={w.ratingCount}
                      />
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${
                          STATUS_COLORS[app.status]
                        }`}
                      >
                        {app.status}
                      </span>
                    </div>

                    {w.profile?.bio && (
                      <p className="text-sm text-slate-600">{w.profile.bio}</p>
                    )}

                    <div className="flex flex-wrap gap-2 text-xs text-slate-500 pt-1">
                      {w.profile?.areaName && <span>Area: {w.profile.areaName}</span>}
                      {w.profile?.experienceYears > 0 && (
                        <span>· {w.profile.experienceYears} yrs experience</span>
                      )}
                      {w.profile?.skills?.length > 0 && (
                        <span>· Skills: {w.profile.skills.join(', ')}</span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {job?.status !== 'Closed' && job?.status !== 'Completed' && (
                      <>
                        {app.status === 'Applied' && (
                          <button
                            type="button"
                            onClick={() => handleStatusUpdate(app._id, 'Shortlisted')}
                            className="inline-flex items-center gap-1 rounded-xl bg-amber-100 border border-amber-300 px-3.5 py-2 text-xs font-bold text-amber-950 hover:bg-amber-200 cursor-pointer"
                          >
                            <UserCheck className="h-4 w-4" /> Shortlist
                          </button>
                        )}
                        {(app.status === 'Applied' || app.status === 'Shortlisted') && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleStatusUpdate(app._id, 'Hired')}
                              className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-500 cursor-pointer"
                            >
                              <Briefcase className="h-4 w-4" /> Hire Worker
                            </button>
                            <button
                              type="button"
                              onClick={() => handleStatusUpdate(app._id, 'Rejected')}
                              className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 cursor-pointer"
                            >
                              <UserX className="h-4 w-4" /> Reject
                            </button>
                          </>
                        )}
                      </>
                    )}

                    {canRate && (
                      <button
                        type="button"
                        onClick={() =>
                          setRatingTarget({
                            jobId,
                            toUserId: w._id,
                            targetName: w.name,
                          })
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 cursor-pointer"
                      >
                        <Star className="h-4 w-4 fill-slate-950" /> Rate Worker
                      </button>
                    )}

                    {app.ratingGiven && (
                      <span className="inline-flex items-center gap-1 rounded-xl bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800">
                        <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                        Rated {app.ratingGiven.stars}/5
                      </span>
                    )}
                  </div>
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
          onSuccess={loadApplicants}
        />
      )}
    </div>
  );
}
