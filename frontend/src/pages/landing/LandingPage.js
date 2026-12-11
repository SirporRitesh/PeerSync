// pages/landing/LandingPage.js — PeerSync's front door: hero with an inline login, the features,
// a pinned statement, then the navy signup section. Lazy-loaded, so its code and
// animation library stay out of the chat app's bundle.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import './landing.css';
import BowlGlow from './BowlGlow';
import PillNav from './PillNav';
import HeroLogin from './HeroLogin';
import FeatureGrid from './FeatureGrid';
import Statement from './Statement';
import SignupSection from './SignupSection';
import BlurText from '../../components/reactbits/BlurText';
import ShinyText from '../../components/reactbits/ShinyText';

export default function LandingPage({ scrollTo = 'login' }) {
  const emailRef = useRef(null);
  const [showCta, setShowCta] = useState(false);

  const onStatementProgress = useCallback((p) => setShowCta(p > 0.4), []);

  const goToLogin = useCallback(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    emailRef.current?.focus({ preventScroll: true });
  }, []);

  const goToSignup = useCallback(() => {
    const section = document.getElementById('signup');
    section?.scrollIntoView({ behavior: 'smooth' });
    section?.querySelector('input')?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    document.title = 'PeerSync — team chat, in real time';
    if (scrollTo === 'signup') document.getElementById('signup')?.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [scrollTo]);

  return (
    <div id="top" className="relative min-h-screen overflow-x-clip bg-white font-sans text-ink antialiased">
      <BowlGlow />
      <PillNav showCta={showCta} onLogin={goToLogin} onSignup={goToSignup} />

      <main className="relative z-[1]">
        <section
          data-testid="landing-hero"
          aria-labelledby="hero-title"
          className="mx-auto grid w-full max-w-[1200px] items-center gap-10 px-[clamp(16px,4vw,64px)] pb-12 pt-[clamp(110px,18vh,170px)] lg:grid-cols-[1.15fr_.85fr]"
        >
          <div>
            <span className="ps-fade-up inline-flex items-center rounded-full border border-solid border-white/80 bg-white/70 px-3.5 py-1.5 text-[13px] font-semibold backdrop-blur" style={{ '--d': '.3s' }}>
              <ShinyText text="✦ Live · Threads · DMs" color="#4A67E0" shineColor="#38BDF8" speed={3} />
            </span>
            <h1 id="hero-title" className="m-0 mt-5 font-semibold" style={{ fontSize: 'clamp(38px, 5.2vw, 72px)', lineHeight: 1.02, letterSpacing: '-0.04em' }}>
              <BlurText text="Your team, in sync." animateBy="words" delay={90} className="m-0 text-ink" />
              <BlurText text="In real time." animateBy="words" delay={90} className="m-0 text-brand" />
            </h1>
            <p className="ps-fade-up mb-0 mt-6 max-w-[34ch] text-ink-2" style={{ '--d': '.75s', fontSize: 'clamp(16px, 1.3vw, 19px)', lineHeight: 1.5 }}>
              PeerSync is team chat that keeps up with you: channels, threads, reactions and DMs that land the instant they're sent.
            </p>
          </div>
          <div className="flex justify-center lg:justify-end">
            <HeroLogin onSignup={goToSignup} emailRef={emailRef} />
          </div>
        </section>

        <FeatureGrid />
        <Statement onProgress={onStatementProgress} />
        <SignupSection />
      </main>
    </div>
  );
}
