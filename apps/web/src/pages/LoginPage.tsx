import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email, password);
      navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async () => {
    setError('');
    setSubmitting(true);
    try {
      await login('demo@saltsafe.app', 'Demo@1234');
      navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo login failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md space-y-6 rounded-2xl border-2 border-slate-200 bg-white p-6 shadow-sm">
      <div>
        <h1 className="text-3xl font-extrabold text-slate-900">Sign in to SaltSafe</h1>
        <p className="mt-1 text-base text-slate-600">
          Check your family&apos;s medicines for duplicate salts and interactions.
        </p>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border-2 border-red-400 bg-red-50 p-3 text-base font-semibold text-red-900">
          {error}
        </div>
      )}

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div>
          <label htmlFor="email" className="block text-base font-bold text-slate-800">
            Email address
          </label>
          <input
            id="email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1 w-full rounded-xl border-2 border-slate-300 px-4 py-3 text-lg focus:border-brand-700 focus:outline-none"
            placeholder="you@example.com"
          />
        </div>

        <div>
          <label htmlFor="password" className="block text-base font-bold text-slate-800">
            Password
          </label>
          <input
            id="password"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1 w-full rounded-xl border-2 border-slate-300 px-4 py-3 text-lg focus:border-brand-700 focus:outline-none"
            placeholder="••••••••"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-xl bg-brand-700 px-5 py-3.5 text-lg font-bold text-white hover:bg-brand-800 disabled:opacity-50"
        >
          {submitting ? 'Signing in...' : 'Sign in'}
        </button>
      </form>

      <div className="border-t-2 border-slate-100 pt-4 space-y-3">
        <button
          type="button"
          disabled={submitting}
          onClick={() => void handleDemoLogin()}
          className="w-full rounded-xl border-2 border-amber-500 bg-amber-50 px-5 py-3 text-lg font-bold text-amber-950 hover:bg-amber-100"
        >
          Try Demo Account (Amma&apos;s Profile)
        </button>

        <p className="text-center text-base text-slate-700">
          New to SaltSafe?{' '}
          <Link to="/register" className="font-bold text-brand-700 underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
