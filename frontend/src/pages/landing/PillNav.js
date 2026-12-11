// pages/landing/PillNav.js — the floating white pill navbar. Its "Get started" pill pops in
// (dot → circle → pill) once the statement is 40% revealed.
import React from 'react';
import PeerSyncLogo from '../../components/brand/PeerSyncLogo';
import Arrow from './Arrow';

export default function PillNav({ showCta, onLogin, onSignup }) {
  return (
    <header
      className="ps-fade-up fixed left-[clamp(12px,4vw,64px)] right-[clamp(12px,4vw,64px)] top-3 z-50 flex h-[58px] items-center rounded-full bg-white/90 pl-5 pr-2 backdrop-blur md:top-5"
      style={{ '--d': '.15s', boxShadow: '0 1px 0 rgba(11,29,58,.04), 0 10px 30px -18px rgba(11,29,58,.25)' }}
    >
      <a href="#top" aria-label="PeerSync home" className="text-ink no-underline">
        <PeerSyncLogo size={24} withWordmark wordmarkColor="#0B1D3A" />
      </a>

      <nav aria-label="Sections" className="absolute left-1/2 hidden -translate-x-1/2 gap-8 text-sm font-medium md:flex">
        <a href="#features" className="text-ink no-underline opacity-90 transition-opacity hover:opacity-55">Features</a>
        <a href="#how-it-works" className="text-ink no-underline opacity-90 transition-opacity hover:opacity-55">How it works</a>
      </nav>

      <div className="ml-auto flex items-center">
        <button type="button" onClick={onLogin} className="cursor-pointer border-0 bg-transparent px-3 text-sm font-medium text-ink hover:opacity-60">
          Log in
        </button>
        <button type="button" onClick={onSignup} className={`cursor-pointer border-0 bg-transparent px-3 text-sm font-medium text-ink hover:opacity-60 ${showCta ? 'hidden sm:inline' : ''}`}>
          Sign up
        </button>
        {/* Hidden: a 42px circle scaled to 0. Shown: it pops in, then stretches into the pill. */}
        <div
          className="h-[42px] overflow-hidden rounded-full"
          style={{
            width: showCta ? 146 : 42,
            marginLeft: showCta ? 8 : -42,
            transform: `scale(${showCta ? 1 : 0})`,
            transformOrigin: '100% 50%',
            transition: 'transform .35s cubic-bezier(.22,.7,.2,1), width .65s cubic-bezier(.22,.7,.2,1) .22s, margin .35s cubic-bezier(.22,.7,.2,1)',
          }}
          aria-hidden={!showCta}
        >
          <button type="button" onClick={onSignup} tabIndex={showCta ? 0 : -1} className="ps-btn w-[146px]">
            <span style={{ opacity: showCta ? 1 : 0, transition: 'opacity .4s .45s' }}>Get started</span>
            <span className="ps-dot"><Arrow /></span>
          </button>
        </div>
      </div>
    </header>
  );
}
