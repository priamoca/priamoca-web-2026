export const IMMERSIVE_SOUNDTRACK_URL = '/assets/aistudio/1202__2__a9245007.MP3';

export type SoundtrackPhase =
  | 'idle'
  | 'starting'
  | 'playing'
  | 'blocked'
  | 'completed';

export type SoundtrackStateListener = (phase: SoundtrackPhase) => void;

const TARGET_GAIN = 0.88;
const FADE_IN_SEC = 0.85;
const NATURAL_FADE_OUT_SEC = 1.6;

function decodeAudioCompat(ctx: AudioContext, raw: ArrayBuffer): Promise<AudioBuffer> {
  const copy = raw.slice(0);
  return new Promise((resolve, reject) => {
    try {
      const maybePromise = ctx.decodeAudioData(copy, resolve, reject);
      if (maybePromise && typeof maybePromise.then === 'function') {
        maybePromise.then(resolve, reject);
      }
    } catch (err) {
      reject(err);
    }
  });
}

function getAudioContextConstructor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  const win = window as Window & { webkitAudioContext?: typeof AudioContext };
  return window.AudioContext || win.webkitAudioContext || null;
}

function configureIosPlaybackAudioSession(): void {
  if (typeof navigator === 'undefined') return;
  try {
    const nav = navigator as Navigator & { audioSession?: { type: string } };
    if (nav.audioSession && nav.audioSession.type !== 'playback') {
      nav.audioSession.type = 'playback';
    }
  } catch {
    // Ignore on browsers without navigator.audioSession
  }
}

export class ImmersiveSoundtrackController {
  private phase: SoundtrackPhase = 'idle';
  private listeners = new Set<SoundtrackStateListener>();

  private rawBufferPromise: Promise<ArrayBuffer> | null = null;
  private rawBuffer: ArrayBuffer | null = null;
  private decodedBuffer: AudioBuffer | null = null;
  private decodedSampleRate: number | null = null;

  private ctx: AudioContext | null = null;
  private activeSource: AudioBufferSourceNode | null = null;
  private activeGain: GainNode | null = null;
  private trackStartCtxTime = 0;
  private trackDuration = 0;

  // Fallback HTMLAudioElement if Web Audio decode/context fails on an unsupported environment
  private fallbackAudio: HTMLAudioElement | null = null;
  private fallbackFadeRaf: number | null = null;

  private attemptId = 0;
  private pausedByVisibility = false;

  public getPhase(): SoundtrackPhase {
    return this.phase;
  }

  public subscribe(listener: SoundtrackStateListener): () => void {
    this.listeners.add(listener);
    listener(this.phase);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private isStaleAttempt(attempt: number): boolean {
    return attempt !== this.attemptId || this.phase !== 'starting';
  }

  private setPhase(next: SoundtrackPhase): void {
    if (this.phase === next) return;
    this.phase = next;
    this.listeners.forEach((fn) => fn(next));
  }

  /**
   * Non-blocking preload of the raw MP3 bytes (never plays audio or creates AudioContext).
   */
  public preload(): void {
    if (typeof window === 'undefined' || this.rawBuffer || this.rawBufferPromise) return;

    this.rawBufferPromise = fetch(IMMERSIVE_SOUNDTRACK_URL, { cache: 'force-cache' })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.arrayBuffer();
      })
      .then((buf) => {
        this.rawBuffer = buf;
        return buf;
      })
      .catch(() => {
        this.rawBufferPromise = null;
        return Promise.reject(new Error('Audio preload failed'));
      });
    this.rawBufferPromise.catch(() => {});
  }

  private async ensureRawBuffer(): Promise<ArrayBuffer> {
    if (this.rawBuffer) return this.rawBuffer;
    if (!this.rawBufferPromise) {
      this.preload();
    }
    if (!this.rawBufferPromise) {
      throw new Error('Audio preload unavailable');
    }
    return this.rawBufferPromise;
  }

  private async ensureDecodedBuffer(ctx: AudioContext): Promise<AudioBuffer> {
    if (this.decodedBuffer && this.decodedSampleRate === ctx.sampleRate) {
      return this.decodedBuffer;
    }
    const raw = await this.ensureRawBuffer();
    const decoded = await decodeAudioCompat(ctx, raw);
    this.decodedBuffer = decoded;
    this.decodedSampleRate = ctx.sampleRate;
    return decoded;
  }

  /**
   * Attempt to start the soundtrack once for the current immersive run.
   * - 'explicit': click, tap, touchend, keydown (standard user activation across browsers)
   * - 'passive': wheel scroll (only attempts if browser reports active userActivation)
   */
  public async startFromGesture(kind: 'explicit' | 'passive'): Promise<boolean> {
    if (
      this.phase === 'playing' ||
      this.phase === 'starting' ||
      this.phase === 'completed'
    ) {
      return false;
    }

    if (kind === 'passive') {
      const nav = navigator as Navigator & {
        userActivation?: { isActive?: boolean; hasBeenActive?: boolean };
      };
      if (nav.userActivation && !nav.userActivation.isActive) {
        this.setPhase('blocked');
        return false;
      }
    }

    const AudioCtx = getAudioContextConstructor();
    if (!AudioCtx) {
      return this.startFallbackElement();
    }

    const currentAttempt = ++this.attemptId;
    this.setPhase('starting');
    this.pausedByVisibility = false;

    try {
      configureIosPlaybackAudioSession();

      if (!this.ctx || this.ctx.state === 'closed') {
        this.ctx = new AudioCtx();
      }

      // Must be invoked synchronously within the user gesture stack (especially iOS Safari).
      // Race with a short timeout so untrusted gestures never wedge phase in 'starting'.
      if (this.ctx.state !== 'running') {
        await Promise.race([
          this.ctx.resume().catch(() => {}),
          new Promise<void>((resolve) => window.setTimeout(resolve, 350)),
        ]);
      }

      if (this.isStaleAttempt(currentAttempt)) {
        return false;
      }

      if (this.ctx.state !== 'running') {
        this.setPhase('blocked');
        return false;
      }

      const audioBuffer = await this.ensureDecodedBuffer(this.ctx);

      if (this.isStaleAttempt(currentAttempt)) {
        return false;
      }

      if (this.ctx.state !== 'running') {
        try {
          await this.ctx.resume();
        } catch {
          // Ignore and evaluate state below
        }
        if (this.ctx.state !== 'running') {
          this.setPhase('blocked');
          return false;
        }
      }

      // Guarantee single active instance
      this.stopActiveNodesImmediately();

      const ctx = this.ctx;
      const gain = ctx.createGain();
      const source = ctx.createBufferSource();
      source.buffer = audioBuffer;
      source.loop = false;

      const now = ctx.currentTime;
      const duration = Math.max(0.2, audioBuffer.duration);
      const fadeIn = Math.min(FADE_IN_SEC, duration * 0.2);
      const fadeOut = Math.min(NATURAL_FADE_OUT_SEC, duration * 0.25);

      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(TARGET_GAIN, now + fadeIn);

      if (duration > fadeIn + fadeOut) {
        gain.gain.setValueAtTime(TARGET_GAIN, now + duration - fadeOut);
        gain.gain.linearRampToValueAtTime(0, now + duration);
      }

      source.connect(gain);
      gain.connect(ctx.destination);

      source.onended = () => {
        if (this.activeSource !== source) return;
        this.cleanupSourceRefs(source, gain);
        if (this.phase === 'playing') {
          this.setPhase('completed');
        }
      };

      this.activeSource = source;
      this.activeGain = gain;
      this.trackStartCtxTime = now;
      this.trackDuration = duration;
      source.start(0);
      this.setPhase('playing');
      return true;
    } catch {
      if (currentAttempt !== this.attemptId) return false;
      // Fallback to HTMLAudioElement if Web Audio decode fails
      this.setPhase('idle');
      return this.startFallbackElement();
    }
  }

  private async startFallbackElement(): Promise<boolean> {
    if (
      this.phase === 'playing' ||
      this.phase === 'starting' ||
      this.phase === 'completed'
    ) {
      return false;
    }

    const currentAttempt = ++this.attemptId;
    this.setPhase('starting');

    try {
      this.stopFallbackImmediately();

      const audio = new Audio(IMMERSIVE_SOUNDTRACK_URL);
      audio.loop = false;
      audio.preload = 'auto';
      audio.volume = 0;
      this.fallbackAudio = audio;

      audio.onended = () => {
        if (this.fallbackAudio !== audio) return;
        this.stopFallbackFadeRaf();
        this.fallbackAudio = null;
        if (this.phase === 'playing') {
          this.setPhase('completed');
        }
      };

      audio.ontimeupdate = () => {
        if (this.fallbackAudio !== audio || this.phase !== 'playing') return;
        if (
          Number.isFinite(audio.duration) &&
          audio.duration > 3 &&
          audio.duration - audio.currentTime <= NATURAL_FADE_OUT_SEC
        ) {
          const remaining = Math.max(0, audio.duration - audio.currentTime);
          const ratio = Math.min(1, remaining / NATURAL_FADE_OUT_SEC);
          try {
            audio.volume = Math.max(0, Math.min(1, TARGET_GAIN * ratio));
          } catch {
            // Read-only on iOS Safari
          }
        }
      };

      await audio.play();

      if (this.isStaleAttempt(currentAttempt)) {
        audio.pause();
        audio.src = '';
        return false;
      }

      this.rampFallbackVolume(audio, 0, TARGET_GAIN, FADE_IN_SEC * 1000);
      this.setPhase('playing');
      return true;
    } catch (err) {
      if (currentAttempt !== this.attemptId) return false;
      this.stopFallbackImmediately();
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotAllowedError') {
        this.setPhase('blocked');
      } else {
        this.setPhase('idle');
      }
      return false;
    }
  }

  private stopFallbackFadeRaf(): void {
    if (this.fallbackFadeRaf !== null) {
      cancelAnimationFrame(this.fallbackFadeRaf);
      this.fallbackFadeRaf = null;
    }
  }

  private rampFallbackVolume(
    audio: HTMLAudioElement,
    from: number,
    to: number,
    durationMs: number,
    onDone?: () => void
  ): void {
    this.stopFallbackFadeRaf();
    const start = performance.now();

    const step = (now: number) => {
      const t = durationMs <= 0 ? 1 : Math.min(1, (now - start) / durationMs);
      const val = from + (to - from) * t;
      try {
        audio.volume = Math.max(0, Math.min(1, val));
      } catch {
        // iOS read-only volume
      }
      if (t < 1) {
        this.fallbackFadeRaf = requestAnimationFrame(step);
      } else {
        this.fallbackFadeRaf = null;
        onDone?.();
      }
    };

    this.fallbackFadeRaf = requestAnimationFrame(step);
  }

  private cleanupSourceRefs(source: AudioBufferSourceNode, gain: GainNode): void {
    try {
      source.onended = null;
      source.disconnect();
    } catch {
      // Ignore
    }
    try {
      gain.disconnect();
    } catch {
      // Ignore
    }
    if (this.activeSource === source) this.activeSource = null;
    if (this.activeGain === gain) this.activeGain = null;
  }

  private stopActiveNodesImmediately(): void {
    const src = this.activeSource;
    const gain = this.activeGain;
    this.activeSource = null;
    this.activeGain = null;

    if (src) {
      try {
        src.onended = null;
        src.stop();
      } catch {
        // Already stopped
      }
      try {
        src.disconnect();
      } catch {
        // Ignore
      }
    }
    if (gain) {
      try {
        gain.disconnect();
      } catch {
        // Ignore
      }
    }
  }

  private stopFallbackImmediately(): void {
    this.stopFallbackFadeRaf();
    const audio = this.fallbackAudio;
    this.fallbackAudio = null;
    if (audio) {
      try {
        audio.onended = null;
        audio.ontimeupdate = null;
        audio.pause();
        audio.src = '';
      } catch {
        // Ignore
      }
    }
  }

  /**
   * Smoothly fade out any playing audio and finish or reset the run.
   */
  public fadeOutAndStop(fadeSeconds = 1.2, markCompleted = true): void {
    this.attemptId++;
    this.pausedByVisibility = false;

    const src = this.activeSource;
    const gain = this.activeGain;
    this.activeSource = null;
    this.activeGain = null;

    if (src && gain && this.ctx && this.ctx.state !== 'closed') {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const currentVal = Math.max(0, Math.min(1, gain.gain.value));

      try {
        src.onended = null;
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(currentVal, now);
        gain.gain.linearRampToValueAtTime(0, now + fadeSeconds);
      } catch {
        // Ignore scheduling errors
      }

      window.setTimeout(() => {
        try {
          src.stop();
        } catch {
          // Ignore
        }
        try {
          src.disconnect();
          gain.disconnect();
        } catch {
          // Ignore
        }
      }, Math.round(fadeSeconds * 1000) + 60);
    } else if (src || gain) {
      if (src) {
        try {
          src.onended = null;
          src.stop();
          src.disconnect();
        } catch {
          // Ignore
        }
      }
      if (gain) {
        try {
          gain.disconnect();
        } catch {
          // Ignore
        }
      }
    }

    if (this.fallbackAudio) {
      const audio = this.fallbackAudio;
      this.fallbackAudio = null;
      audio.onended = null;
      audio.ontimeupdate = null;
      const startVol = audio.volume;
      this.rampFallbackVolume(audio, startVol, 0, fadeSeconds * 1000, () => {
        try {
          audio.pause();
          audio.src = '';
        } catch {
          // Ignore
        }
      });
    }

    this.setPhase(markCompleted ? 'completed' : 'idle');
  }

  /**
   * Pause cleanly when browser tab becomes hidden or device locks.
   */
  public pauseForBackground(): void {
    if (this.phase !== 'playing') return;

    if (this.ctx && this.ctx.state === 'running') {
      this.pausedByVisibility = true;
      if (this.activeGain) {
        const now = this.ctx.currentTime;
        try {
          this.activeGain.gain.cancelScheduledValues(now);
          this.activeGain.gain.setValueAtTime(this.activeGain.gain.value, now);
          this.activeGain.gain.linearRampToValueAtTime(0, now + 0.12);
        } catch {
          // Ignore
        }
      }
      window.setTimeout(() => {
        if (this.pausedByVisibility && this.ctx && this.ctx.state === 'running') {
          this.ctx.suspend().catch(() => {});
        }
      }, 130);
    } else if (this.fallbackAudio && !this.fallbackAudio.paused) {
      this.pausedByVisibility = true;
      this.fallbackAudio.pause();
    }
  }

  /**
   * Resume smoothly when user returns to tab while still inside the immersive journey.
   */
  public resumeFromBackground(): void {
    if (!this.pausedByVisibility || this.phase !== 'playing') {
      this.pausedByVisibility = false;
      return;
    }
    this.pausedByVisibility = false;

    if (this.ctx && this.activeSource && this.activeGain) {
      this.ctx
        .resume()
        .then(() => {
          if (!this.ctx || !this.activeGain || this.phase !== 'playing') return;
          const now = this.ctx.currentTime;
          const trackEndCtxTime = this.trackStartCtxTime + this.trackDuration;
          const remaining = Math.max(0, trackEndCtxTime - now);
          const fadeOut = Math.min(NATURAL_FADE_OUT_SEC, Math.max(0.2, this.trackDuration * 0.25));

          this.activeGain.gain.cancelScheduledValues(now);
          this.activeGain.gain.setValueAtTime(0, now);

          if (remaining <= 0.05) {
            return;
          } else if (remaining <= fadeOut + 0.4) {
            const peak = Math.min(TARGET_GAIN, TARGET_GAIN * (remaining / (fadeOut + 0.4)));
            const mid = now + Math.min(0.25, remaining * 0.35);
            this.activeGain.gain.linearRampToValueAtTime(peak, mid);
            this.activeGain.gain.linearRampToValueAtTime(0, trackEndCtxTime);
          } else {
            this.activeGain.gain.linearRampToValueAtTime(TARGET_GAIN, now + 0.4);
            this.activeGain.gain.setValueAtTime(TARGET_GAIN, trackEndCtxTime - fadeOut);
            this.activeGain.gain.linearRampToValueAtTime(0, trackEndCtxTime);
          }
        })
        .catch(() => {});
    } else if (this.fallbackAudio) {
      this.fallbackAudio.play().catch(() => {});
    }
  }

  /**
   * Reset state when returning to the beginning (0%) so a new playthrough can trigger audio again.
   */
  public resetForNewRun(): void {
    this.fadeOutAndStop(0.45, false);
  }

  /**
   * Immediate cleanup on component unmount.
   */
  public dispose(): void {
    this.fadeOutAndStop(0.35, true);
    this.listeners.clear();
  }
}
