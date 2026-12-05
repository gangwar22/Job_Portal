import { useEffect, useState } from 'react';
import { Star, CheckCircle2 } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { RatingBadge } from '../components/StarRating';

export function RatingsPage() {
  const { user } = useAuth();
  const [ratings, setRatings] = useState([]);
  const [completedHistory, setCompletedHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user?._id) return;
    api
      .get(`/users/${user._id}/ratings`)
      .then((res) => {
        setRatings(res.data.ratings || []);
        setCompletedHistory(res.data.completedHistory || []);
      })
      .finally(() => setLoading(false));
  }, [user?._id]);

  if (loading) {
    return <div className="h-64 animate-pulse rounded-2xl bg-slate-200" />;
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 pb-20 md:pb-8">
      <div className="rounded-3xl bg-slate-900 p-6 text-white flex items-center justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-amber-300">
            Reputation & Trust
          </p>
          <h1 className="text-2xl font-extrabold mt-1">Your Ratings & Reviews</h1>
        </div>
        <RatingBadge
          averageRating={user?.averageRating}
          ratingCount={user?.ratingCount}
          size="lg"
        />
      </div>

      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <h2 className="text-lg font-extrabold text-slate-900">
          Received Feedback ({ratings.length})
        </h2>
        {ratings.length === 0 ? (
          <p className="text-sm text-slate-500">
            Complete a job and ask the other party to submit a rating to build your reputation.
          </p>
        ) : (
          <div className="space-y-3">
            {ratings.map((r) => (
              <div key={r._id} className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900 text-sm">
                    {r.fromUser?.profile?.businessName || r.fromUser?.name}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-900">
                    <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                    {r.stars} / 5
                  </span>
                </div>
                {r.job && (
                  <p className="text-xs text-slate-500 mt-0.5">
                    {r.job.title} · Rs {r.job.wageAmount} {r.job.wageType}
                  </p>
                )}
                {r.comment && <p className="text-sm text-slate-700 mt-2">“{r.comment}”</p>}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-3">
        <h2 className="text-lg font-extrabold text-slate-900">
          Completed Jobs ({completedHistory.length})
        </h2>
        {completedHistory.length === 0 ? (
          <p className="text-sm text-slate-500">No completed jobs yet.</p>
        ) : (
          completedHistory.map((job) => (
            <div
              key={job._id}
              className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 p-3.5"
            >
              <div>
                <div className="font-bold text-sm text-slate-900">{job.title}</div>
                <div className="text-xs text-slate-500">{job.address}</div>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-bold text-blue-700">
                <CheckCircle2 className="h-4 w-4" /> Rs {job.wageAmount} {job.wageType}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
