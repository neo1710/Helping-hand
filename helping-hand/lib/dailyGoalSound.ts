// Pleasant harmonic bell chime synthesized via Web Audio API (no external audio assets required).

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx();
  }
  return sharedAudioCtx;
}

/**
 * Call inside a user gesture (e.g., clicking Start) so browsers allow
 * playing the completion chime later when the timer finishes.
 */
export function unlockAudioContext(): void {
  try {
    const ctx = getAudioContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  } catch {
    // Ignore audio errors on restricted devices
  }
}

/**
 * Plays a warm, uplifting two-phrase chime (C5 -> E5 -> G5 -> C6)
 * when a daily goal timer completes.
 */
export function playCompletionAlarm(): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const now = ctx.currentTime + 0.03;

    // Two gentle ascending chime phrases
    const notes: { freq: number; offset: number; duration: number; gain: number }[] = [
      // Phrase 1
      { freq: 523.25, offset: 0.0, duration: 0.9, gain: 0.14 },  // C5
      { freq: 659.25, offset: 0.18, duration: 0.95, gain: 0.14 }, // E5
      { freq: 783.99, offset: 0.36, duration: 1.0, gain: 0.15 },  // G5
      { freq: 1046.5, offset: 0.56, duration: 1.5, gain: 0.16 },  // C6
      // Phrase 2 (gentle echo shimmer)
      { freq: 523.25, offset: 1.35, duration: 0.9, gain: 0.12 },
      { freq: 659.25, offset: 1.53, duration: 0.95, gain: 0.12 },
      { freq: 783.99, offset: 1.71, duration: 1.0, gain: 0.13 },
      { freq: 1046.5, offset: 1.91, duration: 1.7, gain: 0.15 },
    ];

    for (const note of notes) {
      const osc = ctx.createOscillator();
      const overtone = ctx.createOscillator();
      const noteGain = ctx.createGain();
      const overtoneGain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(note.freq, now + note.offset);

      // Subtle warm harmonic overtone
      overtone.type = 'triangle';
      overtone.frequency.setValueAtTime(note.freq * 2, now + note.offset);
      overtoneGain.gain.setValueAtTime(0.08, now + note.offset);

      noteGain.gain.setValueAtTime(0.0001, now + note.offset);
      noteGain.gain.exponentialRampToValueAtTime(note.gain, now + note.offset + 0.03);
      noteGain.gain.exponentialRampToValueAtTime(0.0001, now + note.offset + note.duration);

      osc.connect(noteGain);
      overtone.connect(overtoneGain);
      overtoneGain.connect(noteGain);
      noteGain.connect(ctx.destination);

      osc.start(now + note.offset);
      overtone.start(now + note.offset);
      osc.stop(now + note.offset + note.duration + 0.05);
      overtone.stop(now + note.offset + note.duration + 0.05);
    }
  } catch {
    // Graceful no-op if audio playback is unavailable
  }
}

export function requestBrowserNotificationPermission(): void {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission === 'default') {
    Notification.requestPermission().catch(() => {});
  }
}

export function sendCompletionNotification(title: string, body: string): void {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission === 'granted') {
    try {
      new Notification(title, { body });
    } catch {
      // Ignore notification errors
    }
  }
}
