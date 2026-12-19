type Cue = 'click' | 'deal' | 'equip' | 'potion' | 'attack' | 'hurt' |
  'skip' | 'focus' | 'special' | 'win' | 'lose' | 'undo'

let enabled = true
let context: AudioContext | undefined
let output: GainNode | undefined
let noise: AudioBuffer | undefined

export function setSoundEnabled(value: boolean) {
  enabled = value
  if (!value && output) {
    // Fade the entire cue, including notes that haven't started yet.
    output.gain.setTargetAtTime(0, output.context.currentTime, 0.006)
    output = undefined
  }
}

export function playSound(name: Cue) {
  if (!enabled || typeof AudioContext === 'undefined') return
  if (!context && globalThis.navigator?.userActivation?.hasBeenActive === false) return

  try {
    context ??= new AudioContext()
  } catch {
    return
  }
  const ctx = context
  if (ctx.state === 'closed') return
  if (ctx.state === 'suspended') void ctx.resume().catch(() => {})
  if (!output) {
    output = ctx.createGain()
    output.connect(ctx.destination)
  }
  const bus = output
  const now = ctx.currentTime

  function envelope(at: number, duration: number, volume: number) {
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0, at)
    gain.gain.linearRampToValueAtTime(volume, at + 0.005)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + duration)
    gain.connect(bus)
    return gain
  }

  function note(delay: number, hz: number, duration: number, volume = 0.07,
                endHz = hz, type: OscillatorType = 'triangle') {
    const at = now + delay
    const osc = ctx.createOscillator()
    osc.type = type
    osc.frequency.setValueAtTime(hz, at)
    osc.frequency.exponentialRampToValueAtTime(endHz, at + duration)
    osc.connect(envelope(at, duration, volume))
    osc.start(at)
    osc.stop(at + duration)
  }

  function rustle(delay: number, duration: number, hz: number, volume: number) {
    if (!noise) {
      noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.3), ctx.sampleRate)
      const samples = noise.getChannelData(0)
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
    }
    const at = now + delay
    const source = ctx.createBufferSource()
    source.buffer = noise
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.setValueAtTime(hz, at)
    filter.frequency.exponentialRampToValueAtTime(hz / 3, at + duration)
    source.connect(filter).connect(envelope(at, duration, volume))
    source.start(at)
    source.stop(at + duration)
  }

  switch (name) {
    case 'click':
      note(0, 620, 0.052, 0.05, 310)
      break
    case 'deal':
      for (let i = 0; i < 3; i++) {
        rustle(i * 0.064, 0.115, 3200 + i * 440, 0.074)
        note(i * 0.064 + 0.02, 196 + i * 25, 0.065, 0.046, 105)
      }
      break
    case 'equip':
      rustle(0, 0.17, 4300, 0.09)
      note(0.045, 1175, 0.28, 0.045)
      note(0.048, 1760, 0.16, 0.023, 1760, 'sine')
      break
    case 'potion':
      note(0, 330, 0.115, 0.066, 660, 'sine')
      note(0.09, 494, 0.13, 0.058, 988, 'sine')
      note(0.18, 988, 0.27, 0.04)
      break
    case 'attack':
      rustle(0, 0.2, 2850, 0.14)
      note(0.058, 185, 0.19, 0.11, 55)
      break
    case 'hurt':
      rustle(0, 0.24, 1050, 0.18)
      note(0, 160, 0.34, 0.12, 44)
      note(0.018, 115, 0.24, 0.03, 46, 'square')
      break
    case 'skip':
      rustle(0, 0.28, 2200, 0.1)
      note(0, 392, 0.15, 0.05, 294)
      note(0.1, 294, 0.18, 0.05, 196)
      break
    case 'undo':
      note(0, 294, 0.16, 0.05, 587)
      break
    case 'focus':
      note(0, 147, 0.55, 0.09, 294)
      ;[440, 587, 880].forEach((hz, i) => note(i * 0.07, hz, 0.44, 0.049))
      break
    case 'special':
      note(0, 740, 0.32, 0.047)
      note(0.085, 988, 0.45, 0.04)
      break
    case 'win':
      ;[294, 370, 440, 587, 880].forEach((hz, i) => {
        note(i * 0.11, hz, 0.64)
        note(i * 0.11, hz / 2, 0.52, 0.019, hz / 2, 'square')
      })
      break
    case 'lose':
      ;[294, 220, 175, 147].forEach((hz, i) => {
        note(i * 0.17, hz, 0.59, 0.065, hz * 0.97)
        note(i * 0.17, hz / 2, 0.75)
      })
      break
  }
}
