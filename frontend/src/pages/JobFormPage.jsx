import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { api, getApiErrorMessage } from '../services/api';
import { POST_JOB_CATEGORIES, WAGE_TYPES } from '../utils/constants';
import { LocationPickerMap } from '../components/LocationPickerMap';

export function JobFormPage() {
  const { id } = useParams();
  const isEditing = Boolean(id);
  const navigate = useNavigate();

  const todayStr = new Date().toISOString().split('T')[0];

  const [form, setForm] = useState({
    title: '',
    category: 'Cook',
    description: '',
    workersRequired: 1,
    address: '',
    lat: 28.6315,
    lng: 77.2167,
    wageAmount: '',
    wageType: 'Daily',
    timing: '9:00 AM - 6:00 PM',
    startDate: todayStr,
    duration: '30 days',
    requirements: '',
  });

  const [loading, setLoading] = useState(isEditing);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isEditing) return;
    api
      .get(`/jobs/${id}`)
      .then((res) => {
        const j = res.data.job;
        setForm({
          title: j.title || '',
          category: j.category || 'Cook',
          description: j.description || '',
          workersRequired: j.workersRequired || 1,
          address: j.address || '',
          lng: j.location?.coordinates?.[0] ?? 77.2167,
          lat: j.location?.coordinates?.[1] ?? 28.6315,
          wageAmount: j.wageAmount || '',
          wageType: j.wageType || 'Daily',
          timing: j.timing || '',
          startDate: j.startDate ? new Date(j.startDate).toISOString().split('T')[0] : todayStr,
          duration: j.duration || '',
          requirements: j.requirements || '',
        });
      })
      .catch((err) => setError(getApiErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [id, isEditing, todayStr]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (Number(form.wageAmount) <= 0) {
      setError('Salary amount must be greater than 0.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        title: form.title,
        category: form.category,
        description: form.description,
        workersRequired: Number(form.workersRequired),
        address: form.address,
        location: { type: 'Point', coordinates: [Number(form.lng), Number(form.lat)] },
        wageAmount: Number(form.wageAmount),
        wageType: form.wageType,
        timing: form.timing,
        startDate: form.startDate,
        duration: form.duration,
        requirements: form.requirements,
      };

      if (isEditing) {
        await api.put(`/jobs/${id}`, payload);
      } else {
        await api.post('/jobs', payload);
      }
      navigate('/recruiter/dashboard');
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <div className="h-72 animate-pulse rounded-2xl bg-slate-200" />;
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6 pb-20 md:pb-8">
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" /> Back
      </button>

      <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
        <h1 className="text-2xl font-extrabold text-slate-900 mb-6">
          {isEditing ? 'Edit Job Posting' : 'Post a New Local Job'}
        </h1>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Job Title *
              </label>
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. Cook for Family Kitchen"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Work Category *
              </label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm bg-white"
              >
                {POST_JOB_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">
              Job Description *
            </label>
            <textarea
              required
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Explain the work duties clearly in simple words..."
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Salary Amount (Rs) *
              </label>
              <input
                type="number"
                min={1}
                required
                value={form.wageAmount}
                onChange={(e) => setForm({ ...form, wageAmount: e.target.value })}
                placeholder="600"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Payment Type *
              </label>
              <select
                value={form.wageType}
                onChange={(e) => setForm({ ...form, wageType: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm bg-white"
              >
                {WAGE_TYPES.map((w) => (
                  <option key={w} value={w}>
                    {w}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Workers Needed *
              </label>
              <input
                type="number"
                min={1}
                max={100}
                required
                value={form.workersRequired}
                onChange={(e) => setForm({ ...form, workersRequired: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Work Timing *
              </label>
              <input
                type="text"
                required
                value={form.timing}
                onChange={(e) => setForm({ ...form, timing: e.target.value })}
                placeholder="9:00 AM - 6:00 PM"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Start Date *
              </label>
              <input
                type="date"
                min={todayStr}
                required
                value={form.startDate}
                onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Duration *
              </label>
              <input
                type="text"
                required
                value={form.duration}
                onChange={(e) => setForm({ ...form, duration: e.target.value })}
                placeholder="30 days / Ongoing"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">
              Workplace Address *
            </label>
            <input
              type="text"
              required
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              placeholder="Shop no, Street, Locality, City"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          <LocationPickerMap
            lat={form.lat}
            lng={form.lng}
            onChange={({ lat, lng, areaLabel }) =>
              setForm((prev) => ({
                ...prev,
                lat,
                lng,
                address: !prev.address && areaLabel ? areaLabel : prev.address,
              }))
            }
          />

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">
              Additional Requirements (Optional)
            </label>
            <input
              type="text"
              value={form.requirements}
              onChange={(e) => setForm({ ...form, requirements: e.target.value })}
              placeholder="e.g. Meals provided, ID proof required"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          {error && <p className="rounded-xl bg-rose-50 p-3 text-sm font-medium text-rose-700">{error}</p>}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-2xl bg-amber-500 py-4 text-base font-extrabold text-slate-950 shadow-sm hover:bg-amber-400 disabled:opacity-60 cursor-pointer"
          >
            {submitting
              ? 'Saving Job...'
              : isEditing
              ? 'Save Job Changes'
              : 'Publish Job Now'}
          </button>
        </form>
      </div>
    </div>
  );
}
