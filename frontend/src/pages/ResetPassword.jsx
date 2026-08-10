import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Eye, EyeOff, CheckCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import useAuthStore from '../store/authStore';

const rules = [
  { label: 'At least 8 characters',        test: (p) => p.length >= 8 },
  { label: 'One uppercase letter',          test: (p) => /[A-Z]/.test(p) },
  { label: 'One lowercase letter',          test: (p) => /[a-z]/.test(p) },
  { label: 'One number',                    test: (p) => /\d/.test(p) },
];

export default function ResetPassword() {
  const { token }         = useParams();
  const navigate          = useNavigate();
  const { resetPassword } = useAuthStore();

  const [form, setForm]           = useState({ password: '', confirmPassword: '' });
  const [errors, setErrors]       = useState({});
  const [showPass, setShowPass]   = useState(false);
  const [showConf, setShowConf]   = useState(false);
  const [loading, setLoading]     = useState(false);
  const [done, setDone]           = useState(false);

  const validate = () => {
    const e = {};
    if (form.password.length < 8)                          e.password = 'At least 8 characters required.';
    else if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(form.password))
      e.password = 'Must include uppercase, lowercase, and a number.';
    if (form.confirmPassword !== form.password)            e.confirmPassword = 'Passwords do not match.';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    try {
      await resetPassword(token, form.password, form.confirmPassword);
      setDone(true);
      toast.success('Password updated!', {
        style: { background: '#0A0F0D', color: '#F5F0E8', border: '1px solid #C8991E' },
      });
      setTimeout(() => navigate('/account', { replace: true }), 2000);
    } catch (err) {
      const msg = err.response?.data?.message || 'The link is invalid or has expired.';
      toast.error(msg);
      if (err.response?.status === 400) setErrors({ token: msg });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-cream flex">
      {/* Left — decorative */}
      <div className="hidden lg:block lg:w-1/2 relative overflow-hidden">
        <img
          src="https://images.pexels.com/photos/1961795/pexels-photo-1961795.jpeg?auto=compress&cs=tinysrgb&w=1200"
          alt=""
          className="w-full h-full object-cover"
        />
        <div
          className="absolute inset-0"
          style={{ background: 'linear-gradient(135deg, rgba(10,15,13,0.75) 0%, rgba(26,107,74,0.35) 100%)' }}
        />
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-12">
          <p className="font-display text-4xl font-light text-cream mb-4">Create New Password</p>
          <p className="text-cream/60 font-sans text-sm leading-relaxed max-w-xs">
            Choose a strong password to keep your account secure.
          </p>
        </div>
      </div>

      {/* Right — form */}
      <div className="flex-1 flex items-center justify-center px-6 py-12 pt-24">
        <div className="w-full max-w-sm">
          <Link to="/" className="font-display text-2xl font-medium tracking-[0.15em] uppercase text-obsidian block mb-10">
            J Raph Streach
          </Link>

          {done ? (
            <div className="text-center">
              <div
                className="w-14 h-14 rounded-full flex items-center justify-center mx-auto mb-6"
                style={{ background: 'rgba(200,153,30,0.12)' }}
              >
                <CheckCircle size={28} style={{ color: '#C8991E' }} />
              </div>
              <h1 className="font-serif text-2xl font-medium text-obsidian mb-2">Password Updated</h1>
              <p className="text-stone-400 text-sm font-sans">Redirecting you to your account…</p>
            </div>
          ) : (
            <>
              <h1 className="font-serif text-2xl font-medium text-obsidian mb-1">Set a new password</h1>
              <p className="text-stone-400 text-sm font-sans mb-8">
                Enter and confirm your new password below.
              </p>

              {errors.token && (
                <div className="border border-red-200 bg-red-50 px-4 py-3 mb-6 text-sm text-red-600 font-sans">
                  {errors.token}{' '}
                  <Link to="/forgot-password" className="underline">
                    Request a new link
                  </Link>
                </div>
              )}

              <form onSubmit={handleSubmit} noValidate className="space-y-5">
                {/* Password */}
                <div>
                  <label htmlFor="password" className="label-luxury">New Password</label>
                  <div className="relative">
                    <input
                      id="password"
                      name="password"
                      type={showPass ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={form.password}
                      onChange={(e) => { setForm({ ...form, password: e.target.value }); setErrors((er) => ({ ...er, password: '' })); }}
                      className={`input-luxury pr-11 ${errors.password ? 'border-red-400' : ''}`}
                      placeholder="••••••••"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass(!showPass)}
                      className="absolute right-0 top-0 w-11 h-full flex items-center justify-center text-stone-400 hover:text-obsidian transition-colors"
                      aria-label={showPass ? 'Hide password' : 'Show password'}
                    >
                      {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                  {errors.password && <p className="text-xs text-red-500 mt-1 font-sans">{errors.password}</p>}

                  {/* Strength checklist */}
                  {form.password && (
                    <ul className="mt-3 space-y-1">
                      {rules.map((r) => (
                        <li key={r.label} className={`flex items-center gap-2 text-xs font-sans transition-colors ${r.test(form.password) ? 'text-emerald-600' : 'text-stone-400'}`}>
                          <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${r.test(form.password) ? 'bg-emerald-500' : 'bg-stone-300'}`} />
                          {r.label}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Confirm Password */}
                <div>
                  <label htmlFor="confirmPassword" className="label-luxury">Confirm Password</label>
                  <div className="relative">
                    <input
                      id="confirmPassword"
                      name="confirmPassword"
                      type={showConf ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={form.confirmPassword}
                      onChange={(e) => { setForm({ ...form, confirmPassword: e.target.value }); setErrors((er) => ({ ...er, confirmPassword: '' })); }}
                      className={`input-luxury pr-11 ${errors.confirmPassword ? 'border-red-400' : ''}`}
                      placeholder="••••••••"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConf(!showConf)}
                      className="absolute right-0 top-0 w-11 h-full flex items-center justify-center text-stone-400 hover:text-obsidian transition-colors"
                      aria-label={showConf ? 'Hide password' : 'Show password'}
                    >
                      {showConf ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                  {errors.confirmPassword && <p className="text-xs text-red-500 mt-1 font-sans">{errors.confirmPassword}</p>}
                </div>

                <button type="submit" disabled={loading} className="btn-dark w-full mt-2">
                  {loading ? (
                    <span className="flex items-center justify-center gap-2">
                      <span className="animate-spin rounded-full h-4 w-4 border-t-2 border-cream" />
                      Updating…
                    </span>
                  ) : (
                    'Update Password'
                  )}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
