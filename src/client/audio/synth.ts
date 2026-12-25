import type { Instrument } from '../../shared/games/choir'

type Effect =
  | 'join'
  | 'tick'
  | 'start'
  | 'winner'
  | 'pop'
  | 'whoosh'
  | 'hang'
  | 'bonk'
  | 'drop'
  | 'sparkle'
  | 'reveal'
class Synth {
  private context?: AudioContext
  private output?: GainNode
  volume = 0.54
  muted = false
  get ready() {
    return this.context?.state === 'running'
  }
  async unlock() {
    try {
      if (!this.context) {
        this.context = new AudioContext({ latencyHint: 'interactive' })
        this.output = this.context.createGain()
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
    this.muted = value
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
    if (!ctx || !this.output || !this.ready || this.muted) return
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
    gain.connect(this.output)
    osc.start(start)
    osc.stop(start + length + 0.04)
  }
  private noise(length: number, vol: number, frequency: number, delay = 0) {
    const ctx = this.context
    if (!ctx || !this.output || !this.ready || this.muted) return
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
    source.connect(filter).connect(gain).connect(this.output)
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
  effect(name: Effect) {
    const cascade = (tones: number[], spacing = 0.095) =>
      tones.forEach((f, i) => this.bell(f, 0.57, i * spacing))
    switch (name) {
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
      case 'hang':
        this.bell(790, 0.43)
        break
      case 'bonk':
        this.voice(245, 0.24, 0.29, 'triangle', 0, 70)
        this.voice(134, 0.24, 0.17, 'sine', 0.08, 590)
        break
      case 'drop':
        this.voice(720, 0.25, 0.18, 'sine', 0, 180)
        this.bell(522, 0.38, 0.12)
        break
      case 'sparkle':
        cascade([1046, 1318, 1568, 2093], 0.05)
    }
  }
}
export const synth = new Synth()
