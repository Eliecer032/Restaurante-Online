const SOUND_ALERT_STORAGE_KEY = 'ro_admin_sound_alert';

type WindowWithWebkitAudio = Window & {
  webkitAudioContext?: typeof AudioContext;
};

let sharedAudioContext: AudioContext | null = null;

function getAudioContextConstructor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  const win = window as WindowWithWebkitAudio;
  return window.AudioContext || win.webkitAudioContext || null;
}

function getOrCreateAudioContext(): AudioContext | null {
  const Ctor = getAudioContextConstructor();
  if (!Ctor) return null;

  if (!sharedAudioContext || sharedAudioContext.state === 'closed') {
    sharedAudioContext = new Ctor();
  }
  return sharedAudioContext;
}

export function getSoundAlertPreference(): boolean {
  try {
    const raw = window.localStorage.getItem(SOUND_ALERT_STORAGE_KEY);
    return raw === null ? true : raw === 'true';
  } catch {
    return true;
  }
}

export function saveSoundAlertPreference(enabled: boolean): void {
  try {
    window.localStorage.setItem(SOUND_ALERT_STORAGE_KEY, String(enabled));
  } catch {
    // Ignore storage errors in restricted browsing modes
  }
}

export async function unlockAudioAlert(): Promise<boolean> {
  try {
    const ctx = getOrCreateAudioContext();
    if (!ctx) return false;
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    return ctx.state === 'running';
  } catch {
    return false;
  }
}

export async function playNewOrderAlert(): Promise<boolean> {
  try {
    const ctx = getOrCreateAudioContext();
    if (!ctx) return false;

    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    if (ctx.state !== 'running') {
      return false;
    }

    const now = ctx.currentTime;
    const notes = [
      { frequency: 783.99, startOffset: 0, duration: 0.16 }, // G5
      { frequency: 1046.5, startOffset: 0.14, duration: 0.32 } // C6
    ];

    for (const note of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(note.frequency, now + note.startOffset);

      gain.gain.setValueAtTime(0.0001, now + note.startOffset);
      gain.gain.exponentialRampToValueAtTime(0.22, now + note.startOffset + 0.02);
      gain.gain.exponentialRampToValueAtTime(
        0.0001,
        now + note.startOffset + note.duration
      );

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now + note.startOffset);
      osc.stop(now + note.startOffset + note.duration + 0.02);
    }

    return true;
  } catch {
    return false;
  }
}
