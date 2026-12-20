import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'user' | 'caregiver'>('user');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await register(email, password, displayName, role);
      navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md space-y-6 rounded-2xl border-2 border-slate-200 bg-white p-6 shadow-sm">
      <div>
        <h1 className="text-3xl font-extrabold text-slate-900">Create Account</h1>
        <p className="mt-1 text-base text-slate-600">
          Set up your family medicine safety companion.
        </p>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border-2 border-red-400 bg-red-50 p-3 text-base font-semibold text-red-900">
          {error}
        </div>
      )}

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div>
          <label htmlFor="displayName" className="block text-base font-bold text-slate-800">
            Your Name
          </label>
          <input
            id="displayName"
            type="text"
            required
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="mt-1 w-full rounded-xl border-2 border-slate-300 px-4 py-3 text-lg"
            placeholder="e.g. Karthik"
          />
        </div>

        <div>
          <label htmlFor="regEmail" className="block text-base font-bold text-slate-800">
            Email address
          </label>
          <input
            id="regEmail"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1 w-full rounded-xl border-2 border-slate-300 px-4 py-3 text-lg"
          />
        </div>

        <div>
          <label htmlFor="regPassword" className="block text-base font-bold text-slate-800">
            Password (min 8 characters)
          </label>
          <input
            id="regPassword"
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1 w-full rounded-xl border-2 border-slate-300 px-4 py-3 text-lg"
          />
        </div>

        <div>
          <label htmlFor="role" className="block text-base font-bold text-slate-800">
            Account Role
          </label>
          <select
            id="role"
            value={role}
            onChange={(e) => setRole(e.target.value as 'user' | 'caregiver')}
            className="mt-1 w-full rounded-xl border-2 border-slate-300 bg-white px-4 py-3 text-lg"
          >
            <option value="user">Family Primary User (create & manage profiles)</option>
            <option value="caregiver">Caregiver (view granted family profiles)</option>
          </select>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-xl bg-brand-700 px-5 py-3.5 text-lg font-bold text-white hover:bg-brand-800 disabled:opacity-50"
        >
          {submitting ? 'Creating account...' : 'Create Account'}
        </button>
      </form>

      <p className="text-center text-base text-slate-700">
        Already have an account?{' '}
        <Link to="/login" className="font-bold text-brand-700 underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}
