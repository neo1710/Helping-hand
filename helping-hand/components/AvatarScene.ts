import * as THREE from 'three';
import type { AvatarConfig } from './Avatar';
import { bodyControls, faceControls, dial, type Dial } from '../lib/avatarConfig';
import {
  buildAvatar,
  buildHair,
  buildAccessory,
  buildTop,
  buildPants,
  buildBackGear,
  buildAuraEffect,
  buildExpression,
  updateAvatarHeadShape,
  getShadedSkinColor,
  applyBodyHeight,
  animateAvatarParts,
  disposeObject,
  PEDESTAL_TOP_Y,
  type AvatarParts,
} from './Avatar3DModel';
import { resolveEffectiveGarments } from './AvatarOutfits';
import { Playback } from './AvatarMotion';
import { getCachedGlowTexture } from './AvatarAnatomy';
import type { DebugOptions } from './AvatarValidation';

export type CameraFocusMode = 'full' | 'face' | 'legs' | 'side' | 'back' | 'chest' | 'hand' | 'quarter';
export type QualityTier = 'auto' | 'low' | 'medium' | 'high';
export type Settings = {
  config: AvatarConfig;
  pose: string;
  signal: number;
  playing: boolean;
  loop: boolean;
  turn: boolean;
  focus: CameraFocusMode;
  focusSignal: number;
  quality: QualityTier;
  theme: number;
  debug?: DebugOptions;
  finish: () => void;
};

function syncLook(p: AvatarParts, before: AvatarConfig, cfg: AvatarConfig) {
  if (before === cfg) return;
  const changed = (...keys: (keyof AvatarConfig)[]) => keys.some((key) => before[key] !== cfg[key]);
  const sculpted = (fields: object) =>
    Object.keys(fields).some((k) => dial(before.sculpt, k as Dial) !== dial(cfg.sculpt, k as Dial));
  const body = changed('bodyStyle') || sculpted(bodyControls);
  const cloth = resolveEffectiveGarments(cfg);
  p.skinMat.color.set(cfg.skin);
  p.noseMat.color.copy(getShadedSkinColor(cfg.skin, 0.14));
  p.toneMat.color.set(cfg.tone);
  p.outfitMat.color.set(cfg.outfitColor || '#1e293b');
  p.pantsMat.color.set(cfg.pantsColor || '#0f172a');
  p.ringMat.color.set(cfg.tone);
  p.ringMat.emissive.set(cfg.tone);
  p.eyeMat.uniforms.iris.value.set(cfg.eyesColor || '#1a1a2e');
  const colors = {
    skin: p.skinMat.color,
    tone: p.toneMat.color,
    outfit: p.outfitMat.color,
    pants: p.pantsMat.color,
  };
  if (changed('skin', 'tone', 'outfitColor', 'pantsColor'))
    p.root.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.userData.syncColor)
        obj.material.color.copy(colors[obj.userData.syncColor as keyof typeof colors]);
    });
  function replace<T extends keyof AvatarParts>(rig: Pick<AvatarParts, T>) {
    for (const key of Object.keys(rig) as T[]) {
      const next = rig[key],
        last = p[key];
      if (next instanceof THREE.Group && last instanceof THREE.Group) next.quaternion.copy(last.quaternion);
      p[key] = next;
    }
  }
  if (
    body ||
    changed('clothingStyle', 'fullOutfit', 'extraAccessory', 'handAccessory', 'bagAccessory', 'tone')
  ) {
    replace(
      buildTop(
        p.topGroup,
        cloth.top,
        p.outfitMat,
        p.toneMat,
        p.ringMat,
        p.skinMat,
        cfg.bodyStyle,
        cfg.extraAccessory,
        cfg.handAccessory,
        cfg.sculpt,
        cfg.bagAccessory,
      ),
    );
  }
  if (body || changed('pantsStyle', 'fullOutfit', 'shoeStyle', 'tone')) {
    replace(
      buildPants(
        p.hipGroup,
        p.pantsGroup,
        cloth.bottom,
        p.pantsMat,
        p.toneMat,
        p.ringMat,
        p.skinMat,
        cloth.shoe,
        cfg.bodyStyle,
        cfg.sculpt,
      ),
    );
  }
  if (body || changed('backGear')) applyBodyHeight(p, cfg.bodyStyle, cfg.sculpt, cfg.backGear);
  if (
    changed('headShape', 'chinStyle', 'noseStyle', 'faceDetail', 'blushEnabled', 'eyeStyle', 'eyeliner') ||
    sculpted(faceControls) ||
    (changed('hairColor') && ['beard', 'stubble'].includes(cfg.faceDetail || ''))
  ) {
    updateAvatarHeadShape(p, cfg);
  } else {
    if (changed('lipColor', 'hairColor', 'eyebrowStyle', 'skin')) buildExpression(p.expression, cfg);
    if (changed('hairStyle', 'hairColor', 'hairHighlight', 'tone', 'accessory', 'backGear'))
      buildHair(p.hair, cfg.hairStyle, cfg.hairColor, cfg.tone, cfg);
    if (changed('accessory', 'tone', 'outfitColor', 'hairStyle'))
      buildAccessory(p.accessory, cfg.accessory || 'none', cfg.tone, cfg.outfitColor, cfg);
  }
  if (changed('backGear', 'tone')) buildBackGear(p.backGear, cfg.backGear || 'none', cfg.tone);
  if (changed('auraEffect', 'tone')) buildAuraEffect(p.aura, cfg.auraEffect || 'ring', cfg.tone);
}

export function lights(scene: THREE.Scene) {
  const key = new THREE.DirectionalLight(0xfff1de, 2.05);
  key.position.set(3, 5, 4);
  const rim = new THREE.DirectionalLight(0xbbeaff, 2.3);
  rim.position.set(-3, 2, -3);
  const fill = new THREE.DirectionalLight(0xffe4dc, 0.95);
  fill.position.set(-3, -0.25, 4);
  scene.add(key, rim, fill, new THREE.HemisphereLight(0xf9fbff, 0xe4c3ba, 1.72));
  return { key, rim };
}

export function startScene(
  host: HTMLDivElement,
  initial: Settings,
  fail: () => void,
  stats: HTMLElement | null,
) {
  const renderer = new THREE.WebGLRenderer({
    alpha: true,
    antialias: true,
    powerPreference: 'high-performance',
  });
  const canvas = renderer.domElement;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  host.appendChild(canvas);
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(29, 1, 0.05, 80);
  const { key, rim } = lights(scene);
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const parts = buildAvatar(initial.config, { withPedestal: false, withAura: true });
  scene.add(parts.root);
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.55, 1.56),
    new THREE.MeshBasicMaterial({
      map: getCachedGlowTexture(),
      color: 0x05111a,
      transparent: true,
      opacity: 0.66,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(0, PEDESTAL_TOP_Y, 0.07);
  scene.add(shadow);
  const contacts = [-1, 1].map(() => {
    const patch = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.84), shadow.material.clone());
    patch.rotation.x = -Math.PI / 2;
    scene.add(patch);
    return patch;
  });
  const ankle = new THREE.Vector3();
  const platform = new THREE.Mesh(
    new THREE.CylinderGeometry(1.12, 1.17, 0.058, 96),
    new THREE.MeshStandardMaterial({ color: 0x2f495b, roughness: 0.7 }),
  );
  platform.position.y = PEDESTAL_TOP_Y - 0.031;
  const edge = new THREE.Mesh(
    new THREE.TorusGeometry(1.055, 0.006, 6, 96),
    new THREE.MeshBasicMaterial({ color: 0x86e8ec }),
  );
  edge.rotation.x = Math.PI / 2;
  edge.position.y = PEDESTAL_TOP_Y + 0.002;
  scene.add(platform, edge);
  const playback = new Playback();
  let options = initial,
    applied = initial.config;
  let width = 0,
    height = 0,
    cap = 2,
    dirty = true,
    visible = true,
    frame = 0,
    last = 0,
    time = 0;
  let yaw = 0,
    pitch = 0.063,
    zoom = 1,
    yawTarget = 0,
    pitchTarget = pitch,
    zoomTarget = 1;
  let focus = initial.focus,
    targetY = 0,
    view = 0,
    centerX = 0;
  let frames = 0,
    since = 0;
  let clearDebug: (() => void) | undefined;
  let updateDebug: (() => void) | undefined;
  let dead = false;
  function resize() {
    width = host.clientWidth;
    height = host.clientHeight;
    if (!width || !height) return;
    const quality = options.quality;
    const dpr =
      quality === 'high'
        ? 2
        : quality === 'medium'
          ? 1.35
          : quality === 'low'
            ? 0.85
            : Math.min(cap, navigator.hardwareConcurrency <= 4 ? 1 : width < 600 ? 1.5 : 1.8);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, dpr, Math.sqrt(2300000 / (width * height))));
    renderer.setSize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    wake();
  }
  function reset(mode: CameraFocusMode) {
    focus = mode;
    const angle =
      mode === 'back'
        ? PI
        : mode === 'side'
          ? PI / 2
          : mode === 'quarter'
            ? 0.69
            : mode === 'legs'
              ? 0.36
              : 0;
    yawTarget = angle + Math.round((yaw - angle) / (2 * PI)) * 2 * PI;
    pitchTarget = mode === 'face' ? 0 : mode === 'legs' ? 0.18 : 0.063;
    zoomTarget = 1;
    wake();
  }
  function rotate(dx: number, dy: number) {
    yawTarget += dx;
    pitchTarget = THREE.MathUtils.clamp(pitchTarget + dy, -0.55, 0.69);
    wake();
  }
  function magnify(factor: number) {
    zoomTarget = THREE.MathUtils.clamp(zoomTarget * factor, 0.32, 1.72);
    wake();
  }
  const pointers = new Map<number, THREE.Vector2>();
  const distance = () => {
    const [a, b] = Array.from(pointers.values());
    return a.distanceTo(b);
  };
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, new THREE.Vector2(e.clientX, e.clientY));
  };
  canvas.onpointermove = (e) => {
    const prev = pointers.get(e.pointerId);
    if (!prev) return;
    const dist = pointers.size === 2 ? distance() : 0;
    const dx = e.clientX - prev.x,
      dy = e.clientY - prev.y;
    prev.set(e.clientX, e.clientY);
    if (dist) magnify(dist / Math.max(1, distance()));
    else if (pointers.size === 1) rotate(dx * 0.011, dy * 0.006);
  };
  canvas.onlostpointercapture = (e) => pointers.delete(e.pointerId);
  canvas.onwheel = (e) => {
    e.preventDefault();
    magnify(Math.exp(e.deltaY * 0.0011));
  };

  function wake() {
    dirty = true;
    if (!dead && !frame && visible && !document.hidden) frame = requestAnimationFrame(render);
  }
  function render(now: number) {
    frame = 0;
    if (!visible || document.hidden || !width || !height || dead) return;
    const dt = last ? Math.min(0.06, (now - last) / 1000) : 1 / 60;
    last = now;
    const { config, playing, turn, debug } = options;
    if (applied !== config) {
      syncLook(parts, applied, config);
      applied = config;
    }
    const fixed = debug?.scrub !== undefined || debug?.pose;
    const active = playing && !fixed;
    const delta = active ? dt * (debug?.speed ?? 1) : 0;
    time += delta;
    const before = playback.pose;
    const progress = debug?.scrub ?? playback.step(delta, options.loop);
    if (before !== 'Idle' && playback.pose === 'Idle') options.finish();
    const pose = debug?.pose || playback.pose;
    if (active || dirty) {
      animateAvatarParts(parts, fixed ? 0 : time, delta, {
        pose,
        expression: debug?.pose === 'Neutral' ? 'neutral' : config.expression,
        progress,
        blinkAmount: fixed ? 0 : Math.max(0, 1 - Math.abs((time % 3.7) - 2.7) / 0.097),
        still: !active,
        hold: !!debug?.pose,
      });
    }
    shadow.material.opacity = 0.69 - parts.hipGroup.userData.air;
    for (const [i, patch] of contacts.entries()) {
      const foot = i ? parts.rightFoot : parts.leftFoot;
      foot.getWorldPosition(ankle);
      const lift = Math.max(0, ankle.y - PEDESTAL_TOP_Y - 0.165);
      patch.position.set(ankle.x, PEDESTAL_TOP_Y + 0.002, ankle.z + 0.078);
      patch.material.opacity = 0.91 * Math.exp(-lift * 13);
    }
    parts.headGroup.updateWorldMatrix(true, false);
    const head = parts.headGroup.getWorldPosition(new THREE.Vector3());
    const standing =
      PEDESTAL_TOP_Y -
      parts.leftShin.position.y -
      parts.leftFoot.position.y +
      0.165 +
      parts.bodyGroup.position.y +
      parts.headGroup.position.y;
    const crown =
      Math.max(
        config.accessory === 'halo' ? 1.93 : 1.25,
        parts.hair.userData.height || 1.25,
        parts.accessory.userData.height || 0,
      ) * parts.headGroup.scale.y;
    const action =
      pose === 'Achievement' || pose === 'Jump'
        ? 0.55
        : pose === 'Victory' || pose === 'Celebrate' || pose === 'Fist pump'
          ? 0.42
          : 0;
    const top = standing + crown + action;
    const hand =
      focus === 'hand'
        ? (parts.rightArm.userData.wrist as THREE.Group).getWorldPosition(new THREE.Vector3())
        : null;
    const face = focus === 'face',
      feet = focus === 'legs',
      chest = focus === 'chest';
    const span = hand
      ? 0.55
      : face
        ? parts.headGroup.scale.y * 1.84 + crown
        : feet
          ? 1.26
          : chest
            ? 2.38
            : (top - PEDESTAL_TOP_Y) * 1.135;
    const wide = config.backGear && config.backGear !== 'none';
    const horizontal = hand
      ? 0.61
      : face
        ? 1.44
        : feet
          ? 1.5
          : chest
            ? 2.18
            : wide
              ? 4.24
              : pose === 'Idle'
                ? 2.42
                : 3.32;
    const room = height < 255 ? 0 : height < 490 ? 46 : 72;
    const goal = Math.max((span * height) / (height - room), horizontal / camera.aspect);
    const y = hand
      ? hand.y + 0.117
      : face
        ? head.y + (crown - parts.headGroup.scale.y * 1.13) / 2 - 0.045
        : feet
          ? -1.51
          : chest
            ? standing - 0.45
            : (top + PEDESTAL_TOP_Y) * 0.5 - 0.077;
    if (turn && !pointers.size) yawTarget += dt * 0.53;
    const k = !view || reduced.matches ? 1 : 1 - Math.exp(-11 * dt);
    const mix = THREE.MathUtils.lerp;
    yaw = mix(yaw, yawTarget, k);
    pitch = mix(pitch, pitchTarget, k);
    zoom = mix(zoom, zoomTarget, k);
    view = mix(view, goal, k);
    centerX = mix(centerX, hand?.x ?? 0, k);
    const framedY = y - (room * 0.36 * view) / height;
    targetY = mix(targetY, framedY, k);
    const dist = (view * zoom) / (2 * Math.tan((PI * camera.fov) / 360));
    camera.position.set(
      centerX - dist * Math.sin(yaw) * Math.cos(pitch),
      targetY + dist * Math.sin(pitch),
      (hand?.z || 0) + dist * Math.cos(yaw) * Math.cos(pitch),
    );
    camera.lookAt(centerX, targetY, hand?.z || 0);
    updateDebug?.();
    renderer.render(scene, camera);
    frames++;
    if (!since) since = now;
    if (now - since > 1200) {
      const ms = (now - since) / frames;
      if (stats)
        stats.textContent =
          Math.round(1000 / ms) +
          ' FPS · ' +
          ms.toFixed(1) +
          ' ms · ' +
          renderer.info.render.calls +
          ' draws · ' +
          renderer.info.memory.geometries +
          ' geometries · ' +
          renderer.info.memory.textures +
          ' textures';
      if (active && options.quality === 'auto' && ms > 34 && cap > 0.86) {
        cap = Math.max(0.85, Math.min(cap, renderer.getPixelRatio()) - 0.2);
        resize();
      }
      since = now;
      frames = 0;
    }
    dirty = false;
    if (
      !frame &&
      (active ||
        turn ||
        Math.abs(yaw - yawTarget) +
          Math.abs(pitch - pitchTarget) +
          Math.abs(zoom - zoomTarget) +
          Math.abs(view - goal) +
          Math.abs(framedY - targetY) >
          0.0005)
    )
      frame = requestAnimationFrame(render);
    else if (!frame) last = since = frames = 0;
  }
  function update(next: Settings) {
    if (
      (Object.keys(next) as (keyof Settings)[]).every((key) => key === 'finish' || next[key] === options[key])
    ) {
      options.finish = next.finish;
      return;
    }
    if (next.focus !== options.focus || next.focusSignal !== options.focusSignal) reset(next.focus);
    if (next.signal !== options.signal || next.pose !== options.pose) playback.play(next.pose);
    const quality = next.quality !== options.quality;
    const rebuildDebug = next.debug !== options.debug || (next.debug && next.config !== options.config);
    options = next;
    if (quality) {
      cap = 2;
      resize();
    }
    key.color.setHex(next.theme === 2 ? 0xffdac4 : 0xfff1de);
    rim.color.setHex([0xbbeaff, 0xe0ccff, 0xffc59c][next.theme]);
    if (process.env.NODE_ENV === 'development' && rebuildDebug) {
      clearDebug?.();
      updateDebug = undefined;
      if (next.debug)
        void import('./AvatarValidation').then(({ inspect }) => {
          if (dead || next !== options || !next.debug) return;
          syncLook(parts, applied, next.config);
          applied = next.config;
          const helpers = inspect(parts, next.debug);
          clearDebug = helpers.dispose;
          updateDebug = helpers.update;
          wake();
        });
    }
    wake();
  }
  const PI = Math.PI;
  const observer = new ResizeObserver(resize);
  const visibility = () => {
    last = since = frames = 0;
    if (document.hidden || !visible) {
      cancelAnimationFrame(frame);
      frame = 0;
    } else wake();
  };
  const intersection = new IntersectionObserver((entries) => {
    visible = entries[entries.length - 1].isIntersecting;
    visibility();
  });
  let timeout: number | undefined;
  const lost = (e: Event) => {
    e.preventDefault();
    visible = false;
    visibility();
    timeout = window.setTimeout(fail, 4000);
  };
  const restored = () => {
    clearTimeout(timeout);
    visible = true;
    visibility();
  };
  canvas.addEventListener('webglcontextlost', lost);
  canvas.addEventListener('webglcontextrestored', restored);
  document.addEventListener('visibilitychange', visibility);
  observer.observe(host);
  intersection.observe(host);
  playback.play(initial.pose);
  reset(initial.focus);
  resize();
  return {
    update,
    rotate,
    reset,
    magnify,
    dispose() {
      dead = true;
      clearTimeout(timeout);
      cancelAnimationFrame(frame);
      clearDebug?.();
      observer.disconnect();
      intersection.disconnect();
      document.removeEventListener('visibilitychange', visibility);
      canvas.removeEventListener('webglcontextlost', lost);
      canvas.removeEventListener('webglcontextrestored', restored);
      disposeObject(scene);
      renderer.dispose();
      canvas.remove();
    },
  };
}
