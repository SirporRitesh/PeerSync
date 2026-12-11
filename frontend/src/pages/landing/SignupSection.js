// pages/landing/SignupSection.js — the deep-navy signup panel. Four fields, then the workspace
// step cross-fades in, in place. The right half shows PeerSync itself, zooming gently into place.
import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import PasswordInput from './PasswordInput';
import WorkspaceStep from './WorkspaceStep';
import Arrow from './Arrow';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const clamp01 = (x) => Math.min(1, Math.max(0, x));

const Field = ({ id, label, children }) => (
  <div>
    <label htmlFor={id} className="mb-1.5 block text-xs font-semibold text-[#C9D4E8]">{label}</label>
    {children}
  </div>
);

export default function SignupSection() {
  const { signupUser, finishOnboarding } = useAuth();
  const navigate = useNavigate();
  const sectionRef = useRef(null);
  const shotRef = useRef(null);
  const [form, setForm] = useState({ fullName: '', username: '', email: '', password: '' });
  const [step, setStep] = useState('account'); // 'account' → 'workspace'
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  // The screenshot settles from 108% to 100% as the panel arrives
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      if (!sectionRef.current || !shotRef.current) return;
      const top = sectionRef.current.getBoundingClientRect().top;
      shotRef.current.style.transform = `scale(${(1.08 - 0.08 * clamp01(1 - top / window.innerHeight)).toFixed(4)})`;
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    const { fullName, username, email, password } = form;
    if (!fullName.trim() || !username.trim() || !email.trim() || !password) return setError('Please fill in all four fields.');
    if (/\s/.test(username.trim())) return setError('Usernames can’t contain spaces.');
    if (!EMAIL.test(email.trim())) return setError('Please enter a valid email address.');
    setError(null);
    setSubmitting(true);
    const result = await signupUser(form);
    setSubmitting(false);
    if (result.success) setStep('workspace');
    else setError(result.error);
  };

  const done = () => {
    finishOnboarding();
    navigate('/workspace', { replace: true });
  };

  return (
    <section
      ref={sectionRef}
      id="signup"
      aria-label="Create your account"
      className="relative z-[2] grid min-h-screen bg-panel text-white lg:grid-cols-[58%_42%]"
    >
      <div className="relative flex items-center px-[clamp(20px,6vw,96px)] py-24">
        <div aria-hidden="true" className="absolute bottom-0 left-[clamp(20px,6vw,96px)] top-0 w-px bg-white/10" />
        <div className="relative w-full max-w-[560px] pl-[clamp(0px,3vw,40px)]">
          <div className="transition-opacity duration-300 ease-halden" style={{ opacity: step === 'account' ? 1 : 0, display: step === 'account' ? 'block' : 'none' }}>
            <h2 className="m-0 font-semibold tracking-tight" style={{ fontSize: 'clamp(30px, 3.2vw, 48px)', letterSpacing: '-0.03em', lineHeight: 1.08 }}>
              Create your account
            </h2>
            <p className="mb-8 mt-3 max-w-[38ch] text-[15px] text-[#8A9BB8]">Four fields, then pick a workspace. You'll be chatting in under a minute.</p>
            <form onSubmit={handleSubmit} noValidate className="grid gap-4 sm:grid-cols-2">
              <Field id="su-name" label="Full name">
                <input id="su-name" name="fullName" autoComplete="name" className="ps-input ps-input-dark" placeholder="Ada Lovelace" value={form.fullName} onChange={set('fullName')} />
              </Field>
              <Field id="su-username" label="Username">
                <input id="su-username" name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} className="ps-input ps-input-dark" placeholder="ada" value={form.username} onChange={set('username')} />
              </Field>
              <Field id="su-email" label="Email">
                <input id="su-email" name="email" type="email" autoComplete="email" className="ps-input ps-input-dark" placeholder="ada@team.com" value={form.email} onChange={set('email')} />
              </Field>
              <Field id="su-password" label="Password">
                <PasswordInput dark id="su-password" name="password" autoComplete="new-password" value={form.password} onChange={set('password')} />
              </Field>
              {error && <p role="alert" className="m-0 text-sm text-[#F87171] sm:col-span-2">{error}</p>}
              <div className="sm:col-span-2">
                <button type="submit" disabled={submitting} className="ps-btn ps-btn-light ps-btn-lg">
                  {submitting ? 'Creating account…' : 'Create account'}
                  <span className="ps-dot"><Arrow size={16} /></span>
                </button>
              </div>
            </form>
          </div>
          {step === 'workspace' && (
            <div className="ps-fade-up" style={{ '--d': '0s', animationDuration: '.3s' }}>
              <WorkspaceStep firstName={form.fullName.trim().split(/\s+/)[0]} onDone={done} />
            </div>
          )}
        </div>
      </div>
      <div className="relative hidden overflow-hidden lg:block">
        <img
          ref={shotRef}
          src="/landing/app-dark.png"
          alt="PeerSync in dark mode: channels in the sidebar and a busy #general conversation"
          className="absolute inset-0 h-full w-full object-cover object-left-top"
          style={{ transformOrigin: '50% 60%' }}
          onError={(e) => { e.currentTarget.style.display = 'none'; }}
        />
        <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-r from-panel via-transparent to-transparent" />
      </div>
    </section>
  );
}
