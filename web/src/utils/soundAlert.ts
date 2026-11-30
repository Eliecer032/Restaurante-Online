const SOUND_ALERT_STORAGE_KEY = 'ro_admin_sound_alert';

type WindowWithWebkitAudio = Window & {
  webkitAudioContext?: typeof AudioContext;
};

let sharedAudioContext: AudioContext | null = null;
let sharedHtmlAudio: HTMLAudioElement | null = null;
let cachedChimeDataUri: string | null = null;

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

function writeAscii(view: DataView, offset: number, text: string): void {
  for (let i = 0; i < text.length; i += 1) {
    view.setUint8(offset + i, text.charCodeAt(i));
  }
}

export function buildOrderChimeWavDataUri(): string {
  if (cachedChimeDataUri) {
    return cachedChimeDataUri;
  }

  const sampleRate = 22050;
  const durationSeconds = 0.56;
  const sampleCount = Math.floor(sampleRate * durationSeconds);
  const buffer = new ArrayBuffer(44 + sampleCount * 2);
  const view = new DataView(buffer);

  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + sampleCount * 2, true);
  writeAscii(view, 8, 'WAVE');
  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeAscii(view, 36, 'data');
  view.setUint32(40, sampleCount * 2, true);

  for (let i = 0; i < sampleCount; i += 1) {
    const t = i / sampleRate;
    let sample = 0;

    if (t < 0.19) {
      const env = Math.min(1, t / 0.015) * Math.exp(-t * 14);
      sample += Math.sin(2 * Math.PI * 783.99 * t) * 0.48 * env;
      sample += Math.sin(2 * Math.PI * 1567.98 * t) * 0.14 * env;
    }

    if (t >= 0.13) {
      const nt = t - 0.13;
      const env = Math.min(1, nt / 0.015) * Math.exp(-nt * 9.5);
      sample += Math.sin(2 * Math.PI * 1046.5 * nt) * 0.56 * env;
      sample += Math.sin(2 * Math.PI * 2093.0 * nt) * 0.16 * env;
    }

    const clamped = Math.max(-1, Math.min(1, sample));
    view.setInt16(44 + i * 2, Math.round(clamped * 32767), true);
  }

  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }

  cachedChimeDataUri = `data:audio/wav;base64,${btoa(binary)}`;
  return cachedChimeDataUri;
}

function getOrCreateHtmlAudio(): HTMLAudioElement | null {
  if (typeof Audio === 'undefined') return null;
  if (!sharedHtmlAudio) {
    sharedHtmlAudio = new Audio(buildOrderChimeWavDataUri());
    sharedHtmlAudio.preload = 'auto';
  }
  return sharedHtmlAudio;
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
  let unlocked = false;

  try {
    const ctx = getOrCreateAudioContext();
    if (ctx) {
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      if (ctx.state === 'running') {
        unlocked = true;
      }
    }
  } catch {
    // Try HTMLAudio fallback below
  }

  try {
    const audio = getOrCreateHtmlAudio();
    if (audio) {
      const prevMuted = audio.muted;
      audio.muted = true;
      audio.currentTime = 0;
      await audio.play();
      audio.pause();
      audio.currentTime = 0;
      audio.muted = prevMuted;
      unlocked = true;
    }
  } catch {
    // Audio element unlock may require a fresh user gesture
  }

  return unlocked;
}

async function playHtmlAudioFallback(): Promise<boolean> {
  try {
    const audio = getOrCreateHtmlAudio();
    if (!audio) return false;
    audio.muted = false;
    audio.volume = 0.85;
    audio.currentTime = 0;
    await audio.play();
    return true;
  } catch {
    return false;
  }
}

export async function playNewOrderAlert(): Promise<boolean> {
  const isBackgroundTab =
    typeof document !== 'undefined' && document.visibilityState === 'hidden';

  if (isBackgroundTab) {
    const htmlPlayed = await playHtmlAudioFallback();
    if (htmlPlayed) {
      return true;
    }
  }

  try {
    const ctx = getOrCreateAudioContext();
    if (ctx) {
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      if (ctx.state === 'running') {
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
      }
    }
  } catch {
    // Fallback to HTML5 Audio element below
  }

  return playHtmlAudioFallback();
}
