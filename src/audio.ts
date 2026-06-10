// Procedural audio: every sound effect and music track is synthesized with
// the WebAudio API at runtime. No audio files are shipped.

export type SfxName =
  | 'jump' | 'jump2' | 'coin' | 'stomp' | 'kick' | 'powerup' | 'powerdown' | '1up'
  | 'fireball' | 'break' | 'bump' | 'die' | 'flag' | 'warp' | 'spring'
  | 'splash' | 'shoot' | 'bosshit' | 'bossdie' | 'victory' | 'pause' | 'select';

export type MusicName = 'overworld' | 'underground' | 'water' | 'castle' | 'boss' | 'title';

type Note = [midi: number, beats: number]; // midi 0 = rest

interface Track {
  bpm: number;
  melody: Note[];
  bass: Note[];
}

// Original chiptune loops (composed for this game).
const TRACKS: Record<MusicName, Track> = {
  title: {
    bpm: 140,
    melody: [
      [72, 0.5], [76, 0.5], [79, 0.5], [84, 0.5], [83, 0.5], [79, 0.5], [81, 0.5], [79, 0.5],
      [77, 0.5], [76, 0.5], [74, 0.5], [76, 0.5], [72, 1.5], [0, 0.5]
    ],
    bass: [[48, 1], [55, 1], [53, 1], [55, 1], [48, 1], [55, 1], [50, 1], [55, 1]]
  },
  overworld: {
    bpm: 168,
    melody: [
      [72, 0.5], [76, 0.5], [79, 0.5], [76, 0.5], [77, 0.5], [81, 0.5], [79, 0.5], [76, 0.5],
      [74, 0.5], [77, 0.5], [76, 0.5], [72, 0.5], [74, 0.5], [67, 0.5], [72, 1],
      [0, 0.5], [76, 0.5], [74, 0.5], [72, 0.5], [76, 0.5], [79, 1], [77, 0.5], [74, 0.5],
      [72, 0.5], [69, 0.5], [71, 0.5], [74, 0.5], [72, 1.5], [0, 0.5]
    ],
    bass: [
      [48, 1], [55, 1], [53, 1], [55, 1], [48, 1], [55, 1], [50, 1], [43, 1],
      [45, 1], [52, 1], [53, 1], [55, 1], [48, 1], [50, 1], [48, 1], [43, 1]
    ]
  },
  underground: {
    bpm: 124,
    melody: [
      [69, 0.5], [72, 0.5], [76, 0.5], [0, 0.5], [69, 0.5], [72, 0.5], [76, 0.5], [0, 0.5],
      [68, 0.5], [71, 0.5], [75, 0.5], [0, 0.5], [68, 0.5], [71, 0.5], [75, 0.5], [0, 1.5],
      [0, 0.5]
    ],
    bass: [[45, 2], [45, 2], [44, 2], [44, 2]]
  },
  water: {
    bpm: 104,
    melody: [
      [72, 0.5], [76, 0.5], [79, 0.5], [83, 1], [79, 0.5], [81, 0.5], [77, 0.5], [74, 1],
      [76, 0.5], [72, 0.5], [69, 0.5], [71, 1], [74, 0.5], [72, 1.5], [0, 0.5], [0, 0.5]
    ],
    bass: [[48, 1.5], [55, 1.5], [53, 1.5], [50, 1.5], [45, 1.5], [52, 1.5], [48, 1.5], [43, 1.5]]
  },
  castle: {
    bpm: 144,
    melody: [
      [76, 0.5], [77, 0.5], [76, 0.5], [75, 0.5], [76, 0.5], [72, 0.5], [75, 0.5], [71, 0.5],
      [74, 0.5], [70, 0.5], [73, 0.5], [69, 0.5], [72, 1], [0, 1]
    ],
    bass: [[40, 1], [40, 1], [39, 1], [39, 1], [38, 1], [38, 1], [36, 1], [36, 1]]
  },
  boss: {
    bpm: 184,
    melody: [
      [69, 0.5], [69, 0.5], [72, 0.5], [69, 0.5], [74, 0.5], [72, 0.5], [69, 0.5], [67, 0.5],
      [69, 0.5], [69, 0.5], [72, 0.5], [74, 0.5], [76, 0.5], [75, 0.5], [72, 0.5], [69, 0.5]
    ],
    bass: [[33, 0.5], [33, 0.5], [45, 0.5], [33, 0.5], [33, 0.5], [45, 0.5], [33, 0.5], [45, 0.5],
           [33, 0.5], [33, 0.5], [45, 0.5], [33, 0.5], [36, 0.5], [36, 0.5], [43, 0.5], [43, 0.5]]
  }
};

const midiFreq = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private musicTimer: number | null = null;
  private current: MusicName | null = null;
  private melodyAt = 0;
  private bassAt = 0;
  private melodyIdx = 0;
  private bassIdx = 0;
  muted = false;
  /** Music tempo multiplier (star power). */
  tempoScale = 1;

  /** Create or resume the AudioContext. Must be called from a user gesture. */
  unlock(): void {
    if (!this.ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 1;
      this.master.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.5;
      this.musicGain.connect(this.master);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  setMuted(m: boolean): void {
    this.muted = m;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(m ? 0 : 1, this.ctx.currentTime, 0.01);
    }
  }

  private beep(f0: number, f1: number, dur: number, type: OscillatorType, vol: number, delay = 0): void {
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(1, f0), t);
    if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private noise(dur: number, vol: number, delay = 0): void {
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const g = this.ctx.createGain();
    g.gain.value = vol;
    src.connect(g).connect(this.master);
    src.start(t);
  }

  private arp(freqs: number[], step: number, dur: number, type: OscillatorType, vol: number): void {
    freqs.forEach((f, i) => this.beep(f, f, dur, type, vol, i * step));
  }

  sfx(name: SfxName): void {
    if (!this.ctx) return;
    switch (name) {
      case 'jump': this.beep(180, 560, 0.18, 'square', 0.22); break;
      case 'jump2': this.beep(300, 880, 0.16, 'square', 0.2); this.beep(440, 660, 0.08, 'triangle', 0.12, 0.04); break;
      case 'coin': this.beep(988, 988, 0.08, 'square', 0.2); this.beep(1319, 1319, 0.3, 'square', 0.2, 0.08); break;
      case 'stomp': this.noise(0.1, 0.25); this.beep(280, 60, 0.15, 'triangle', 0.3); break;
      case 'kick': this.beep(700, 200, 0.1, 'square', 0.22); break;
      case 'powerup': this.arp([392, 494, 587, 784, 988, 1175], 0.07, 0.12, 'square', 0.18); break;
      case 'powerdown': this.arp([1175, 988, 784, 587, 494, 392], 0.07, 0.12, 'square', 0.18); break;
      case '1up': this.arp([523, 659, 784, 1047, 1319], 0.09, 0.15, 'square', 0.18); break;
      case 'fireball': this.beep(600, 120, 0.1, 'sawtooth', 0.16); break;
      case 'break': this.noise(0.18, 0.3); this.beep(220, 80, 0.18, 'square', 0.2); break;
      case 'bump': this.beep(120, 80, 0.1, 'square', 0.3); break;
      case 'die': this.beep(600, 80, 0.7, 'triangle', 0.3); break;
      case 'flag': this.arp([523, 587, 659, 784, 880, 1047, 1175, 1319], 0.08, 0.2, 'square', 0.16); break;
      case 'warp': this.beep(500, 100, 0.4, 'sine', 0.25); break;
      case 'spring': this.beep(150, 700, 0.16, 'square', 0.22); break;
      case 'splash': this.noise(0.15, 0.18); this.beep(400, 150, 0.2, 'sine', 0.12); break;
      case 'shoot': this.noise(0.08, 0.25); this.beep(200, 90, 0.12, 'square', 0.2); break;
      case 'bosshit': this.beep(300, 80, 0.2, 'sawtooth', 0.3); this.noise(0.1, 0.2); break;
      case 'bossdie': this.noise(0.5, 0.35); this.arp([400, 300, 220, 150, 100], 0.1, 0.2, 'sawtooth', 0.25); break;
      case 'victory': this.arp([523, 523, 523, 659, 784, 1047, 1319], 0.12, 0.25, 'square', 0.2); break;
      case 'pause': this.beep(880, 880, 0.06, 'square', 0.18); this.beep(880, 880, 0.06, 'square', 0.18, 0.12); break;
      case 'select': this.beep(660, 660, 0.06, 'square', 0.16); break;
    }
  }

  playMusic(name: MusicName): void {
    if (this.current === name && this.musicTimer !== null) return;
    this.stopMusic();
    this.current = name;
    if (!this.ctx || !this.musicGain) return;
    const t = this.ctx.currentTime + 0.05;
    this.melodyAt = t;
    this.bassAt = t;
    this.melodyIdx = 0;
    this.bassIdx = 0;
    this.musicTimer = window.setInterval(() => this.tick(), 60);
    this.tick();
  }

  stopMusic(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    this.current = null;
  }

  private voice(freq: number, t: number, dur: number, type: OscillatorType, vol: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.012);
    g.gain.setValueAtTime(vol, t + Math.max(0.02, dur - 0.035));
    g.gain.linearRampToValueAtTime(0, t + dur);
    osc.connect(g).connect(this.musicGain);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private tick(): void {
    if (!this.ctx || !this.current) return;
    const track = TRACKS[this.current];
    const horizon = this.ctx.currentTime + 0.25;
    const beat = 60 / (track.bpm * this.tempoScale);
    while (this.melodyAt < horizon) {
      const [m, beats] = track.melody[this.melodyIdx];
      const dur = beats * beat;
      if (m > 0) this.voice(midiFreq(m), this.melodyAt, dur * 0.92, 'square', 0.06);
      this.melodyAt += dur;
      this.melodyIdx = (this.melodyIdx + 1) % track.melody.length;
    }
    while (this.bassAt < horizon) {
      const [m, beats] = track.bass[this.bassIdx];
      const dur = beats * beat;
      if (m > 0) this.voice(midiFreq(m), this.bassAt, dur * 0.9, 'triangle', 0.09);
      this.bassAt += dur;
      this.bassIdx = (this.bassIdx + 1) % track.bass.length;
    }
  }
}

export const audio = new AudioEngine();
