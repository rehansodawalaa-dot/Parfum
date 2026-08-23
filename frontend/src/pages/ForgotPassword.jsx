import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, ArrowLeft } from 'lucide-react';
import toast from 'react-hot-toast';
import useAuthStore from '../store/authStore';

export default function ForgotPassword() {
  const { forgotPassword } = useAuthStore();
  const [email, setEmail]     = useState('');
  const [error, setError]     = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent]       = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!/\S+@\S+\.\S+/.test(email)) {
      setError('Enter a valid email address');
      return;
    }
    setError('');
    setLoading(true);
    try {
      await forgotPassword(email.trim());
      setSent(true);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Something went wrong. Please try again.');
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
          <p className="font-display text-4xl font-light text-cream mb-4">Forgot Password?</p>
          <p className="text-cream/60 font-sans text-sm leading-relaxed max-w-xs">
            No worries — enter your email and we'll send you a secure reset link.
          </p>
        </div>
      </div>

      {/* Right — form */}
      <div className="flex-1 flex items-center justify-center px-6 py-12 pt-24">
        <div className="w-full max-w-sm">
          <Link to="/" className="font-display text-2xl font-medium tracking-[0.15em] uppercase text-obsidian block mb-10">
            J Raph Streach
          </Link>

          {sent ? (
            /* ── Success state ── */
            <div className="text-center">
              <div
                className="w-14 h-14 rounded-full flex items-center justify-center mx-auto mb-6"
                style={{ background: 'rgba(200,153,30,0.12)' }}
              >
                <Mail size={24} style={{ color: '#C8991E' }} />
              </div>
              <h1 className="font-serif text-2xl font-medium text-obsidian mb-2">Check your inbox</h1>
              <p className="text-stone-400 text-sm font-sans mb-6 leading-relaxed">
                If <strong className="text-obsidian">{email}</strong> is registered, we've sent a reset
                link. It expires in <strong className="text-obsidian">1 hour</strong>.
              </p>
              <p className="text-xs text-stone-400 font-sans mb-8">
                Didn't receive it? Check your spam folder or{' '}
                <button
                  onClick={() => setSent(false)}
                  className="underline hover:text-obsidian transition-colors"
                  style={{ color: '#C8991E' }}
                >
                  try again
                </button>
                .
              </p>
              <Link to="/login" className="btn-dark w-full text-sm">
                Back to Sign In
              </Link>
            </div>
          ) : (
            /* ── Form state ── */
            <>
              <h1 className="font-serif text-2xl font-medium text-obsidian mb-1">Reset your password</h1>
              <p className="text-stone-400 text-sm font-sans mb-8">
                Enter the email linked to your account and we'll send you a reset link.
              </p>

              <form onSubmit={handleSubmit} noValidate className="space-y-5">
                <div>
                  <label htmlFor="email" className="label-luxury">Email Address</label>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => { setEmail(e.target.value); setError(''); }}
                    className={`input-luxury ${error ? 'border-red-400' : ''}`}
                    placeholder="you@example.com"
                  />
                  {error && <p className="text-xs text-red-500 mt-1 font-sans">{error}</p>}
                </div>

                <button type="submit" disabled={loading} className="btn-dark w-full mt-2">
                  {loading ? (
                    <span className="flex items-center justify-center gap-2">
                      <span className="animate-spin rounded-full h-4 w-4 border-t-2 border-cream" />
                      Sending…
                    </span>
                  ) : (
                    'Send Reset Link'
                  )}
                </button>
              </form>

              <Link
                to="/login"
                className="flex items-center justify-center gap-2 mt-8 text-sm text-stone-400 hover:text-obsidian transition-colors font-sans"
              >
                <ArrowLeft size={14} />
                Back to Sign In
              </Link>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
