import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  PlusCircle,
  Users,
  Edit3,
  XCircle,
  CheckCircle2,
  MapPin,
  IndianRupee,
} from 'lucide-react';
import { api, getApiErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { STATUS_COLORS } from '../utils/constants';
import { RatingBadge } from '../components/StarRating';

export function RecruiterDashboard() {
  const { user } = useAuth();
  const [summary, setSummary] = useState({
    totalJobsPosted: 0,
    openJobs: 0,
    applicationsReceived: 0,
    shortlistedCandidates: 0,
    hiredWorkers: 0,
    completedJobs: 0,
  });
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadJobs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/jobs/my-jobs');
      setSummary(res.data.summary);
      setJobs(res.data.jobs || []);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadJobs();
  }, [loadJobs]);

  const handleStatusChange = async (jobId, status) => {
    try {
      await api.patch(`/jobs/${jobId}/status`, { status });
      await loadJobs();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  const statCards = [
    { label: 'Total Jobs Posted', value: summary.totalJobsPosted, style: 'bg-white border-slate-200' },
    { label: 'Open Jobs', value: summary.openJobs, style: 'bg-emerald-50 border-emerald-200 text-emerald-900' },
    { label: 'Applications Received', value: summary.applicationsReceived, style: 'bg-sky-50 border-sky-200 text-sky-900' },
    { label: 'Shortlisted', value: summary.shortlistedCandidates, style: 'bg-amber-50 border-amber-200 text-amber-900' },
    { label: 'Hired Workers', value: summary.hiredWorkers, style: 'bg-purple-50 border-purple-200 text-purple-900' },
    { label: 'Completed Jobs', value: summary.completedJobs, style: 'bg-blue-50 border-blue-200 text-blue-900' },
  ];

  return (
    <div className="space-y-6 pb-20 md:pb-8">
      <section className="rounded-3xl bg-slate-900 p-6 text-white shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <p className="text-xs font-bold uppercase tracking-wider text-amber-300">
            Recruiter Dashboard
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold">
            {user?.profile?.businessName || user?.name}
          </h1>
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-300">Recruiter Rating:</span>
            <RatingBadge
              averageRating={user?.averageRating}
              ratingCount={user?.ratingCount}
            />
          </div>
        </div>

        <Link
          to="/recruiter/jobs/new"
          className="inline-flex items-center justify-center gap-2 rounded-2xl bg-amber-500 px-5 py-3.5 text-sm font-extrabold text-slate-950 hover:bg-amber-400"
        >
          <PlusCircle className="h-5 w-5" />
          Post New Job
        </Link>
      </section>

      {/* Metrics */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {statCards.map((card) => (
          <div key={card.label} className={`rounded-2xl border p-4 shadow-sm ${card.style}`}>
            <div className="text-xs font-semibold opacity-80">{card.label}</div>
            <div className="text-2xl font-extrabold mt-1">{card.value}</div>
          </div>
        ))}
      </section>

      {error && (
        <div className="rounded-xl bg-rose-50 p-3 text-sm font-medium text-rose-700">{error}</div>
      )}

      {/* Jobs Management List */}
      <section className="space-y-4">
        <h2 className="text-lg font-extrabold text-slate-900">Your Job Postings</h2>

        {loading ? (
          <div className="space-y-3">
            {[1, 2].map((n) => (
              <div key={n} className="h-36 animate-pulse rounded-2xl bg-slate-200" />
            ))}
          </div>
        ) : jobs.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center space-y-3">
            <p className="font-bold text-slate-800">You have not posted any jobs yet.</p>
            <Link
              to="/recruiter/jobs/new"
              className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950"
            >
              <PlusCircle className="h-4 w-4" /> Post Your First Job
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {jobs.map((job) => (
              <div
                key={job._id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${
                          STATUS_COLORS[job.status]
                        }`}
                      >
                        {job.status}
                      </span>
                      <span className="rounded-lg bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-900">
                        {job.category}
                      </span>
                    </div>
                    <Link
                      to={`/jobs/${job._id}`}
                      className="text-lg font-bold text-slate-900 hover:text-amber-700"
                    >
                      {job.title}
                    </Link>
                    <p className="text-xs text-slate-500 flex items-center gap-1 mt-1">
                      <MapPin className="h-3.5 w-3.5" /> {job.address}
                    </p>
                  </div>

                  <div className="text-left sm:text-right">
                    <div className="inline-flex items-center text-lg font-extrabold text-emerald-700">
                      <IndianRupee className="h-4 w-4" />
                      {job.wageAmount}
                      <span className="text-xs font-semibold text-slate-500 ml-1">
                        /{job.wageType}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {job.applicantStats?.total || 0} applicants ·{' '}
                      {job.applicantStats?.Shortlisted || 0} shortlisted ·{' '}
                      {job.applicantStats?.Hired || 0} hired
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 pt-3 border-t border-slate-100">
                  <Link
                    to={`/recruiter/jobs/${job._id}/applicants`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
                  >
                    <Users className="h-4 w-4" />
                    Manage Applicants ({job.applicantStats?.total || 0})
                  </Link>

                  <Link
                    to={`/recruiter/jobs/${job._id}/edit`}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    <Edit3 className="h-4 w-4" />
                    Edit
                  </Link>

                  {(job.status === 'Open' || job.status === 'In Progress') && (
                    <button
                      type="button"
                      onClick={() => handleStatusChange(job._id, 'Completed')}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-bold text-blue-800 hover:bg-blue-100 cursor-pointer"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Mark Completed
                    </button>
                  )}

                  {job.status === 'Open' && (
                    <button
                      type="button"
                      onClick={() => handleStatusChange(job._id, 'Closed')}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 cursor-pointer"
                    >
                      <XCircle className="h-4 w-4" />
                      Close Job
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
