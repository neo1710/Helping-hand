'use client';
import { useFeedback } from '@/components/Feedback';
import { useState, useEffect, useRef, useReducer } from 'react';
import { useRouter } from 'next/navigation';
import { useUser } from '@auth0/nextjs-auth0/client';
import { useRealtime } from '@/components/RealtimeProvider';
import { controls, dial, migrateAvatar, type Dial } from '@/lib/avatarConfig';
import type { AvatarConfig } from '@/components/Avatar';
import { INITIAL_AVATAR, PRESETS, HAIR_STYLES, SKIN_TONES, OUTFIT_COLORS } from './catalog';

const looksKey = 'hh_custom_avatar_looks_v3';
const draftKey = 'hh_avatar_login_draft';
export const normalize = (cfg: Partial<AvatarConfig>) =>
  migrateAvatar({
    ...INITIAL_AVATAR,
    ...cfg,
    // Earlier saved looks used a shoe ID for the natural lip color.
    lipColor: cfg.lipColor === 'sneakers' ? 'auto' : cfg.lipColor ?? INITIAL_AVATAR.lipColor,
  });
const base = normalize({});
type State = {
  past: AvatarConfig[];
  now: AvatarConfig;
  future: AvatarConfig[];
  saved: AvatarConfig;
  field?: string;
};
type Action =
  | { type: 'undo' | 'redo' }
  | { type: 'load' | 'save'; value: AvatarConfig; submitted?: AvatarConfig }
  | { type: 'edit'; patch: Partial<AvatarConfig>; field?: string };
const selections = Object.keys(INITIAL_AVATAR) as (keyof AvatarConfig)[];
const adjustments = Object.keys(controls) as Dial[];
const equal = (a: AvatarConfig, b: AvatarConfig) =>
  selections.every((key) => a[key] === b[key]) &&
  adjustments.every((key) => dial(a.sculpt, key) === dial(b.sculpt, key));

function changes(s: State, a: Action): State {
  switch (a.type) {
    case 'undo':
      return s.past.length
        ? {
            ...s,
            past: s.past.slice(0, -1),
            now: s.past[s.past.length - 1],
            future: [s.now, ...s.future],
            field: undefined,
          }
        : s;
    case 'redo':
      return s.future.length
        ? { ...s, past: [...s.past, s.now], now: s.future[0], future: s.future.slice(1), field: undefined }
        : s;
    case 'load':
      return { ...s, saved: a.value, now: s.now === base && !s.past.length ? a.value : s.now };
    case 'save':
      return { ...s, saved: a.value, now: a.submitted === s.now ? a.value : s.now, field: undefined };
    case 'edit': {
      const now = { ...s.now, ...a.patch };
      if (equal(now, s.now)) return s;
      return {
        ...s,
        now,
        past: a.field && s.field === a.field ? s.past : [...s.past.slice(-39), s.now],
        future: [],
        field: a.field,
      };
    }
  }
  return s;
}
function pick<T>(arr: T[]) {
  return arr[Math.floor(Math.random() * arr.length)];
}
export function useStudio() {
  const router = useRouter();
  const { user, isLoading } = useUser();
  const { setCurrentUserAvatar } = useRealtime();
  const [s, dispatch] = useReducer(changes, { past: [], now: base, future: [], saved: base });
  const [looks, setLooks] = useState<AvatarConfig[]>([]);
  const [saving, setSaving] = useState(false);
  const { showToast: notify, confirmAction } = useFeedback();
  const allowNavigation = useRef(false);
  const dirty = !equal(s.now, s.saved);
  const edit = (patch: Partial<AvatarConfig>, field?: string) => dispatch({ type: 'edit', patch, field });
  useEffect(() => {
    queueMicrotask(() => {
      try {
        const items = JSON.parse(localStorage.getItem(looksKey) || '[]');
        if (Array.isArray(items))
          setLooks(items.filter((item) => item && typeof item.name === 'string').map(normalize));
      } catch {
        notify('Saved looks could not be read.', 'error');
      }
    });
  }, [notify]);
  const userId = user?.sub;
  useEffect(() => {
    if (!userId) return;
    const abort = new AbortController();
    fetch('/api/user/avatar', { signal: abort.signal })
      .then(async (res) => {
        if (!res.ok) throw Error();
        const data = await res.json();
        if (abort.signal.aborted) return;
        dispatch({ type: 'load', value: normalize(data.customAvatar) });
        try {
          const raw = sessionStorage.getItem(draftKey);
          if (raw) {
            sessionStorage.removeItem(draftKey);
            edit(normalize(JSON.parse(raw)));
            notify('Draft restored. Save when ready.');
          }
        } catch {}
      })
      .catch(() => {
        if (!abort.signal.aborted) notify('Could not load your avatar. Check your connection.', 'error');
      });
    return () => abort.abort();
  }, [userId, notify]);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if ((e.target as HTMLElement)?.matches('input,select,textarea')) return;
      const k = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && ['y', 'z'].includes(k)) {
        e.preventDefault();
        dispatch({ type: e.shiftKey || k === 'y' ? 'redo' : 'undo' });
      }
    }
    function leave(e: BeforeUnloadEvent) {
      if (dirty && !allowNavigation.current) {
        e.preventDefault();
        e.returnValue = '';
      }
    }
    async function link(e: MouseEvent) {
      if (!dirty || allowNavigation.current || e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
      const a = (e.target as Element)?.closest<HTMLAnchorElement>('a[href]');
      if (!a || a.target === '_blank' || a.getAttribute('href') === '/avatar') return;
      e.preventDefault();
      e.stopPropagation();
      if (await confirmAction('Discard changes', 'Your unsaved avatar edits will be lost.')) {
        allowNavigation.current = true;
        a.click();
        // Let the link keep its own navigation behavior, including Auth0 redirects.
        window.setTimeout(() => { allowNavigation.current = false; }, 0);
      }
    }
    document.addEventListener('click', link, true);
    window.addEventListener('beforeunload', leave);
    window.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('click', link, true);
      window.removeEventListener('beforeunload', leave);
      window.removeEventListener('keydown', key);
    };
  }, [dirty, confirmAction]);
  function store(next: AvatarConfig[]) {
    try {
      localStorage.setItem(looksKey, JSON.stringify(next));
      setLooks(next);
      notify(next.length < looks.length ? 'Look removed' : 'Look saved on this device');
    } catch {
      notify('Device storage is unavailable.', 'error');
    }
  }
  async function save(goal = false) {
    if (saving || isLoading) return;
    const payload = normalize({ ...s.now, name: s.now.name.trim() || 'Hero Companion' });
    if (!user) {
      try {
        sessionStorage.setItem(draftKey, JSON.stringify(payload));
      } catch {
        notify('Save a local look before signing in.', 'error');
        return;
      }
      allowNavigation.current = true;
      // Auth0's login endpoint requires a full document navigation.
      window.location.assign(new URL('/auth/login?returnTo=%2Favatar', window.location.origin));
      return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/user/avatar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw Error();
      const data = await res.json();
      // Check the reply before applying any defaults that could hide missing fields.
      if (!data.customAvatar || !equal(payload, data.customAvatar)) throw Error();
      setCurrentUserAvatar(payload);
      dispatch({ type: 'save', value: payload, submitted: s.now });
      notify('Avatar saved');
      if (goal) router.push('/goals/new');
    } catch {
      notify('Save failed. Your edits are still here.', 'error');
    } finally {
      setSaving(false);
    }
  }
  function random() {
    const preset = pick(PRESETS);
    edit(
      normalize({
        ...preset,
        name: s.now.name,
        hairStyle: pick(HAIR_STYLES).id,
        skin: pick(SKIN_TONES).color,
        outfitColor: pick(OUTFIT_COLORS).color,
      }),
    );
  }
  return {
    avatar: s.now,
    dirty,
    edit,
    dispatch,
    saved: s.saved,
    canUndo: !!s.past.length,
    canRedo: !!s.future.length,
    looks,
    saveLook: () => store([normalize(s.now), ...looks.slice(0, 5)]),
    remove: (i: number) => store(looks.filter((_, j) => j !== i)),
    save,
    random,
    saving,
    isLoading,
    user,
  };
}
export type Studio = ReturnType<typeof useStudio>;
