// pages/landing/HeroLogin.js — sign in right from the hero, no extra page
import React, { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import PasswordInput from './PasswordInput';
import Arrow from './Arrow';

export default function HeroLogin({ onSignup, emailRef }) {
  const { loginUser, error, clearError } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    clearError();
    setSubmitting(true);
    await loginUser(email.trim().toLowerCase(), password);
    setSubmitting(false); // on success the app navigates away
  };

  return (
    <form
      onSubmit={handleSubmit}
      aria-labelledby="login-title"
      className="ps-fade-up w-full max-w-[400px] rounded-3xl border border-solid border-white/70 bg-white/85 p-7 backdrop-blur-xl"
      style={{ '--d': '.9s', boxShadow: '0 1px 2px rgba(11,29,58,.05), 0 30px 60px -30px rgba(11,29,58,.35)' }}
    >
      <h2 id="login-title" className="m-0 text-xl font-semibold tracking-tight text-ink">Welcome back</h2>
      <p className="mb-5 mt-1 text-sm text-ink-muted">Log in to your workspace.</p>

      <label htmlFor="login-email" className="mb-1.5 block text-xs font-semibold text-ink-2">Email</label>
      <input
        id="login-email"
        ref={emailRef}
        className="ps-input"
        type="email"
        name="email"
        autoComplete="email"
        placeholder="you@team.com"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        required
      />

      <label htmlFor="login-password" className="mb-1.5 mt-4 block text-xs font-semibold text-ink-2">Password</label>
      <PasswordInput id="login-password" name="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />

      {error && (
        <p role="alert" className="mb-0 mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      <button type="submit" disabled={submitting} className="ps-btn mt-5 w-full justify-center">
        {submitting ? 'Logging in…' : 'Log in'}
        <span className="ps-dot"><Arrow /></span>
      </button>

      <p className="mb-0 mt-4 text-center text-sm text-ink-muted">
        New to PeerSync?{' '}
        <button type="button" onClick={onSignup} className="cursor-pointer border-0 bg-transparent p-0 font-semibold text-brand-strong hover:underline">
          Create an account
        </button>
      </p>
    </form>
  );
}
