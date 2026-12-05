import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { User, MapPin, Phone, Star, CheckCircle2, Briefcase } from 'lucide-react';
import { api, getApiErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { RatingBadge } from '../components/StarRating';
import { POST_JOB_CATEGORIES } from '../utils/constants';

export function ProfilePage() {
  const { id: paramUserId } = useParams();
  const { user: currentUser, setUser: setAuthUser } = useAuth();

  const isOwnProfile = !paramUserId || paramUserId === currentUser?._id;
  const targetUserId = isOwnProfile ? currentUser?._id : paramUserId;

  const [profileUser, setProfileUser] = useState(null);
  const [ratings, setRatings] = useState([]);
  const [completedHistory, setCompletedHistory] = useState([]);
  const [editing, setEditing] = useState(false);

  const [form, setForm] = useState({
    name: '',
    bio: '',
    skillsText: '',
    experienceYears: 0,
    areaName: '',
    city: '',
    businessName: '',
    preferredCategories: [],
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  const loadProfile = useCallback(async () => {
    if (!targetUserId) return;
    setLoading(true);
    try {
      const [ratingsRes, selfRes] = await Promise.all([
        api.get(`/users/${targetUserId}/ratings`),
        isOwnProfile ? api.get('/users/profile') : Promise.resolve(null),
      ]);

      const u = selfRes?.data?.user || ratingsRes.data.user;
      setProfileUser(u);
      setRatings(ratingsRes.data.ratings || []);
      setCompletedHistory(ratingsRes.data.completedHistory || []);

      if (isOwnProfile && u) {
        setForm({
          name: u.name || '',
          bio: u.profile?.bio || '',
          skillsText: (u.profile?.skills || []).join(', '),
          experienceYears: u.profile?.experienceYears || 0,
          areaName: u.profile?.areaName || '',
          city: u.profile?.city || '',
          businessName: u.profile?.businessName || '',
          preferredCategories: u.profile?.preferredCategories || [],
        });
      }
    } catch (err) {
      setMessage(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [targetUserId, isOwnProfile]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMessage('');
    try {
      const res = await api.put('/users/profile', {
        name: form.name,
        profile: {
          bio: form.bio,
          skills: form.skillsText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          experienceYears: Number(form.experienceYears) || 0,
          areaName: form.areaName,
          city: form.city,
          businessName: form.businessName,
          preferredCategories: form.preferredCategories,
        },
      });
      setProfileUser(res.data.user);
      setAuthUser(res.data.user);
      setEditing(false);
      setMessage('Profile updated successfully!');
    } catch (err) {
      setMessage(getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="h-64 animate-pulse rounded-2xl bg-slate-200" />;
  }

  if (!profileUser) {
    return <div className="rounded-2xl bg-white p-8 text-center">User profile not found.</div>;
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 pb-20 md:pb-8">
      {/* Header Card */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-100 text-amber-800">
              <User className="h-8 w-8" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-extrabold text-slate-900">{profileUser.name}</h1>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold uppercase text-slate-700">
                  {profileUser.role}
                </span>
              </div>
              {profileUser.profile?.businessName && (
                <p className="text-sm font-semibold text-amber-800">
                  {profileUser.profile.businessName}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-3 mt-1.5">
                <RatingBadge
                  averageRating={profileUser.averageRating}
                  ratingCount={profileUser.ratingCount}
                  size="lg"
                />
                {profileUser.phone && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500">
                    <Phone className="h-3.5 w-3.5" /> +91 {profileUser.phone}
                  </span>
                )}
                {(profileUser.profile?.areaName || profileUser.profile?.city) && (
                  <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                    <MapPin className="h-3.5 w-3.5" />
                    {[profileUser.profile.areaName, profileUser.profile.city]
                      .filter(Boolean)
                      .join(', ')}
                  </span>
                )}
              </div>
            </div>
          </div>

          {isOwnProfile && (
            <button
              type="button"
              onClick={() => setEditing((v) => !v)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              {editing ? 'Cancel Edit' : 'Edit Profile'}
            </button>
          )}
        </div>

        {profileUser.profile?.bio && !editing && (
          <p className="text-sm text-slate-700 pt-2 border-t border-slate-100">
            {profileUser.profile.bio}
          </p>
        )}

        {!editing && profileUser.profile?.skills?.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {profileUser.profile.skills.map((skill) => (
              <span
                key={skill}
                className="rounded-lg bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700"
              >
                {skill}
              </span>
            ))}
          </div>
        )}

        {message && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-sm font-semibold text-emerald-800">
            {message}
          </div>
        )}

        {editing && (
          <form onSubmit={handleSave} className="space-y-4 pt-4 border-t border-slate-100">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              {profileUser.role === 'recruiter' ? (
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Shop / Business Name
                  </label>
                  <input
                    type="text"
                    value={form.businessName}
                    onChange={(e) => setForm({ ...form, businessName: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Years of Experience
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={60}
                    value={form.experienceYears}
                    onChange={(e) => setForm({ ...form, experienceYears: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Area / Locality</label>
                <input
                  type="text"
                  value={form.areaName}
                  onChange={(e) => setForm({ ...form, areaName: e.target.value })}
                  placeholder="e.g. Karol Bagh"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">City</label>
                <input
                  type="text"
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  placeholder="e.g. New Delhi"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            {profileUser.role === 'worker' && (
              <>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Skills (comma separated)
                  </label>
                  <input
                    type="text"
                    value={form.skillsText}
                    onChange={(e) => setForm({ ...form, skillsText: e.target.value })}
                    placeholder="Cooking, Cleaning, Driving"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Preferred Work Categories
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {POST_JOB_CATEGORIES.map((cat) => {
                      const active = form.preferredCategories.includes(cat);
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() =>
                            setForm((prev) => ({
                              ...prev,
                              preferredCategories: active
                                ? prev.preferredCategories.filter((c) => c !== cat)
                                : [...prev.preferredCategories, cat],
                            }))
                          }
                          className={`rounded-full px-3 py-1 text-xs font-bold border cursor-pointer ${
                            active
                              ? 'border-amber-500 bg-amber-100 text-amber-950'
                              : 'border-slate-200 bg-slate-50 text-slate-600'
                          }`}
                        >
                          {cat}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">About / Bio</label>
              <textarea
                rows={3}
                value={form.bio}
                onChange={(e) => setForm({ ...form, bio: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-amber-500 px-6 py-3 text-sm font-extrabold text-slate-950 hover:bg-amber-400 cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save Profile'}
            </button>
          </form>
        )}
      </div>

      {/* Ratings & Reviews */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
          <Star className="h-5 w-5 text-amber-500 fill-amber-500" />
          Ratings & Reviews ({ratings.length})
        </h2>

        {ratings.length === 0 ? (
          <p className="text-sm text-slate-500">
            No ratings yet. New users show a “New” badge until their first completed job is rated.
          </p>
        ) : (
          <div className="space-y-3">
            {ratings.map((r) => (
              <div key={r._id} className="rounded-2xl border border-slate-100 bg-slate-50 p-4 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm text-slate-900">
                    {r.fromUser?.profile?.businessName || r.fromUser?.name || 'User'}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-900">
                    <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                    {r.stars} / 5
                  </span>
                </div>
                {r.job && (
                  <p className="text-xs font-semibold text-slate-500">
                    Job: {r.job.title} ({r.job.category})
                  </p>
                )}
                {r.comment && <p className="text-sm text-slate-700 pt-1">“{r.comment}”</p>}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Completed Job History */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
          <Briefcase className="h-5 w-5 text-blue-600" />
          Completed Job History ({completedHistory.length})
        </h2>

        {completedHistory.length === 0 ? (
          <p className="text-sm text-slate-500">No completed jobs yet.</p>
        ) : (
          <div className="space-y-3">
            {completedHistory.map((job) => (
              <div
                key={job._id}
                className="flex items-center justify-between rounded-2xl border border-slate-100 bg-slate-50 p-4"
              >
                <div>
                  <div className="font-bold text-slate-900 text-sm">{job.title}</div>
                  <div className="text-xs text-slate-500">
                    {job.category} · {job.address}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-bold text-emerald-700">
                    Rs {job.wageAmount} {job.wageType}
                  </div>
                  <div className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Completed
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
