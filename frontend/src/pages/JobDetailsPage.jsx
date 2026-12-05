import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  MapPin,
  Clock,
  Calendar,
  Users,
  IndianRupee,
  ArrowLeft,
  Building2,
  Star,
  CheckCircle2,
} from 'lucide-react';
import { api, getApiErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { RatingBadge } from '../components/StarRating';
import { RatingModal } from '../components/RatingModal';
import { STATUS_COLORS } from '../utils/constants';

export function JobDetailsPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const [job, setJob] = useState(null);
  const [myApplication, setMyApplication] = useState(null);
  const [hasRated, setHasRated] = useState(false);
  const [showRatingModal, setShowRatingModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const loadJob = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get(`/jobs/${id}`);
      setJob(res.data.job);
      setMyApplication(res.data.myApplication);
      setHasRated(res.data.hasRated);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadJob();
  }, [loadJob]);

  const handleApply = async () => {
    setApplying(true);
    setFeedback('');
    try {
      await api.post(`/applications/${id}/apply`);
      setFeedback('Applied successfully!');
      await loadJob();
    } catch (err) {
      setFeedback(getApiErrorMessage(err));
    } finally {
      setApplying(false);
    }
  };

  if (loading) {
    return <div className="h-64 animate-pulse rounded-2xl bg-slate-200" />;
  }

  if (error || !job) {
    return (
      <div className="rounded-2xl bg-white p-8 text-center space-y-3">
        <p className="font-bold text-rose-600">{error || 'Job not found'}</p>
        <Link to="/" className="text-sm font-bold text-amber-700 hover:underline">
          ← Go Back
        </Link>
      </div>
    );
  }

  const coords = job.location?.coordinates || [77.2167, 28.6315];
  const [lng, lat] = coords;
  const delta = 0.01;
  const osmUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${lng - delta},${lat - delta},${lng + delta},${lat + delta}&layer=mapnik&marker=${lat},${lng}`;

  const isOwner = user?.role === 'recruiter' && job.recruiter?._id === user._id;
  const canRateRecruiter =
    user?.role === 'worker' &&
    job.status === 'Completed' &&
    (myApplication?.status === 'Completed' || myApplication?.status === 'Hired') &&
    !hasRated;

  return (
    <div className="mx-auto max-w-3xl space-y-6 pb-20 md:pb-8">
      <Link
        to={user?.role === 'recruiter' ? '/recruiter/dashboard' : '/jobs'}
        className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Jobs
      </Link>

      <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-lg bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900">
                {job.category}
              </span>
              <span
                className={`rounded-full border px-3 py-0.5 text-xs font-bold ${
                  STATUS_COLORS[job.status]
                }`}
              >
                {job.status}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">{job.title}</h1>
          </div>

          <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-right">
            <div className="inline-flex items-center text-2xl font-black text-emerald-700">
              <IndianRupee className="h-5 w-5" />
              {job.wageAmount}
            </div>
            <div className="text-xs font-bold text-emerald-800">{job.wageType}</div>
          </div>
        </div>

        {/* Recruiter Card */}
        {job.recruiter && (
          <Link
            to={`/users/${job.recruiter._id}`}
            className="flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50 p-4 hover:border-amber-300"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-900 text-white">
                <Building2 className="h-5 w-5" />
              </div>
              <div>
                <div className="font-bold text-slate-900">
                  {job.recruiter.businessName || job.recruiter.name}
                </div>
                <div className="text-xs text-slate-500">
                  Posted by {job.recruiter.name} · Tap to view ratings
                </div>
              </div>
            </div>
            <RatingBadge
              averageRating={job.recruiter.averageRating}
              ratingCount={job.recruiter.ratingCount}
            />
          </Link>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm text-slate-700">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-amber-600 shrink-0" />
            <span>{job.address}</span>
          </div>
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-slate-500 shrink-0" />
            <span>Timing: {job.timing}</span>
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-slate-500 shrink-0" />
            <span>
              Starts: {new Date(job.startDate).toLocaleDateString()} · Duration: {job.duration}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-slate-500 shrink-0" />
            <span>Workers Needed: {job.workersRequired}</span>
          </div>
        </div>

        <div className="space-y-2">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
            Job Description
          </h2>
          <p className="text-slate-700 leading-relaxed">{job.description}</p>
        </div>

        {job.requirements && (
          <div className="space-y-1 rounded-2xl bg-amber-50/70 border border-amber-200 p-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-amber-900">
              Additional Requirements
            </h3>
            <p className="text-sm text-amber-950">{job.requirements}</p>
          </div>
        )}

        <div className="overflow-hidden rounded-2xl border border-slate-200 h-52">
          <iframe title="Job Map" src={osmUrl} className="h-full w-full border-0" loading="lazy" />
        </div>

        {feedback && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-sm font-semibold text-emerald-800">
            {feedback}
          </div>
        )}

        {/* Action Footer */}
        <div className="flex flex-wrap gap-3 pt-2">
          {user?.role === 'worker' && (
            <>
              {myApplication ? (
                <span
                  className={`inline-flex items-center gap-2 rounded-2xl border px-6 py-3.5 text-sm font-bold ${
                    STATUS_COLORS[myApplication.status]
                  }`}
                >
                  <CheckCircle2 className="h-5 w-5" />
                  Application Status: {myApplication.status}
                </span>
              ) : job.status === 'Open' ? (
                <button
                  type="button"
                  disabled={applying}
                  onClick={handleApply}
                  className="rounded-2xl bg-amber-500 px-8 py-4 text-base font-extrabold text-slate-950 shadow hover:bg-amber-400 cursor-pointer"
                >
                  {applying ? 'Applying...' : 'Apply in 1 Tap'}
                </button>
              ) : (
                <span className="rounded-2xl bg-slate-100 px-5 py-3 text-sm font-semibold text-slate-600">
                  Applications Closed ({job.status})
                </span>
              )}

              {canRateRecruiter && (
                <button
                  type="button"
                  onClick={() => setShowRatingModal(true)}
                  className="inline-flex items-center gap-2 rounded-2xl bg-slate-900 px-6 py-3.5 text-sm font-bold text-white hover:bg-slate-800 cursor-pointer"
                >
                  <Star className="h-4 w-4 text-amber-400 fill-amber-400" />
                  Rate Recruiter
                </button>
              )}
            </>
          )}

          {isOwner && (
            <>
              <Link
                to={`/recruiter/jobs/${job._id}/applicants`}
                className="rounded-2xl bg-slate-900 px-6 py-3.5 text-sm font-bold text-white hover:bg-slate-800"
              >
                Manage Applicants
              </Link>
              <Link
                to={`/recruiter/jobs/${job._id}/edit`}
                className="rounded-2xl border border-slate-300 px-6 py-3.5 text-sm font-bold text-slate-700 hover:bg-slate-50"
              >
                Edit Job
              </Link>
            </>
          )}
        </div>
      </div>

      {showRatingModal && job.recruiter && (
        <RatingModal
          jobId={job._id}
          toUserId={job.recruiter._id}
          targetName={job.recruiter.businessName || job.recruiter.name}
          onClose={() => setShowRatingModal(false)}
          onSuccess={loadJob}
        />
      )}
    </div>
  );
}
