import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Phone, KeyRound, Briefcase, Building2, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { api, getApiErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { t } from '../utils/i18n';

export function AuthPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, loginWithSession, language } = useAuth();

  const [step, setStep] = useState('phone'); // 'phone' | 'otp' | 'role'
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [demoOtpBanner, setDemoOtpBanner] = useState('');
  const [registrationToken, setRegistrationToken] = useState('');
  const [role, setRole] = useState(
    searchParams.get('role') === 'recruiter' ? 'recruiter' : 'worker'
  );
  const [name, setName] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (user) {
      navigate(user.role === 'recruiter' ? '/recruiter/dashboard' : '/worker/dashboard', {
        replace: true,
      });
    }
  }, [user, navigate]);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleSendOtp = async (e) => {
    e?.preventDefault();
    setError('');
    const digits = phone.replace(/\D/g, '');
    if (!/^[6-9]\d{9}$/.test(digits)) {
      setError('Please enter a valid 10-digit Indian mobile number starting with 6–9.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.post('/auth/send-otp', { phone: digits });
      setPhone(digits);
      setCooldown(res.data.resendCooldownSeconds || 30);
      if (res.data.demoOtp) {
        setDemoOtpBanner(res.data.demoOtp);
      }
      setStep('otp');
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError('');
    if (!/^\d{6}$/.test(otp.trim())) {
      setError('Please enter the 6-digit OTP.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.post('/auth/verify-otp', { phone, otp: otp.trim() });
      if (res.data.isNewUser) {
        setRegistrationToken(res.data.registrationToken);
        setStep('role');
      } else {
        loginWithSession(res.data);
        navigate(
          res.data.user.role === 'recruiter' ? '/recruiter/dashboard' : '/worker/dashboard'
        );
      }
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleCompleteRegistration = async (e) => {
    e.preventDefault();
    setError('');
    if (name.trim().length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }

    setLoading(true);
    try {
      const res = await api.post('/auth/verify-otp', {
        registrationToken,
        role,
        name: name.trim(),
      });
      loginWithSession(res.data);
      navigate(
        res.data.user.role === 'recruiter' ? '/recruiter/dashboard' : '/worker/dashboard'
      );
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md py-8">
      <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-lg space-y-6">
        {/* Progress Indicator */}
        <div className="flex items-center justify-between text-xs font-bold text-slate-400">
          <span className={step === 'phone' ? 'text-amber-600' : 'text-emerald-600'}>
            1. Mobile
          </span>
          <span className="h-px flex-1 mx-2 bg-slate-200" />
          <span
            className={
              step === 'otp'
                ? 'text-amber-600'
                : step === 'role'
                ? 'text-emerald-600'
                : ''
            }
          >
            2. Verify OTP
          </span>
          <span className="h-px flex-1 mx-2 bg-slate-200" />
          <span className={step === 'role' ? 'text-amber-600' : ''}>3. Role & Name</span>
        </div>

        {step === 'phone' && (
          <form onSubmit={handleSendOtp} className="space-y-5">
            <div className="space-y-1">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 mb-3">
                <Phone className="h-6 w-6" />
              </div>
              <h1 className="text-2xl font-extrabold text-slate-900">
                {t(language, 'loginTitle')}
              </h1>
              <p className="text-sm text-slate-600">
                We will send a 6-digit verification OTP to your phone.
              </p>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                {t(language, 'enterPhone')}
              </label>
              <div className="flex items-center rounded-2xl border border-slate-300 bg-slate-50 focus-within:border-amber-500 focus-within:bg-white overflow-hidden">
                <span className="px-4 py-3.5 text-base font-bold text-slate-600 border-r border-slate-200">
                  +91
                </span>
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                  placeholder="9876543210"
                  className="w-full bg-transparent px-4 py-3.5 text-lg font-semibold tracking-wider focus:outline-none"
                  required
                />
              </div>
            </div>

            {error && <p className="rounded-xl bg-rose-50 p-3 text-sm font-medium text-rose-700">{error}</p>}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-2xl bg-amber-500 py-4 text-base font-extrabold text-slate-950 shadow-sm hover:bg-amber-400 disabled:opacity-60 cursor-pointer"
            >
              {loading ? 'Sending OTP...' : t(language, 'sendOtp')}
            </button>
          </form>
        )}

        {step === 'otp' && (
          <form onSubmit={handleVerifyOtp} className="space-y-5">
            <button
              type="button"
              onClick={() => {
                setStep('phone');
                setOtp('');
                setError('');
              }}
              className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 hover:text-slate-800"
            >
              <ArrowLeft className="h-4 w-4" /> Change Number
            </button>

            <div className="space-y-1">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700 mb-3">
                <KeyRound className="h-6 w-6" />
              </div>
              <h1 className="text-2xl font-extrabold text-slate-900">
                {t(language, 'verifyOtp')}
              </h1>
              <p className="text-sm text-slate-600">
                Enter the 6-digit OTP sent to <span className="font-bold">+91 {phone}</span>
              </p>
            </div>

            {demoOtpBanner && (
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 flex items-center justify-between">
                <span>
                  Demo Mode OTP: <strong className="tracking-widest text-base">{demoOtpBanner}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => setOtp(demoOtpBanner)}
                  className="rounded-lg bg-amber-200 px-2.5 py-1 text-xs font-bold text-amber-950 hover:bg-amber-300 cursor-pointer"
                >
                  Auto-fill
                </button>
              </div>
            )}

            <div>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                placeholder="6-digit OTP"
                className="w-full rounded-2xl border border-slate-300 px-4 py-4 text-center text-2xl font-extrabold tracking-[0.4em] focus:border-amber-500 focus:outline-none"
                required
              />
            </div>

            {error && <p className="rounded-xl bg-rose-50 p-3 text-sm font-medium text-rose-700">{error}</p>}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-2xl bg-amber-500 py-4 text-base font-extrabold text-slate-950 shadow-sm hover:bg-amber-400 disabled:opacity-60 cursor-pointer"
            >
              {loading ? 'Verifying...' : t(language, 'verifyOtp')}
            </button>

            <div className="text-center">
              <button
                type="button"
                disabled={cooldown > 0 || loading}
                onClick={handleSendOtp}
                className="text-sm font-semibold text-amber-700 hover:underline disabled:text-slate-400"
              >
                {cooldown > 0 ? `Resend OTP in ${cooldown}s` : 'Resend OTP'}
              </button>
            </div>
          </form>
        )}

        {step === 'role' && (
          <form onSubmit={handleCompleteRegistration} className="space-y-5">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full">
                <CheckCircle2 className="h-4 w-4" /> Mobile Verified (+91 {phone})
              </div>
              <h1 className="text-2xl font-extrabold text-slate-900 pt-2">
                {t(language, 'chooseRole')}
              </h1>
              <p className="text-sm text-slate-600">
                One phone number can have one role. Choose how you want to use Rozgar.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3">
              <button
                type="button"
                onClick={() => setRole('worker')}
                className={`flex items-center gap-4 rounded-2xl border-2 p-4 text-left transition cursor-pointer ${
                  role === 'worker'
                    ? 'border-amber-500 bg-amber-50'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-slate-950">
                  <Briefcase className="h-6 w-6" />
                </div>
                <div>
                  <div className="font-bold text-slate-900">Worker</div>
                  <div className="text-xs text-slate-600">{t(language, 'workerRole')}</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setRole('recruiter')}
                className={`flex items-center gap-4 rounded-2xl border-2 p-4 text-left transition cursor-pointer ${
                  role === 'recruiter'
                    ? 'border-amber-500 bg-amber-50'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white">
                  <Building2 className="h-6 w-6" />
                </div>
                <div>
                  <div className="font-bold text-slate-900">Recruiter</div>
                  <div className="text-xs text-slate-600">{t(language, 'recruiterRole')}</div>
                </div>
              </button>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                Your Full Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Ramesh Kumar or Sharma Dhaba"
                className="w-full rounded-2xl border border-slate-300 px-4 py-3.5 text-base focus:border-amber-500 focus:outline-none"
                required
              />
            </div>

            {error && <p className="rounded-xl bg-rose-50 p-3 text-sm font-medium text-rose-700">{error}</p>}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-2xl bg-amber-500 py-4 text-base font-extrabold text-slate-950 shadow-sm hover:bg-amber-400 disabled:opacity-60 cursor-pointer"
            >
              {loading ? 'Creating Account...' : 'Create Account & Continue'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
