import { Link, Navigate } from 'react-router-dom';
import { MapPin, Mic, ShieldCheck, Star, Phone, ArrowRight, Briefcase } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { t } from '../utils/i18n';

export function LandingPage() {
  const { user, language } = useAuth();

  if (user) {
    return (
      <Navigate
        to={user.role === 'recruiter' ? '/recruiter/dashboard' : '/worker/dashboard'}
        replace
      />
    );
  }

  return (
    <div className="space-y-16 pb-16">
      {/* Hero Section */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-amber-950 px-6 py-12 sm:px-12 sm:py-16 text-white shadow-xl">
        <div className="max-w-3xl space-y-6">
          <span className="inline-flex items-center gap-2 rounded-full bg-amber-500/20 border border-amber-400/30 px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-amber-300">
            <MapPin className="h-3.5 w-3.5" />
            Hyperlocal Work · No Resume · No Email
          </span>

          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight">
            {language === 'hi'
              ? 'अपने पास काम खोजें या भरोसेमंद कर्मचारी रखें।'
              : 'Find local work nearby, or hire trusted workers in minutes.'}
          </h1>

          <p className="text-base sm:text-lg text-slate-200 max-w-2xl leading-relaxed">
            {t(language, 'tagline')} Cooks, drivers, cleaners, security guards, and helpers connect directly with nearby shops, homes, and contractors using just their mobile number and voice.
          </p>

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <Link
              to="/login?role=worker"
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-amber-500 px-6 py-4 text-base font-extrabold text-slate-950 shadow-lg hover:bg-amber-400 transition"
            >
              <Briefcase className="h-5 w-5" />
              {t(language, 'findWork')}
              <ArrowRight className="h-5 w-5" />
            </Link>
            <Link
              to="/login?role=recruiter"
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-white/10 border border-white/25 px-6 py-4 text-base font-bold text-white hover:bg-white/20 transition"
            >
              {t(language, 'hireWorkers')}
            </Link>
          </div>
        </div>
      </section>

      {/* Value Pillars */}
      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
            <Phone className="h-6 w-6" />
          </div>
          <h3 className="text-lg font-bold text-slate-900">1-Minute Mobile OTP</h3>
          <p className="text-sm text-slate-600">
            Register with your 10-digit Indian phone number. No resume upload, no email ID required.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
            <MapPin className="h-6 w-6" />
          </div>
          <h3 className="text-lg font-bold text-slate-900">5–10 km Nearby Jobs</h3>
          <p className="text-sm text-slate-600">
            Automatically discover open work closest to your GPS location or chosen locality.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-sky-100 text-sky-700">
            <Mic className="h-6 w-6" />
          </div>
          <h3 className="text-lg font-bold text-slate-900">Ask Rozgar Voice AI</h3>
          <p className="text-sm text-slate-600">
            Tap the mic and ask about your applications, ratings, completed jobs, or nearby wages.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-purple-100 text-purple-700">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <h3 className="text-lg font-bold text-slate-900">Two-Way Trust Ratings</h3>
          <p className="text-sm text-slate-600">
            Both workers and recruiters rate each other after job completion to build verified trust.
          </p>
        </div>
      </section>

      {/* Ask Rozgar Spotlight */}
      <section className="rounded-3xl border border-amber-200 bg-amber-50 p-6 sm:p-10 flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="space-y-3 max-w-xl">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-800">
            <Star className="h-4 w-4 fill-amber-500 text-amber-500" />
            Voice-First Assistant
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            “What jobs are near me?” · “Which of my applications are shortlisted?”
          </h2>
          <p className="text-sm sm:text-base text-slate-700">
            Ask Rozgar uses grounded RAG retrieval over your real applications, ratings, and completed jobs — and reads the answer aloud clearly.
          </p>
        </div>
        <Link
          to="/login"
          className="shrink-0 rounded-2xl bg-slate-900 px-6 py-4 text-sm font-bold text-white hover:bg-slate-800"
        >
          Get Started with Mobile OTP
        </Link>
      </section>
    </div>
  );
}
