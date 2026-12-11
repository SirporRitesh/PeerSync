// pages/landing/FeatureGrid.js — eight PeerSync features, each a SpotlightCard tile
import React from 'react';
import BoltRoundedIcon from '@mui/icons-material/BoltRounded';
import ForumOutlinedIcon from '@mui/icons-material/ForumOutlined';
import AddReactionOutlinedIcon from '@mui/icons-material/AddReactionOutlined';
import AlternateEmailRoundedIcon from '@mui/icons-material/AlternateEmailRounded';
import ChatBubbleOutlineRoundedIcon from '@mui/icons-material/ChatBubbleOutlineRounded';
import CircleOutlinedIcon from '@mui/icons-material/RadioButtonCheckedRounded';
import MoreHorizRoundedIcon from '@mui/icons-material/MoreHorizRounded';
import PushPinOutlinedIcon from '@mui/icons-material/PushPinOutlined';
import SpotlightCard from '../../components/reactbits/SpotlightCard';

const FEATURES = [
  { Icon: BoltRoundedIcon, title: 'Real-time messaging', body: 'Over WebSockets, no refresh.' },
  { Icon: ForumOutlinedIcon, title: 'Threads', body: 'Side-talk that stays tidy.' },
  { Icon: AddReactionOutlinedIcon, title: 'Reactions', body: 'Say it with one tap.' },
  { Icon: AlternateEmailRoundedIcon, title: '@Mentions', body: 'Autocomplete and alerts.' },
  { Icon: ChatBubbleOutlineRoundedIcon, title: 'Direct messages', body: 'Private one-to-ones.' },
  { Icon: CircleOutlinedIcon, title: 'Presence', body: 'See who is online now.' },
  { Icon: MoreHorizRoundedIcon, title: 'Typing indicators', body: 'Know a reply is coming.' },
  { Icon: PushPinOutlinedIcon, title: 'Pinned & starred', body: 'Keep what matters close.' },
];

export default function FeatureGrid() {
  return (
    <section id="features" aria-label="Features" className="relative z-[1] mx-auto w-full max-w-[1200px] px-[clamp(16px,4vw,64px)] pb-16">
      <ul className="m-0 grid list-none grid-cols-2 gap-3 p-0 lg:grid-cols-4">
        {FEATURES.map(({ Icon, title, body }, i) => (
          <li key={title} className="ps-fade-up" style={{ '--d': `${1.1 + i * 0.06}s` }}>
            <SpotlightCard theme="light" spotlightColor="rgba(91, 124, 240, 0.55)" className="h-full !rounded-2xl !p-5" spotlightSize={200}>
              <span className="mb-3 grid h-9 w-9 place-items-center rounded-xl bg-sky-soft text-brand-strong">
                <Icon fontSize="small" />
              </span>
              <h3 className="m-0 text-[15px] font-semibold tracking-tight text-ink">{title}</h3>
              <p className="m-0 mt-1 text-[13px] text-ink-muted">{body}</p>
            </SpotlightCard>
          </li>
        ))}
      </ul>
    </section>
  );
}
