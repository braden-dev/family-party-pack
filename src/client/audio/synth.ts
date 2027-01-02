import type { Instrument } from '../../shared/games/choir'

export type Effect =
  | 'dice'
  | 'hammer'
  | 'ding'
  | 'strike'
  | 'buzzIn'
  | 'letter'
  | 'bankrupt'
  | 'tabooHorn'
  | 'countdown'
  | 'answer'
  | 'join'
  | 'tick'
  | 'start'
  | 'winner'
  | 'pop'
  | 'whoosh'
  | 'bank'
  | 'card'
  | 'warning'
  | 'bust'
  | 'sad'
  | 'groan'
  | 'fail'
  | 'bonk'
  | 'sparkle'
  | 'reveal'
class Synth {
  private context?: AudioContext
  private output?: GainNode
  private effects?: GainNode
  private effectsEnabled = true
  setEffects(enabled: boolean) {
    this.effectsEnabled = enabled
    if (this.effects && this.context)
      this.effects.gain.setTargetAtTime(enabled ? 1 : 0, this.context.currentTime, 0.015)
  }
  volume = 0.54
  private silent = false
  private userMuted = false
  get muted() {
    return this.userMuted || this.silent
  }
  // A shared screen takes over the entire output, including already playing effects.
  routeToTV(connected: boolean) {
    this.silent = connected
    this.setVolume(this.volume)
  }
  get ready() {
    return this.context?.state === 'running'
  }
  async unlock() {
    try {
      if (!this.context) {
        this.context = new AudioContext({ latencyHint: 'interactive' })
        this.output = this.context.createGain()
        this.effects = this.context.createGain()
        this.effects.gain.value = this.effectsEnabled ? 1 : 0
        this.effects.connect(this.output)
        const compressor = this.context.createDynamicsCompressor()
        compressor.threshold.value = -16
        compressor.ratio.value = 8
        this.output.connect(compressor).connect(this.context.destination)
        this.setVolume(this.volume)
      }
      if (!this.ready) await this.context.resume()
    } catch {
      /* Browsers may require another direct tap to resume. */
    }
  }
  setVolume(value: number) {
    this.volume = value
    if (this.output && this.context)
      this.output.gain.setTargetAtTime(this.muted ? 0 : value, this.context.currentTime, 0.015)
  }
  mute(value: boolean) {
    this.userMuted = value
    this.setVolume(this.volume)
  }
  // Music and effects share the master gain, mute ramp and compressor.
  musicChannel(audio: HTMLAudioElement) {
    if (!this.context || !this.output) return
    const gain = this.context.createGain()
    gain.gain.value = 0
    this.context.createMediaElementSource(audio).connect(gain).connect(this.output)
    return gain
  }
  snare(strength: number) {
    this.noise(0.12, 0.32 * strength, 3200 + Math.random() * 420)
    this.voice(186, 0.11, 0.15 * strength, 'triangle', 0, 117)
  }
  raceLight(go: boolean) {
    this.voice(go ? 988 : 494, go ? 0.52 : 0.21, 0.32, 'triangle')
    this.voice(go ? 1976 : 988, go ? 0.44 : 0.16, 0.1, 'sine')
  }
  private voice(
    freq: number,
    length: number,
    volume: number,
    wave: OscillatorType = 'sine',
    delay = 0,
    end = freq,
    filter?: number,
  ) {
    const ctx = this.context
    if (!ctx || !this.effects || !this.effectsEnabled || !this.ready || this.muted) return
    const osc = ctx.createOscillator(),
      gain = ctx.createGain(),
      start = ctx.currentTime + delay
    osc.type = wave
    osc.frequency.setValueAtTime(freq, start)
    osc.frequency.exponentialRampToValueAtTime(end, start + length * 0.75)
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), start + 0.009)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length)
    if (filter) {
      const formant = ctx.createBiquadFilter()
      formant.type = 'bandpass'
      formant.frequency.setValueAtTime(filter, start)
      formant.frequency.linearRampToValueAtTime(filter * 0.55, start + length * 0.55)
      formant.Q.value = 4
      osc.connect(formant).connect(gain)
    } else osc.connect(gain)
    gain.connect(this.effects)
    osc.start(start)
    osc.stop(start + length + 0.04)
  }
  private noise(length: number, vol: number, frequency: number, delay = 0) {
    const ctx = this.context
    if (!ctx || !this.effects || !this.effectsEnabled || !this.ready || this.muted) return
    const start = ctx.currentTime + delay
    const b = ctx.createBuffer(1, Math.ceil(length * ctx.sampleRate), ctx.sampleRate)
    const channel = b.getChannelData(0)
    for (let i = 0; i < channel.length; i++) channel[i] = Math.random() * 2 - 1
    const source = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      gain = ctx.createGain()
    source.buffer = b
    filter.type = 'bandpass'
    filter.frequency.setValueAtTime(frequency, start)
    filter.frequency.exponentialRampToValueAtTime(frequency * 0.48, start + length)
    filter.Q.value = 2
    gain.gain.setValueAtTime(vol, start)
    gain.gain.exponentialRampToValueAtTime(0.001, start + length)
    source.connect(filter).connect(gain).connect(this.effects)
    source.start(start)
  }
  private bell(f: number, v: number, delay = 0) {
    this.voice(f, 1.1, 0.32 * v, 'sine', delay)
    this.voice(f * 2.008, 0.58, 0.15 * v, 'sine', delay)
    this.voice(f * 3.014, 0.28, 0.068 * v, 'sine', delay)
    this.voice(f * 5.43, 0.16, 0.046 * v, 'sine', delay)
  }
  ring(note: number, instrument: Instrument, vol = 1) {
    if (!note) {
      for (let i = 0; i < 3; i++) {
        this.noise(0.115, 0.2 * vol, 7500, i * 0.045)
        this.voice(3250 + Math.random() * 900, 0.135, 0.05 * vol, 'sine', i * 0.045)
      }
      return
    }
    const f = 440 * 2 ** ((note - 69) / 12)
    switch (instrument) {
      case 'bells':
        this.bell(f, vol)
        break
      case 'turbo':
        this.bell(f * 2, vol)
        break
      case 'retro':
        this.voice(f, 0.34, 0.15 * vol, 'square')
        this.voice(f * 2, 0.16, 0.06 * vol, 'square', 0.1)
        break
      case 'cats':
        this.voice(0.72 * f, 0.14, 0.34 * vol, 'triangle', 0, f)
        this.voice(f, 0.68, 0.6 * vol, 'sawtooth', 0.065, f * 0.83, 1550)
        this.voice(f, 0.54, 0.19 * vol, 'triangle', 0.07, f * 0.88)
        break
      case 'chickens':
        this.voice(f * 0.78, 0.14, 0.35 * vol, 'square', 0, f * 1.25, 1700)
        this.voice(f * 1.25, 0.35, 0.43 * vol, 'sawtooth', 0.05, f * 0.7, 2200)
        this.voice(f, 0.18, 0.15 * vol, 'triangle', 0.06)
        break
      case 'kazoo':
        this.voice(f, 0.46, 0.37 * vol, 'sawtooth', 0, f, 940)
        this.voice(f * 1.01, 0.42, 0.12 * vol, 'triangle')
    }
  }
  clank(instrument: Instrument) {
    const yowl = instrument === 'cats' || instrument === 'chickens'
    const root = yowl ? 590 : 179
    this.noise(0.19, 0.38, 1740)
    this.voice(root, 0.54, 0.37, 'sawtooth', 0, root * 0.66, yowl ? 1700 : 680)
    this.voice(root * Math.SQRT2, 0.46, 0.25, 'square', 0.018, root * 0.82, 1250)
    this.voice(root * 0.99, 0.35, 0.23, 'triangle', 0.035, root * 0.49)
  }
  wheelTick(speed: number) {
    this.noise(0.037, 0.17, 3800 + speed * 900)
    this.voice(655 + speed * 620, 0.064, 0.24, 'triangle', 0, 340 + speed * 410)
  }
  effect(name: Effect) {
    const cascade = (tones: number[], spacing = 0.095) =>
      tones.forEach((f, i) => this.bell(f, 0.57, i * spacing))
    switch (name) {
      case 'ding':
        this.bell(1130, 0.95)
        this.voice(2690, 0.27, 0.16, 'sine')
        break
      case 'dice':
        // Two wooden cubes rattle, then land a beat apart.
        for (const at of [0, 0.07, 0.15, 0.24, 0.35]) this.noise(0.045, 0.3, 2600 - at * 2400, at)
        for (const at of [0.62, 0.78]) {
          this.noise(0.06, 0.42, 1500, at)
          this.voice(310, 0.11, 0.3, 'triangle', at, 170)
        }
        break
      case 'hammer':
        for (const at of [0, 0.14]) {
          this.noise(0.05, 0.34, 2100, at)
          this.voice(430, 0.12, 0.3, 'triangle', at, 210)
        }
        this.bell(784, 0.4, 0.26)
        break
      case 'strike':
        for (const hz of [98, 103]) {
          this.voice(hz, 0.88, 0.39, 'sawtooth', 0, hz * 0.91, 780)
          this.voice(hz, 0.63, 0.28, 'square', 0.14, hz * 0.91, 660)
        }
        break
      case 'buzzIn':
        this.voice(400, 0.24, 0.35, 'triangle', 0, 1060)
        this.noise(0.09, 0.16, 2000)
        break
      case 'letter':
        this.noise(0.08, 0.2, 2300)
        this.voice(1260, 0.26, 0.16, 'triangle', 0.025, 1580)
        break
      case 'bankrupt':
        this.voice(567, 1.4, 0.39, 'sawtooth', 0, 55, 950)
        this.voice(560, 1.32, 0.24, 'triangle', 0.08, 47)
        this.noise(0.33, 0.46, 570, 0.58)
        break
      case 'tabooHorn':
        for (const hz of [217, 224]) {
          this.voice(hz, 0.7, 0.5, 'sawtooth', 0, hz * 0.8, 1120)
          this.voice(hz, 0.51, 0.32, 'sawtooth', 0.18, hz * 0.6, 780)
        }
        this.noise(0.12, 0.28, 1450)
        break
      case 'countdown':
        this.voice(795, 0.16, 0.27, 'triangle', 0, 760)
        this.noise(0.08, 0.13, 3300)
        break
      case 'answer':
        this.noise(0.15, 0.18, 1800)
        this.voice(585, 0.41, 0.33, 'triangle', 0, 1170)
        this.bell(1170, 0.81, 0.11)
        break
      case 'pop':
        this.voice(475, 0.12, 0.18, 'sine', 0, 830)
        break
      case 'tick':
        this.voice(640, 0.11, 0.16, 'triangle')
        break
      case 'join':
        cascade([523, 784])
        break
      case 'start':
        cascade([392, 523, 659, 784])
        break
      case 'winner':
        cascade([523, 659, 784, 1046, 784, 1046, 1318], 0.135)
        break
      case 'reveal':
        cascade([349, 698, 880])
        break
      case 'whoosh':
        this.noise(0.26, 0.18, 1550)
        break
      case 'card':
        this.noise(0.095, 0.25, 2200)
        this.voice(320, 0.17, 0.32, 'triangle', 0.02, 920)
        break
      case 'bank':
        cascade([1046, 1568, 2093], 0.065)
        break
      case 'warning':
        this.noise(0.32, 0.38, 780)
        this.voice(169, 0.63, 0.46, 'sawtooth', 0, 68, 510)
        this.voice(122, 0.77, 0.44, 'triangle', 0.05, 47)
        break
      case 'bust':
        this.noise(0.46, 0.67, 920)
        this.voice(155, 0.56, 0.63, 'triangle', 0, 38)
        for (const [f, delay] of [
          [208, 0.08],
          [156, 0.43],
          [117, 0.83],
        ]) {
          this.voice(f, 0.83, 0.56, 'sawtooth', delay, f * 0.63, 625)
          this.voice(f * 1.02, 0.89, 0.34, 'square', delay, f * 0.58, 465)
          this.voice(f * 0.5, 0.86, 0.37, 'triangle', delay, f * 0.35)
        }
        break
      case 'sad':
        // A wheezy mute closing on a long downward slide.
        for (const [delay, root] of [
          [0, 267],
          [0.34, 214],
          [0.7, 171],
        ]) {
          const length = delay > 0.6 ? 1.46 : 0.54
          this.voice(root, length, 0.43, 'sawtooth', delay, root * 0.67, 710)
          this.voice(root * 1.018, length, 0.22, 'triangle', delay, root * 0.65)
        }
        break
      case 'groan':
        // A few voices dropping together, just out of tune.
        for (const root of [144, 182, 231, 285])
          this.voice(root, 1.25, 0.27, 'sawtooth', (root % 7) * 0.018, root * 0.58, 645)
        break
      case 'fail':
        this.noise(0.17, 0.25, 660)
        this.voice(203, 0.29, 0.29, 'square', 0, 159, 520)
        this.voice(157, 0.81, 0.4, 'sawtooth', 0.21, 61, 448)
        break
      case 'bonk':
        this.voice(245, 0.24, 0.29, 'triangle', 0, 70)
        this.voice(134, 0.24, 0.17, 'sine', 0.08, 590)
        break
      case 'sparkle':
        cascade([1046, 1318, 1568, 2093], 0.05)
    }
  }
}
export const synth = new Synth()
