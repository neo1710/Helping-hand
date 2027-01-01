'use client';

import { useEffect, useRef, useState } from 'react';
import { FiRefreshCw, FiSend, FiX } from 'react-icons/fi';
import * as THREE from 'three';
import Avatar, { type AvatarConfig } from './Avatar';
import { buildAvatar, animateAvatarParts, disposeObject } from './Avatar3DModel';
import { PEDESTAL_TOP_Y, getCachedGlowTexture } from './AvatarAnatomy';
import { lights } from './AvatarScene';
import { duration } from '@/lib/avatarConfig';
import { interactions, type Interaction } from '@/lib/avatarInteractions';
import './avatar-duo.css';

type Props = {
  me: AvatarConfig;
  friend: AvatarConfig;
  name: string;
  replay?: { interaction: Interaction; incoming: boolean };
  onSend: (interaction: Interaction) => void;
  onClose: () => void;
  sending: boolean;
};

function createStage(canvas: HTMLCanvasElement, avatars: AvatarConfig[], incoming: boolean) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-3, 3, 3, -3, 0.1, 60);
  lights(scene);
  camera.position.set(0, 1.8, 12);
  camera.lookAt(0, 0.24, 0);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));

  const actors = avatars.map((config, i) => {
    const actor = buildAvatar(config, { withPedestal: false, withAura: false });
    actor.root.position.x = i ? 1.36 : -1.36;
    scene.add(actor.root);
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 1.85),
      new THREE.MeshBasicMaterial({
        map: getCachedGlowTexture(), color: 0x041125, transparent: true, opacity: 0.8, depthWrite: false,
      }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(actor.root.position.x, PEDESTAL_TOP_Y, 0);
    scene.add(shadow);
    return actor;
  });

  const observer = new ResizeObserver(() => {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    const aspect = width / height;
    const half = Math.max(2.95, 3.1 / aspect);
    camera.top = half;
    camera.bottom = -half;
    camera.left = -half * aspect;
    camera.right = half * aspect;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    renderer.render(scene, camera);
  });
  observer.observe(canvas);
  let frame = 0;
  function play(id: Interaction, still: boolean) {
    cancelAnimationFrame(frame);
    const action = interactions[id];
    let elapsed = 0;
    let last = 0;
    const end = Math.max(duration(action.sender), action.delay + duration(action.receiver));
    function tick(now: number) {
      const dt = last ? Math.min(0.08, (now - last) / 1000) : 0;
      last = now;
      elapsed += dt;
      actors.forEach((actor, i) => {
        const sender = incoming ? i === 1 : i === 0;
        const pose = sender ? action.sender : action.receiver;
        const progress = still ? 0.48 : (elapsed - (sender ? 0 : action.delay)) / duration(pose);
        const direction = i ? -1 : 1;
        actor.root.rotation.y = direction * (id === 'dance' ? 0.22 : 0.64);
        animateAvatarParts(actor, still ? 1 : elapsed, dt, {
          pose: progress < 0 || progress >= 1 ? 'Idle' : pose,
          progress: Math.min(1, Math.max(0, progress)),
          lookX: direction,
          expression: avatars[i].expression,
          still: still || !dt,
        });
      });
      renderer.render(scene, camera);
      if (!still && elapsed < end + 0.25) frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
  }
  return {
    play,
    dispose() {
      cancelAnimationFrame(frame);
      observer.disconnect();
      disposeObject(scene);
      renderer.dispose();
    },
  };
}

export default function AvatarDuo({ me, friend, name, replay, onSend, onClose, sending }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<ReturnType<typeof createStage> | null>(null);
  // Keep the same models while the chat refreshes in the background.
  const [avatars] = useState(() => [me, friend]);
  const [selected, setSelected] = useState<Interaction>(replay?.interaction ?? 'wave');
  const [fallback, setFallback] = useState(false);
  const incoming = !!replay?.incoming;

  useEffect(() => {
    const modal = dialog.current!;
    modal.showModal();
    const surface = canvas.current!;
    const fail = () => setFallback(true);
    surface.addEventListener('webglcontextlost', fail);
    try {
      stage.current = createStage(surface, avatars, incoming);
      stage.current.play(replay?.interaction ?? 'wave', matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch {
      queueMicrotask(fail);
    }
    return () => {
      surface.removeEventListener('webglcontextlost', fail);
      stage.current?.dispose();
      stage.current = null;
      modal.close();
    };
  }, [avatars, incoming, replay]);

  function play(id: Interaction) {
    setSelected(id);
    stage.current?.play(id, false);
  }

  return (
    <dialog className="duo" ref={dialog} onCancel={onClose} aria-labelledby="duo-title">
      <header>
        <h2 id="duo-title">{replay ? interactions[selected].content : 'Avatar interactions'}</h2>
        <button type="button" aria-label="Close avatar interactions" onClick={onClose}><FiX /></button>
      </header>
      <div className="duo-stage">
        <canvas ref={canvas} hidden={fallback} aria-label={interactions[selected].content + ' with ' + name} />
        {fallback && (
          <div className="duo-fallback">
            <Avatar config={me} size={84} />
            <span>{interactions[selected].content.split(' ')[0]}</span>
            <Avatar config={friend} size={84} />
            <small>3D preview unavailable on this device</small>
          </div>
        )}
        <div className="duo-names"><span>You</span><span>{name}</span></div>
      </div>
      {!replay && (
        <div className="duo-actions">
          {(Object.keys(interactions) as Interaction[]).map(id => (
            <button type="button" key={id} aria-pressed={id === selected} onClick={() => play(id)}>
              {interactions[id].content.split(' ')[0]} {interactions[id].label}
            </button>
          ))}
        </div>
      )}
      <footer>
        {!fallback && <button type="button" onClick={() => play(selected)}><FiRefreshCw /> Replay</button>}
        {!replay && (
          <button type="button" className="duo-send" disabled={sending} onClick={() => onSend(selected)}>
            <FiSend /> Send {interactions[selected].label.toLowerCase()}
          </button>
        )}
      </footer>
    </dialog>
  );
}
