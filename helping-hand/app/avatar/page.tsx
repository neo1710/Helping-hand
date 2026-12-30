'use client';

import { useState, useEffect, useRef } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  FiArrowLeft,
  FiCheck,
  FiGrid,
  FiUser,
  FiSmile,
  FiWind,
  FiWatch,
  FiZap,
  FiPlay,
  FiShuffle,
  FiRotateCcw,
  FiRotateCw,
  FiBookmark,
  FiEye,
  FiX,
  FiChevronDown,
  FiChevronUp,
  FiMoreHorizontal,
  FiEdit2,
  FiPlus,
} from 'react-icons/fi';
import { LuFootprints, LuShirt } from 'react-icons/lu';
import Avatar from '@/components/Avatar';
import { Canvas3DSkeleton } from '@/components/Skeleton';
import { BODY_STYLE_LIST } from '@/components/AvatarAnatomy';
import type { CameraFocusMode } from '@/components/AvatarScene';
import type { DebugOptions } from '@/components/AvatarValidation';
import { Panels, type Category } from './Panels';
import { useStudio } from './useStudio';
import './studio.css';

const Canvas = dynamic(() => import('@/components/Avatar3DCanvas'), {
  ssr: false,
  loading: () => <Canvas3DSkeleton height="100%" label="Loading avatar…" />,
});
const tabs: [Category, typeof FiUser, CameraFocusMode][] = [
  ['Presets', FiGrid, 'full'],
  ['Body', FiUser, 'full'],
  ['Face', FiSmile, 'face'],
  ['Hair', FiWind, 'face'],
  ['Clothing', LuShirt, 'full'],
  ['Shoes', LuFootprints, 'legs'],
  ['Accessories', FiWatch, 'face'],
  ['Aura', FiZap, 'full'],
  ['Emotes', FiPlay, 'full'],
];

export default function AvatarStudio() {
  const s = useStudio();
  const [tab, setTab] = useState<Category>('Presets');
  const [camera, setCamera] = useState({ mode: 'full' as CameraFocusMode, id: 0 });
  const [sheet, setSheet] = useState(1);
  const [motion, setMotion] = useState<{ pose: string; id: number }>();
  const [debug, setDebug] = useState<DebugOptions>();
  const modal = useRef<HTMLDialogElement>(null);
  const name = useRef<HTMLInputElement>(null);
  const start = useRef(0);
  const focus = (mode: CameraFocusMode) => setCamera((old) => ({ mode, id: old.id + 1 }));
  function play(pose: string) {
    s.edit({ defaultPose: pose });
    setMotion((m) => ({ pose, id: (m?.id || 0) + 1 }));
  }
  function show(edit = false) {
    modal.current?.showModal();
    if (edit) name.current?.focus();
  }
  const avatar = s.avatar;
  const action = s.saving ? 'Saving…' : s.user ? 'Save avatar' : 'Sign in to save';
  useEffect(() => {
    if (process.env.NODE_ENV === 'development') {
      const flags = new URLSearchParams(location.search);
      if (flags.has('rig')) queueMicrotask(() => setDebug({}));
    }
  }, []);
  return (
    <main className="av-studio" data-sheet={sheet}>
      <header className="av-header">
        <Link aria-label="Back to goals" href="/goals">
          <FiArrowLeft />
        </Link>
        <h1>Avatar Studio</h1>
        <span className="av-version">V4</span>
        {s.dirty && (
          <span className="av-status" role="status" aria-label="Unsaved changes">
            Unsaved
          </span>
        )}
        <div className="av-spacer" />
        <button
          title="Undo"
          aria-label="Undo"
          disabled={!s.canUndo}
          onClick={() => s.dispatch({ type: 'undo' })}
        >
          <FiRotateCcw />
        </button>
        <button
          title="Redo"
          aria-label="Redo"
          disabled={!s.canRedo}
          onClick={() => s.dispatch({ type: 'redo' })}
        >
          <FiRotateCw />
        </button>
        <button className="av-random" title="Randomize" aria-label="Randomize" onClick={s.random}>
          <FiShuffle />
          <span>Randomize</span>
        </button>
        <button className="av-secondary" onClick={() => show()}>
          <FiEye /> Preview
        </button>
        <button className="av-secondary" onClick={s.saveLook}>
          <FiBookmark /> Save look
        </button>
        <button
          className="av-more"
          onClick={() => show()}
          title="Preview and more actions"
          aria-label="Preview and more actions"
        >
          <FiMoreHorizontal />
        </button>
        <button
          className="av-save"
          disabled={s.isLoading || s.saving}
          onClick={() => (s.user ? s.save() : show())}
        >
          <FiCheck />
          <span>{s.user ? action : 'Save avatar'}</span>
          <strong>Save</strong>
        </button>
      </header>
      <nav aria-label="Customization" className="av-rail">
        {tabs.map(([id, Icon, mode]) => (
          <button
            key={id}
            aria-pressed={tab === id}
            onClick={(e) => {
              setTab(id);
              focus(mode);
              setSheet((v) => v || 1);
              e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' });
              if (id !== 'Emotes') setMotion((old) => (old ? { pose: 'Idle', id: old.id } : old));
            }}
          >
            <Icon />
            {id}
          </button>
        ))}
      </nav>
      <section className="av-stage" aria-label="Live preview">
        <Canvas
          config={avatar}
          focusMode={camera.mode}
          focusSignal={camera.id}
          externalMotion={motion?.pose ?? avatar.defaultPose}
          motionSignal={motion?.id}
          debug={debug}
          onFinish={() => setMotion((v) => ({ pose: 'Idle', id: v?.id || 0 }))}
        />
        <button className="av-name" onClick={() => show(true)} title="Edit companion name">
          {avatar.name || 'Name companion'}
          <FiEdit2 />
        </button>
        {process.env.NODE_ENV === 'development' && debug && (
          <details className="av-validation">
            <summary>Rig inspector</summary>
            <select
              aria-label="Body preset"
              value={avatar.bodyStyle}
              onChange={(e) => s.edit({ bodyStyle: e.target.value })}
            >
              {BODY_STYLE_LIST.map((b) => (
                <option value={b.id} key={b.id}>
                  {b.label}
                </option>
              ))}
            </select>
            <select aria-label="Test pose" onChange={(e) => setDebug({ ...debug, pose: e.target.value })}>
              {['', 'Neutral', 'A-pose', 'Left palm', 'Right palm', 'Palms'].map((x) => (
                <option value={x} key={x}>
                  {x || 'Current motion'}
                </option>
              ))}
            </select>
            {(['axes', 'skeleton', 'plane', 'hands', 'wire', 'pivots'] as const).map((k) => (
              <label key={k}>
                <input type="checkbox" onChange={(e) => setDebug({ ...debug, [k]: e.target.checked })} />{' '}
                {k}
              </label>
            ))}
            <label>
              Speed
              <input
                type="range"
                min=".1"
                max="2"
                step=".1"
                defaultValue={1}
                onChange={(e) => setDebug({ ...debug, speed: +e.target.value })}
              />
            </label>
            <label>
              Scrub
              <input
                type="range"
                min="0"
                max="1"
                step=".01"
                onChange={(e) => setDebug({ ...debug, scrub: +e.target.value })}
              />
            </label>
            <button onClick={() => setDebug({ ...debug, scrub: undefined })}>Resume</button>
            <button onClick={() => focus('hand')}>Hand</button>
          </details>
        )}
      </section>
      <div
        className="av-grip"
        onPointerDown={(e) => {
          start.current = e.clientY;
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerUp={(e) => {
          const dy = start.current - e.clientY;
          if (Math.abs(dy) > 24) setSheet((v) => Math.min(2, Math.max(0, v + Math.sign(dy))));
        }}
      >
        <button
          aria-label={sheet === 2 ? 'Restore panel' : 'Expand panel'}
          onClick={() => setSheet(sheet === 2 ? 1 : 2)}
        >
          <FiChevronUp />
        </button>
        <i />
        <button
          aria-label={sheet ? 'Collapse panel' : 'Open panel'}
          onClick={() => setSheet(sheet ? 0 : 1)}
        >
          <FiChevronDown />
        </button>
      </div>
      <aside className="av-panel" aria-label={tab + ' options'}>
        <Panels key={tab} category={tab} studio={s} focus={focus} play={play} />
      </aside>
      <dialog className="av-modal" aria-label="Avatar details" ref={modal}>
        <div className="av-row">
          <h2>Companion preview</h2>
          <button onClick={() => modal.current?.close()} aria-label="Close">
            <FiX />
          </button>
        </div>
        <label>
          Companion name
          <input
            ref={name}
            value={avatar.name}
            maxLength={40}
            onChange={(e) => s.edit({ name: e.target.value }, 'name')}
          />
        </label>
        <h3>Roadmap pin</h3>
        <div className="av-map">
          <i />
          <Avatar config={avatar} size={64} glow />
          <i />
        </div>
        <h3>Leaderboard</h3>
        <div className="av-rank">
          <span>1</span>
          <Avatar config={avatar} size={40} />
          <strong>{avatar.name}</strong>
        </div>
        <div className="av-row">
          <button
            className="av-pill"
            onClick={() => {
              s.saveLook();
              modal.current?.close();
            }}
          >
            <FiBookmark /> Save look
          </button>
          <button
            className="av-pill"
            onClick={() => {
              s.random();
              modal.current?.close();
            }}
          >
            <FiShuffle /> Randomize
          </button>
        </div>
        {!s.user && (
          <p>Save a look on this device or sign in to sync your avatar with your goals and profile.</p>
        )}
        <button
          className="av-save"
          disabled={s.isLoading || s.saving}
          onClick={() => {
            modal.current?.close();
            void s.save();
          }}
        >
          {action}
        </button>
        {s.user && (
          <button
            disabled={s.saving}
            onClick={() => {
              modal.current?.close();
              void s.save(true);
            }}
          >
            <FiPlus /> Save &amp; create goal
          </button>
        )}
      </dialog>
      {s.message && (
        <div role="status" className="av-toast">
          {s.message}
        </div>
      )}
    </main>
  );
}
