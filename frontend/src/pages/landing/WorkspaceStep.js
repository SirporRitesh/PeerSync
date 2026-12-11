// pages/landing/WorkspaceStep.js — right after signing up: create a workspace or join one by invite code
import React, { useState } from 'react';
import useWorkspaceSetup from '../../hooks/useWorkspaceSetup';
import Arrow from './Arrow';

const Card = ({ title, body, children, onSubmit }) => (
  <form onSubmit={onSubmit} className="flex flex-col rounded-2xl border border-solid border-white/10 bg-white/[.04] p-5">
    <h3 className="m-0 text-base font-semibold text-white">{title}</h3>
    <p className="mb-4 mt-1 text-sm text-[#8A9BB8]">{body}</p>
    {children}
  </form>
);

export default function WorkspaceStep({ firstName, onDone }) {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const { busy, error, create, join } = useWorkspaceSetup(onDone);

  return (
    <div>
      <p className="m-0 text-sm font-semibold text-dot">Account created ✓</p>
      <h2 className="m-0 mt-2 font-semibold tracking-tight text-white" style={{ fontSize: 'clamp(28px, 3vw, 40px)', letterSpacing: '-0.03em' }}>
        Welcome{firstName ? `, ${firstName}` : ''}. Where to?
      </h2>
      <p className="mb-6 mt-2 text-[15px] text-[#8A9BB8]">Start a workspace for your team, or join one you've been invited to.</p>

      <div className="grid gap-3 sm:grid-cols-2">
        <Card
          title="Create a workspace"
          body="You'll be its admin, with #general ready to go."
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim() && !busy) create(name);
          }}
        >
          <label htmlFor="ws-name" className="sr-only">Workspace name</label>
          <input id="ws-name" name="workspaceName" className="ps-input ps-input-dark" placeholder="e.g. Acme Design" value={name} onChange={(e) => setName(e.target.value)} />
          <button type="submit" disabled={!name.trim() || !!busy} className="ps-btn ps-btn-light mt-3 justify-center">
            {busy === 'create' ? 'Creating…' : 'Create workspace'}
            <span className="ps-dot"><Arrow /></span>
          </button>
        </Card>
        <Card
          title="Join with invite code"
          body="Ask a teammate for the code from their workspace menu."
          onSubmit={(e) => {
            e.preventDefault();
            if (code.trim() && !busy) join(code);
          }}
        >
          <label htmlFor="ws-code" className="sr-only">Invite code</label>
          <input id="ws-code" name="inviteCode" className="ps-input ps-input-dark font-mono uppercase tracking-widest" placeholder="ABC123" value={code} onChange={(e) => setCode(e.target.value)} />
          <button type="submit" disabled={!code.trim() || !!busy} className="ps-btn ps-btn-light mt-3 justify-center">
            {busy === 'join' ? 'Joining…' : 'Join workspace'}
            <span className="ps-dot"><Arrow /></span>
          </button>
        </Card>
      </div>
      {error && <p role="alert" className="mb-0 mt-4 text-sm text-[#F87171]">{error}</p>}
    </div>
  );
}
