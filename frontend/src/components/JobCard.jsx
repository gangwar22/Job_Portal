import { Link } from 'react-router-dom';
import {
  MapPin,
  Clock,
  Calendar,
  IndianRupee,
  CheckCircle2,
  Building2,
} from 'lucide-react';
import { RatingBadge } from './StarRating';
import { STATUS_COLORS } from '../utils/constants';

export function JobCard({ job, onApply, applyingId }) {
  const distanceLabel =
    job.distanceMeters !== undefined
      ? job.distanceMeters < 1000
        ? `${Math.round(job.distanceMeters)} m away`
        : `${(job.distanceMeters / 1000).toFixed(1)} km away`
      : null;

  const recruiterName =
    job.recruiter?.businessName || job.recruiter?.name || 'Local Recruiter';

  const statusBadge = job.applicationStatus ? STATUS_COLORS[job.applicationStatus] : null;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md flex flex-col justify-between gap-4">
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="inline-block rounded-lg bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-900 mb-1.5">
              {job.category}
            </span>
            <Link
              to={`/jobs/${job._id}`}
              className="block text-lg font-bold text-slate-900 hover:text-amber-700 leading-snug"
            >
              {job.title}
            </Link>
          </div>
          <div className="text-right shrink-0">
            <div className="inline-flex items-center text-lg font-extrabold text-emerald-700">
              <IndianRupee className="h-4 w-4" />
              {job.wageAmount}
            </div>
            <div className="text-xs font-medium text-slate-500">{job.wageType}</div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-700">
          <div className="flex items-center gap-1.5 font-medium">
            <Building2 className="h-4 w-4 text-slate-400" />
            <span>{recruiterName}</span>
          </div>
          {job.recruiter && (
            <RatingBadge
              averageRating={job.recruiter.averageRating}
              ratingCount={job.recruiter.ratingCount}
            />
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-600 pt-1">
          <div className="flex items-center gap-1.5">
            <MapPin className="h-4 w-4 text-amber-600 shrink-0" />
            <span className="truncate">
              {distanceLabel ? `${distanceLabel} · ` : ''}
              {job.address}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <Clock className="h-4 w-4 text-slate-400 shrink-0" />
            <span>{job.timing}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Calendar className="h-4 w-4 text-slate-400 shrink-0" />
            <span>Duration: {job.duration}</span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-3 pt-2 border-t border-slate-100">
        <Link
          to={`/jobs/${job._id}`}
          className="flex-1 rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-center text-sm font-semibold text-slate-700 hover:bg-slate-100"
        >
          View Details
        </Link>

        {onApply && (
          job.applicationStatus ? (
            <span
              className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border px-4 py-2.5 text-sm font-bold ${statusBadge}`}
            >
              <CheckCircle2 className="h-4 w-4" />
              {job.applicationStatus}
            </span>
          ) : (
            <button
              type="button"
              disabled={applyingId === job._id}
              onClick={() => onApply(job._id)}
              className="flex-1 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-bold text-slate-950 shadow-sm hover:bg-amber-400 disabled:opacity-60 cursor-pointer"
            >
              {applyingId === job._id ? 'Applying...' : 'Apply in 1 Tap'}
            </button>
          )
        )}
      </div>
    </div>
  );
}
